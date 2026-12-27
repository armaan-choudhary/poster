import React, { useState, useRef, useLayoutEffect } from "react";
import "../styles/board.css";
import { animateView } from "../lib/motion.mjs";
import Minimap from "./Minimap";
import { initialCamera, fitCamera, edgeHints } from "../lib/reading.mjs";

const colors = ["#f17b45", "#ffe9cb", "#e786b7", "#8de5bd"];
const sprites = {
  Camera: [
    "    3333    ",
    " 11 3223 11 ",
    "333333333333",
    "322221122443",
    "222213312222",
    "222132231222",
    "222132531222",
    "222213312222",
    "322221122223",
    "333333333333",
  ],
  Cone: [
    "     44     ",
    "     44     ",
    "    4444    ",
    "    1111    ",
    "   111111   ",
    "   444444   ",
    "  44444444  ",
    "  11111111  ",
    " 1111111111 ",
    " 4444444444 ",
    "444444444444",
    "333333333333",
  ],
  Disk: [
    " 3333333333 ",
    "322222222223",
    "322225522223",
    "322255222223",
    "322211112223",
    "322211112223",
    "322224422223",
    "322222225523",
    "322222255223",
    " 3333333333 ",
  ],
  Ticket: [
    " 4444444444 ",
    "411111131114",
    "411111131114",
    " 1222213111 ",
    "412212131114",
    "411111131114",
    " 4444444444 ",
  ],
};
const motifs = {
  Camera: null,
  Cone: null,
  Disk: null,
  Ticket: null,
  Heart: "M1 2h1V1h3v1h1V1h3v1h1v4H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1Z",
  Star: "M5 0h2v3h1v1h4v2h-2v1H9v2h1v2H8v-1H7V9H5v1H4v1H2V9h1V7H2V6H0V4h4V3h1Z",
  Bolt: "M6 0h4v1H9v1H8v2H7v1h4v1h-1v1H9v1H8v1H7v1H6v1H5v1H3v-2h1V8h1V7H1V6h1V5h1V4h1V2h1V1h1Z",
  Flower:
    "M4 0h4v3h1V2h2v1h1v3h-2v1h1v1h1v2h-1v1H8v-1H7v2H4V9H3v1H1V9H0V7h2V6H0V3h1V2h2v1h1Z",
};
function Sticker({ symbol }) {
  if (sprites[symbol])
    return (
      <svg viewBox="0 0 12 12" aria-label={symbol} shapeRendering="crispEdges">
        {sprites[symbol].map((row, y) =>
          [...row].map(
            (n, x) =>
              n !== " " && (
                <rect
                  key={x}
                  x={x}
                  y={y}
                  width="1"
                  height="1"
                  fill={
                    ["", "#fce6bd", "#101325", "#887f78", "#f47739", "#7299bd"][
                    n
                    ]
                  }
                />
              ),
          ),
        )}
      </svg>
    );
  return (
    <svg viewBox="0 0 12 12" aria-label={symbol} shapeRendering="crispEdges">
      <path
        d={motifs[symbol]}
        fill={
          ["#ff7094", "#ffcd59", "#8de5bd", "#bf92ef"][
          Object.keys(motifs).indexOf(symbol) - 4
          ]
        }
        stroke="#ffe9cb"
        strokeWidth=".6"
      />
      {symbol === "Flower" && (
        <rect x="4" y="4" width="4" height="4" fill="#ffcd59" />
      )}
    </svg>
  );
}
const blank = { positions: {}, stickers: [], threads: [], lines: [], labels: [] };
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const mid = ([a, b]) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
});
const project = (p, v) => ({ x: (p.x - v.x) / v.z, y: (p.y - v.y) / v.z });
function zoomAt(v, from, to, factor) {
  const z = clamp(v.z * factor, 0.001, 5),
    p = project(from, v);
  return { x: to.x - p.x * z, y: to.y - p.y * z, z };
}
export default function Board({
  wall,
  open,
  api,
  Card,
  favorites,
  onMediaError,
  onNotify,
}) {
  const [layout, setLayout] = useState(() => ({ ...blank, ...wall.layout }));
  const [view, setView] = useState({ x: 0, y: 0, z: 1 }),
    [tool, setTool] = useState("Move"),
    [selected, select] = useState(null),
    [color, ink] = useState(colors[0]),
    [error, fail] = useState(false),
    [announce, setAnnounce] = useState(""),
    [heights, measure] = useState({});
  const stage = useRef(),
    gesture = useRef(),
    fingers = useRef(new Map()),
    queue = useRef(Promise.resolve()),
    revision = useRef(0);
  const auto = useRef("actual"),
    latest = useRef();
  // Fill successive square shells so adding a memory never reflows older ones.
  function cell(i) {
    const side = Math.floor(Math.sqrt(i)),
      offset = i - side * side;
    return offset < side ? [side, offset] : [offset - side, side];
  }
  function defaults(p, i) {
    return {
      x: p.x ?? cell(i)[0] * 285,
      y: p.y ?? cell(i)[1] * 310,
      angle: i % 2 ? 4 : -4,
      scale: 1,
      z: i + 1,
    };
  }
  const cards = wall.posts.map((p, i) => ({
    id: p.id,
    p,
    ...defaults(p, i),
    ...layout.positions[p.id],
  }));
  const labels = layout.labels || [];
  const items = [...cards, ...layout.stickers, ...labels];
  const byId = new Map(items.map((o) => [o.id, o])),
    active = byId.get(selected);
  const front = Math.max(0, ...items.map((o) => o.z)) + 1;
  function center(o) {
    return {
      x: o.x + (o.p ? 120 : o.text !== undefined ? 110 : 44),
      y: o.y + (o.p ? (heights[o.id] || 240) / 2 : o.text !== undefined ? 24 : 44),
    };
  }
  function viewport() {
    const el = stage.current;
    return { x: el.clientWidth / 2, y: el.clientHeight / 2 };
  }
  const [size, setSize] = useState({ width: 0, height: 0 });
  function bounds(o) {
    const { x, y } = center(o),
      a = (o.angle * Math.PI) / 180,
      c = Math.abs(Math.cos(a)),
      s = Math.abs(Math.sin(a));
    const w = ((x - o.x) * c + (y - o.y) * s) * o.scale,
      h = ((y - o.y) * c + (x - o.x) * s) * o.scale;
    return [x - w, y - h, x + w, y + h];
  }
  const boxes = items.map(bounds);
  const hints = edgeHints(boxes.slice(0, cards.length), view, size);
  const motion = useRef(null);
  function stopMotion() {
    motion.current?.();
    motion.current = null;
  }
  useLayoutEffect(() => stopMotion, []);
  function navigate(next, smooth) {
    stopMotion();
    if (smooth) motion.current = animateView(view, next, setView);
    else setView(next);
  }
  function jump({ x, y }, smooth = true) {
    auto.current = false;
    const target = viewport();
    navigate(
      { x: target.x - x * view.z, y: target.y - y * view.z, z: view.z },
      smooth,
    );
  }

  for (const line of layout.lines) {
    const xs = line.points.map((p) => p[0]),
      ys = line.points.map((p) => p[1]);
    boxes.push([
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ]);
  }
  function fit(smooth = false) {
    const { x, y } = viewport();
    navigate(
      auto.current === "overview"
        ? fitCamera(boxes, 2 * x, 2 * y)
        : initialCamera(boxes, 2 * x, 2 * y, cards.length),
      smooth,
    );
  }
  latest.current = { fit, layout };
  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const sizes = {};
      for (const e of entries)
        if (e.target === stage.current)
          setSize({ width: e.contentRect.width, height: e.contentRect.height });
        else sizes[e.target.dataset.item] = e.target.offsetHeight;
      if (Object.keys(sizes).length) measure((old) => ({ ...old, ...sizes }));
      if (auto.current) latest.current.fit();
    });
    observer.observe(stage.current);
    stage.current
      .querySelectorAll("[data-item]")
      .forEach((el) => observer.observe(el));
    if (auto.current) fit();
    return () => observer.disconnect();
  }, [wall.posts]);
  useLayoutEffect(() => {
    if (auto.current) fit();
  }, [heights]);
  useLayoutEffect(() => {
    const el = stage.current;
    function wheel(e) {
      stopMotion();
      e.preventDefault();
      const p = point(e);
      auto.current = false;
      setView((v) => zoomAt(v, p, p, Math.exp(-e.deltaY * 0.002)));
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  // A drag can produce many transient layouts. Record only its starting point.
  const history = useRef({ past: [], future: [] }).current;
  function restore(direction) {
    const [from, to] =
      direction === "undo"
        ? [history.past, history.future]
        : [history.future, history.past];
    if (!from.length || gesture.current) return;
    to.push(layout);
    select(null);
    save(from.pop(), null);
  }
  useLayoutEffect(() => {
    function key(e) {
      if (
        e.defaultPrevented ||
        document.querySelector("dialog[open],.replay") ||
        e.target.closest?.("input,textarea,select,[contenteditable]")
      )
        return;
      if (e.key === "Escape" && !gesture.current) return mode("Move");
      if (e.ctrlKey || e.metaKey) {
        if (e.altKey) return;
        const k = e.key.toLowerCase();
        if (k !== "z" && k !== "y") return;
        e.preventDefault();
        return restore(k === "y" || e.shiftKey ? "redo" : "undo");
      }
      if (e.altKey) return;
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        return zoom(1.25);
      }
      if (e.key === "-") {
        e.preventDefault();
        return zoom(0.8);
      }
      if (e.key === "0") {
        e.preventDefault();
        return zoom(1 / view.z);
      }
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        auto.current = "overview";
        return fit(true);
      }
      if (active) {
        const step = e.shiftKey ? 24 : 6;
        const delta = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        }[e.key];
        if (delta) {
          e.preventDefault();
          return update(active, {
            x: active.x + delta[0],
            y: active.y + delta[1],
          });
        }
        if ((e.key === "Delete" || e.key === "Backspace") && !active.p) {
          e.preventDefault();
          const isLabel = active.text !== undefined;
          save({
            ...layout,
            stickers: isLabel
              ? layout.stickers
              : layout.stickers.filter((s) => s !== active),
            labels: isLabel
              ? (layout.labels || []).filter((l) => l !== active)
              : layout.labels || [],
            threads: layout.threads.filter(
              (t) => t.a !== selected && t.b !== selected,
            ),
          });
          select(null);
          setAnnounce(isLabel ? "Label removed." : "Sticker removed.");
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [layout, active, view, selected]);
  function tidyGrid() {
    if (!cards.length) return;
    const cols = Math.max(1, Math.ceil(Math.sqrt(cards.length * 1.15)));
    const positions = { ...layout.positions };
    cards.forEach((c, i) => {
      positions[c.id] = {
        x: (i % cols) * 285,
        y: Math.floor(i / cols) * 320,
        angle: i % 2 ? 2 : -2,
        scale: 1,
        z: i + 1,
      };
    });
    save({ ...layout, positions });
    setAnnounce("Wall tidied into a grid.");
    auto.current = "overview";
    setTimeout(() => latest.current.fit(true), 20);
  }
  function removeThread(index) {
    save({
      ...layout,
      threads: layout.threads.filter((_, i) => i !== index),
    });
    setAnnounce("Thread removed.");
  }
  function stepZ(o, dir) {
    const ordered = [...items].sort((a, b) => a.z - b.z);
    const idx = ordered.findIndex((i) => i.id === o.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;
    const other = ordered[swapIdx];
    const nextPositions = { ...layout.positions };
    const nextStickers = layout.stickers.map((s) => ({ ...s }));
    const nextLabels = (layout.labels || []).map((l) => ({ ...l }));
    const zA = o.z;
    const zB = other.z === zA ? zA + dir : other.z;
    const pick = (item, z) => ({
      x: item.x,
      y: item.y,
      angle: item.angle,
      scale: item.scale,
      z,
    });
    const assign = (item, z) => {
      if (item.p) nextPositions[item.id] = pick(item, z);
      else if (item.text !== undefined) {
        const l = nextLabels.find((x) => x.id === item.id);
        if (l) l.z = z;
      } else {
        const s = nextStickers.find((x) => x.id === item.id);
        if (s) s.z = z;
      }
    };
    assign(o, zB);
    assign(other, zA);
    save({
      ...layout,
      positions: nextPositions,
      stickers: nextStickers,
      labels: nextLabels,
    });
  }
  function save(next, previous = layout) {
    if (previous) {
      history.future.length = 0;
      history.past.push(previous);
      if (history.past.length > 60) history.past.shift();
    }
    const positions = Object.fromEntries(
      cards.map(({ id, p }, i) => [id, next.positions[id] ?? defaults(p, i)]),
    );
    const ids = new Set([
      ...cards,
      ...next.stickers,
      ...(next.labels || []),
    ].map((o) => o.id));
    next = {
      ...next,
      positions,
      threads: next.threads.filter((t) => ids.has(t.a) && ids.has(t.b)),
      ...(wall.layout?.favorites ? { favorites: wall.layout.favorites } : {}),
    };
    setLayout(next);
    // Serialize writes and skip superseded snapshots while the network is busy.
    const id = ++revision.current;
    queue.current = queue.current.then(async () => {
      if (id !== revision.current) return;
      try {
        await api("layout", { layout: next });
        if (id === revision.current) fail(false);
      } catch (err) {
        if (id === revision.current) fail(err.message || "Connection lost.");
      }
    });
  }
  function update(o, patch, commit = true) {
    const { x, y, angle, z, scale } = { ...o, ...patch };
    const next = o.p
      ? {
        ...layout,
        positions: { ...layout.positions, [o.id]: { x, y, angle, z, scale } },
      }
      : o.text !== undefined
        ? {
          ...layout,
          labels: (layout.labels || []).map((l) =>
            l.id === o.id ? { ...l, ...patch } : l,
          ),
        }
        : {
          ...layout,
          stickers: layout.stickers.map((s) =>
            s.id === o.id ? { ...s, ...patch } : s,
          ),
        };
    if (commit) save(next);
    else setLayout(next);
    return next;
  }
  function addLabel() {
    if ((layout.labels || []).length >= 30)
      return onNotify?.("Remove a label first (max 30).");
    const { x, y } = project(viewport(), view);
    const item = {
      id: "l" + Date.now(),
      text: "New section",
      x: Math.round(x - 110),
      y: Math.round(y - 24),
      angle: 0,
      scale: 1,
      z: front,
      color,
    };
    save({ ...layout, labels: [...(layout.labels || []), item] });
    setTool("Edit");
    select(item.id);
    setAnnounce("Section label added.");
  }
  function mode(name) {
    setTool(name);
    select(null);
  }
  function add(symbol) {
    const { x, y } = project(viewport(), view);
    const item = {
      id: "s" + Date.now(),
      symbol,
      x: Math.round(x - 44),
      y: Math.round(y - 44),
      angle: 0,
      scale: 1,
      z: front,
    };
    save({ ...layout, stickers: [...layout.stickers, item] });
    setTool("Edit");
    select(item.id);
  }
  function tap(o) {
    if (!o) return select(null);
    if (tool === "Thread") {
      if (!active || active === o) return select(active ? null : o.id);
      const a = active.id,
        b = o.id;
      const rest = layout.threads.filter(
        (t) => !((t.a === a && t.b === b) || (t.a === b && t.b === a)),
      );
      if (rest.length === layout.threads.length) {
        if (rest.length >= 100) {
          onNotify?.("Remove a thread first.");
          return select(null);
        }
        rest.push({ a, b, color });
      }
      save({ ...layout, threads: rest });
      select(null);
    } else if (tool === "Edit" || !o.p) {
      setTool("Edit");
      select(o.id);
    } else open(o.p);
  }
  function point(e) {
    const rect = stage.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function start(e) {
    if (e.button !== 0 || fingers.current.size >= 2) return;
    stopMotion();
    const p = point(e),
      id = e.target.closest("[data-item]")?.dataset.item;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, p);
    if (fingers.current.size === 2) {
      const g = gesture.current;
      if (g?.next) setLayout(g.initial);
      gesture.current = { pinch: mid([...fingers.current.values()]), view };
      return;
    }
    const o = items.find((item) => String(item.id) === id);
    const g = (gesture.current = { p, view, o, initial: layout });
    if (tool === "Draw") {
      if (layout.lines.length >= 80) {
        gesture.current = null;
        return onNotify?.("Undo a stroke first.");
      }
      g.points = [];
      draw(g, p);
    }
  }
  function draw(g, p) {
    const { x, y } = project(p, g.view),
      prev = g.points.at(-1);
    if (
      g.points.length >= 300 ||
      (prev && Math.hypot(prev[0] - x, prev[1] - y) * view.z < 2)
    )
      return;
    g.points.push([Math.round(x), Math.round(y)]);
    g.next = {
      ...g.initial,
      lines: [...g.initial.lines, { points: g.points, color }],
    };
    setLayout(g.next);
  }
  function move(e) {
    const g = gesture.current;
    if (!g || !fingers.current.has(e.pointerId)) return;
    const p = point(e);
    fingers.current.set(e.pointerId, p);
    if (g.pinch) {
      auto.current = false;
      const m = mid([...fingers.current.values()]);
      return setView(zoomAt(g.view, g.pinch, m, m.d / g.pinch.d));
    }
    const dx = p.x - g.p.x,
      dy = p.y - g.p.y;
    if (!g.moved && Math.hypot(dx, dy) < (e.pointerType === "touch" ? 8 : 4))
      return;
    g.moved = true;
    auto.current = false;
    if (g.points) return draw(g, p);
    if (g.o && tool === "Edit" && !g.pan) {
      const o = g.o;
      select(o.id);
      g.next = update(
        o,
        { x: Math.round(o.x + dx / view.z), y: Math.round(o.y + dy / view.z) },
        false,
      );
    } else setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
  }
  function end(e) {
    if (!fingers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.pinch) {
      gesture.current = {
        pan: true,
        p: [...fingers.current.values()][0],
        view,
      };
    } else if (e.type !== "pointerup") setLayout(g.initial || layout);
    else if (g.next) save(g.next, g.initial);
    else if (!g.moved && !g.pan) tap(g.o);
  }
  function zoom(f) {
    stopMotion();
    auto.current = false;
    const p = viewport();
    setView((v) => zoomAt(v, p, p, f));
  }
  return (
    <main
      className="board pb"
      style={{ "--pan-x": view.x + "px", "--pan-y": view.y + "px" }}
    >
      <div
        className="pb-stage"
        ref={stage}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        data-mode={tool}
      >
        <div
          className="pb-world"
          style={{
            transform: `translate(${view.x}px,${view.y}px) scale(${view.z})`,
          }}
        >
          <svg
            className="pb-lines"
            width="1"
            height="1"
            overflow="visible"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {layout.threads.map(({ a, b, color }, i) => {
              if (!byId.has(a) || !byId.has(b)) return null;
              const p = center(byId.get(a)),
                q = center(byId.get(b));
              return (
                <path
                  key={i}
                  className={tool === "Thread" ? "pb-thread-hit" : ""}
                  d={`M${p.x} ${p.y} Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + 60} ${q.x} ${q.y}`}
                  stroke={color}
                  onPointerDown={(e) => {
                    if (tool === "Thread") e.stopPropagation();
                  }}
                  onClick={(e) => {
                    if (tool === "Thread") {
                      e.stopPropagation();
                      removeThread(i);
                    }
                  }}
                />
              );
            })}
          </svg>
          {items.map((o) => (
            <div
              key={o.id}
              className="pb-item"
              role="button"
              tabIndex={0}
              data-item={o.id}
              aria-pressed={selected === o.id}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) jump(center(o));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  tap(o);
                }
              }}
              style={{
                left: o.x,
                top: o.y,
                width: o.p ? 240 : o.text !== undefined ? "auto" : 88,
                zIndex: o.z,
                transform: `rotate(${o.angle}deg) scale(${o.scale})`,
              }}
            >
              {o.p ? (
                <>
                  <Card className="card" compact p={o.p} onError={onMediaError} />
                  {favorites?.has(o.id) && (
                    <span className="pb-star" aria-label="Starred">
                      ★
                    </span>
                  )}
                </>
              ) : o.text !== undefined ? (
                <div
                  className="pb-label"
                  style={{ background: o.color || "#f17b45" }}
                >
                  {o.text || "Label"}
                </div>
              ) : (
                <Sticker symbol={o.symbol} />
              )}
            </div>
          ))}
          <svg
            className="pb-lines"
            style={{ zIndex: front }}
            width="1"
            height="1"
            overflow="visible"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {layout.lines.map(({ points, color }, i) => (
              <polyline
                key={i}
                points={[points[0], ...points].join(" ")}
                stroke={color}
              />
            ))}
          </svg>
        </div>
      </div>
      {!items.length && !layout.lines.length && tool === "Move" && (
        <section className="pb-empty">
          <h2>Your wall is ready</h2>
          <p>Invite friends to leave a memory.</p>
          <button onClick={() => open("share")}>Get guest link ↗</button>
        </section>
      )}
      {hints.map(({ side, count, target }) => {
        const label =
          count +
          " " +
          (count === 1 ? "memory" : "memories") +
          " " +
          {
            left: "to the left",
            right: "to the right",
            up: "above",
            down: "below",
          }[side];
        return (
          <button
            key={side}
            className={"pb-edge pb-" + side}
            aria-label={label + ". Go to nearest."}
            title={label}
            onClick={() => jump(target)}
          >
            <span aria-hidden="true">
              {{ left: "←", right: "→", up: "↑", down: "↓" }[side]}
            </span>
            {count}
          </button>
        );
      })}
      <div className="pb-tools pb-zoom">
        <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
          −
        </button>
        <button
          title="Return to 100%"
          aria-label="Return to 100%"
          className="pb-scale"
          onClick={() => zoom(1 / view.z)}
        >
          {(view.z * 100).toFixed(view.z < 0.01 ? 1 : 0)}%
        </button>
        <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
          +
        </button>
        <button
          className="pb-fit"
          onClick={() => {
            auto.current = "overview";
            fit(true);
          }}
          title="Fit all"
        >
          Fit all
        </button>
        {(history.past.length > 0 || history.future.length > 0) && (
          <div className="pb-history">
            <button
              aria-label="Undo"
              title="Undo"
              disabled={!history.past.length}
              onClick={() => restore("undo")}
            >
              ↶
            </button>
            <button
              aria-label="Redo"
              title="Redo"
              disabled={!history.future.length}
              onClick={() => restore("redo")}
            >
              ↷
            </button>
          </div>
        )}
      </div>
      <Minimap {...{ boxes, items, view, size, jump }} lines={layout.lines} />
      {error && (
        <div className="pb-error" role="alert">
          <span>Wall changes unsaved. {error}</span>
          <button onClick={() => save(layout, null)}>Retry</button>
        </div>
      )}
      <div className="pb-tray">
        {tool === "Stickers" && (
          <div className="pb-tools">
            {Object.keys(motifs).map((s) => (
              <button
                key={s}
                disabled={layout.stickers.length >= 50}
                aria-label={s}
                onClick={() => add(s)}
              >
                <Sticker symbol={s} />
              </button>
            ))}
          </div>
        )}
        {tool === "Edit" && (
          <div className="pb-edit-stack">
            {active?.text !== undefined && (
              <div className="pb-tools pb-label-bar">
                <input
                  type="text"
                  maxLength={40}
                  aria-label="Section label text"
                  value={active.text}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => update(active, { text: e.target.value })}
                />
                {colors.map((c) => (
                  <button
                    key={c}
                    aria-label={"Label color " + c}
                    aria-pressed={active.color === c}
                    onClick={() => update(active, { color: c })}
                  >
                    <i style={{ background: c }} />
                  </button>
                ))}
              </div>
            )}
            <div className="pb-tools">
              {active ? (
                <>
                  {[
                    [
                      "Smaller",
                      "−",
                      { scale: Math.max(0.25, active.scale - 0.15) },
                    ],
                    ["Larger", "+", { scale: Math.min(4, active.scale + 0.15) }],
                    ["Rotate left", "↶", { angle: (active.angle - 10) % 360 }],
                    ["Rotate right", "↷", { angle: (active.angle + 10) % 360 }],
                  ].map(([title, label, patch]) => (
                    <button
                      title={title}
                      aria-label={title}
                      key={title}
                      onClick={() => update(active, patch)}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    title="Send backward"
                    aria-label="Send backward"
                    onClick={() => stepZ(active, -1)}
                  >
                    ↓
                  </button>
                  <button
                    title="Bring forward"
                    aria-label="Bring forward"
                    onClick={() => stepZ(active, 1)}
                  >
                    ↑
                  </button>
                  <button
                    title="Send to back"
                    aria-label="Send to back"
                    onClick={() =>
                      update(active, {
                        z: Math.min(0, ...items.map((o) => o.z)) - 1,
                      })
                    }
                  >
                    Back
                  </button>
                  <button
                    title="Bring to front"
                    aria-label="Bring to front"
                    onClick={() => update(active, { z: front })}
                  >
                    Front
                  </button>
                  {!active.p && (
                    <button
                      aria-label={
                        active.text !== undefined
                          ? "Remove label"
                          : "Remove sticker"
                      }
                      onClick={() => {
                        const isLabel = active.text !== undefined;
                        save({
                          ...layout,
                          stickers: isLabel
                            ? layout.stickers
                            : layout.stickers.filter((s) => s !== active),
                          labels: isLabel
                            ? (layout.labels || []).filter((l) => l !== active)
                            : layout.labels || [],
                          threads: layout.threads.filter(
                            (t) => t.a !== selected && t.b !== selected,
                          ),
                        });
                        select(null);
                      }}
                    >
                      ×
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span>Drag to move</span>
                  <button title="Add a section banner label" onClick={addLabel}>
                    + Label
                  </button>
                  {cards.length > 1 && (
                    <button title="Arrange cards in a neat grid" onClick={tidyGrid}>
                      Tidy grid
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {(tool === "Draw" || tool === "Thread") && (
          <div className="pb-tools">
            {colors.map((c) => (
              <button
                key={c}
                aria-label={
                  "Ink " +
                  ["Orange", "Cream", "Pink", "Mint"][colors.indexOf(c)]
                }
                aria-pressed={color === c}
                onClick={() => ink(c)}
              >
                <i style={{ background: c }} />
              </button>
            ))}
            {tool === "Draw" ? (
              <button
                disabled={!layout.lines.length}
                onClick={() =>
                  save({ ...layout, lines: layout.lines.slice(0, -1) })
                }
              >
                Erase last
              </button>
            ) : (
              <span>
                {active ? "Tap end item" : "Tap two items (or a thread to remove)"}
              </span>
            )}
          </div>
        )}
        <div className="pb-tools pb-modes" role="group" aria-label="Wall tools">
          {["Move", "Edit", "Draw", "Thread", "Stickers"].map((t) => (
            <button
              key={t}
              aria-pressed={tool === t}
              onClick={() => mode(t === tool ? "Move" : t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </main>
  );
}
