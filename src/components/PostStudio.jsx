import { backdropStack } from "../lib/postProject.mjs";
import ColorButton from "./ColorButton";
import { tiles } from "../lib/wallpaper";
import StudioThreads, { useThreads } from "./StudioThreads";
import { pruneThreads } from "../lib/studioThreads.mjs";
import SheetGrip from "./SheetGrip";
import { pair, transformLayer } from "../lib/studioGestures.mjs";
import StudioBar from "./StudioBar";
import PaperPicker from "./PaperPicker";
import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import { compose, packs } from "../lib/postTemplates.mjs";
import { renderSlide, exportSlides } from "../lib/postRender";
import {
  clamp,
  samePreview,
  ratios,
  changeMode,
  resizePost,
  removeSlide,
  pageOf,
  hit,
} from "../lib/postProject.mjs";
import { drafts } from "../lib/postDrafts";
import { sceneUrls } from "../lib/city";
import { paint, loadImage } from "../lib/art";
import { StickerPicker } from "./Sticker";
import Cutout from "./Cutout";
import Doodle from "./Doodle";
import "../styles/postStudio.css";

const uid = () => crypto.randomUUID();
const sample = [sceneUrls.Rain, sceneUrls.Sunset, sceneUrls.Train];
const blank = () => ({
  id: uid(),
  name: "Untitled post",
  bg: "#f6ead6",
  height: 1080,
  count: 1,
  layers: [],
  independent: false,
  custom: [],
});
function starter() {
  const initial = compose("Scrapbook", sample, 1080, 1, false);
  return {
    ...blank(),
    ...initial,
    layers: initial.layers.map((l) => ({ ...l, example: l.type === "photo" })),
    demo: true,
  };
}
const pages = (n) => Array.from({ length: n }, (_, i) => i);
const tools = [
  "Design",
  "Photos",
  "Text",
  "Stickers",
  "Draw",
  "Threads",
  "Layers",
];
const scrapSizes = {
  Tape: [390, 110],
  Ticket: [440, 208],
  Stamp: [230, 270],
  Paper: [490, 375],
  Arrow: [360, 155],
  Star: [240, 240],
};
async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      s = Math.min(1, 2160 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(
      file.type === "image/png" ? "image/png" : "image/webp",
      0.93,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
const Preview = React.memo(function Preview({ project, index = 0, width = 200 }) {
  const ref = useRef();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current;
      if (!canvas) return;
      renderSlide(canvas, project, index, width, signal)
        .then(() => {
          if (!signal.aborted) canvas.removeAttribute("aria-label");
        })
        .catch(() => {
          if (!signal.aborted) canvas.setAttribute("aria-label", "Preview unavailable");
        });
    });
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, [project, index, width]);
  return <canvas ref={ref} style={{ aspectRatio: 1080 / project.height }} />;
}, samePreview);
function Slider({ label, value, min = 0, max = 100, change }) {
  return (
    <label className="ps-range">
      {label}
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
      <output>{Math.round(value)}</output>
    </label>
  );
}
function Choice({ label, value, values, change }) {
  return (
    <label className="ps-choice">
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export default function PostStudio({
  posts = [],
  handle,
  close,
  ref,
  visible,
  switchMode,
}) {
  const scope = handle ? "wall:" + handle : "standalone";
  const area = useRef(),
    track = useRef(),
    file = useRef(),
    action = useRef(),
    drag = useRef(),
    history = useRef({ past: [], future: [] });
  const fingers = useRef(new Map());
  const wheelEdit = useRef(null);
  const [designTab, setDesignTab] = useState("Paper");
  const [panel, resizePanel] = useState("normal");
  const [pan, panning] = useState(false);
  const [project, set] = useState(starter),
    [selected, select] = useState(null),
    [tool, setTool] = useState("Design"),
    [index, go] = useState(0),
    [pack, style] = useState("Scrapbook"),
    [variant, vary] = useState(0),
    [cut, cutout] = useState(null),
    [drawing, draw] = useState({}),
    [size, measure] = useState([640, 520]),
    [zoom, magnify] = useState(1),
    [status, note] = useState(""),
    [list, listing] = useState([]),
    [busy, wait] = useState(false),
    [loaded, ready] = useState(false),
    [saved, saving] = useState(""),
    [moving, move] = useState(false);
  const { height, count, layers, bg, independent } = project;
  const active = layers.find((l) => l.id === selected);
  const page = clamp(index, 0, count - 1);
  const width = Math.max(
    100,
    Math.floor(Math.min(size[0] - 36, ((size[1] - 32) * 1080) / height) * zoom),
  );
  const factor = width / 1080;
  const templates = useMemo(
    () =>
      packs.map((name) => ({
        name,
        ...compose(name, sample, height, 1, false, variant),
        height,
        count: 1,
      })),
    [height, variant],
  );
  useLayoutEffect(() => {
    const obs = new ResizeObserver(
      ([e]) =>
        e.contentRect.width &&
        measure([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(area.current);
    let live = true;
    drafts(scope)
      .then((all) => {
        if (live) {
          listing(all);
          if (all.length) set(all[0]);
        }
      })
      .catch(() => saving("Local storage unavailable"))
      .finally(() => {
        if (live) ready(true);
      });
    return () => {
      live = false;
      obs.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!loaded || moving || project.demo) return;
    saving("Saving…");
    let live = true;
    const t = setTimeout(
      () =>
        drafts(scope, project)
          .then(() => {
            if (live) saving("Saved locally");
          })
          .catch(() => {
            if (live) saving("Save failed · export a copy");
          }),
      350,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [project, loaded, moving]);
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => note(""), 3800);
    return () => clearTimeout(t);
  }, [status]);
  useLayoutEffect(() => {
    if (area.current) area.current.scrollLeft = page * width;
  }, [width, count, visible]);
  async function persist() {
    if (project.demo || !loaded) return true;
    try {
      await drafts(scope, project);
      return true;
    } catch {
      note("Could not save. Export before leaving.");
      return false;
    }
  }
  async function leave() {
    if (busy) return;
    if (
      (await persist()) ||
      window.confirm("Leave without saving your latest changes?")
    )
      close();
  }
  function remember(before) {
    const h = history.current;
    h.past.push(before);
    if (h.past.length > 35) h.past.shift();
    h.future = [];
  }
  function edit(patch) {
    remember(project);
    set(pruneThreads({ ...project, ...patch, demo: false }));
  }
  const stack = backdropStack(project);
  function saveStack(backdrops) {
    edit({backdrops, backdrop: null});
  }
  function toggleBackdrop(id) {
    if (stack.some(b => b.id === id)) saveStack(stack.filter(b => b.id !== id));
    else saveStack([...stack, {id, opacity: stack.length ? 50 : 100}]);
  }
  function shiftBackdrop(i, step) {
    const next = [...stack];
    next.splice(i + step, 0, ...next.splice(i, 1));
    saveStack(next);
  }
  function undo(redo) {
    const h = history.current,
      from = redo ? h.future : h.past;
    if (!from.length) return;
    (redo ? h.past : h.future).push(project);
    const next = from.pop();
    set({ ...next, demo: false });
    go(Math.min(page, next.count - 1));
    select(null);
  }
  function patch(changes) {
    if (active)
      edit({
        layers: layers.map((l) => (l === active ? { ...l, ...changes } : l)),
      });
  }
  function insert(layer, extra = {}) {
    const item = {
      id: uid(),
      x: 540 + page * 1080,
      y: height / 2,
      w: 360,
      h: 360,
      angle: 0,
      opacity: 100,
      ...layer,
      page: independent ? page : undefined,
    };
    edit({ ...extra, layers: [...layers, item] });
    select(item.id);
    show("Edit");
  }
  function choose(id) {
    panning(false);
    select(id);
    show("Edit");
  }
  function openFile(kind) {
    action.current = kind;
    file.current.multiple = kind === "photos";
    file.current.click();
  }
  async function run(fn) {
    wait(true);
    try {
      await fn();
    } catch (err) {
      note(err.message || "Could not finish that action.");
    } finally {
      wait(false);
    }
  }
  const photos = layers
    .filter((l) => l.type === "photo" && l.src && !l.example)
    .map((l) => l.src);
  function arrange(name, images = photos, v = variant) {
    style(name);
    vary(v);
    const design = compose(name, images, height, count, independent, v);
    if (images === sample)
      design.layers = design.layers.map((l) => ({
        ...l,
        example: l.type === "photo",
      }));
    edit({ ...design, threads: [] });
    navigate(0);
  }
  async function addImage(src, type = "photo", custom = false) {
    const img = await loadImage(src);
    const s = Math.min(
      820 / img.width,
      (height * 0.75) / img.height,
      type === "sticker" ? 480 / Math.max(img.width, img.height) : Infinity,
    );
    insert(
      { type, src, w: img.width * s, h: img.height * s },
      custom
        ? {
            custom: [src, ...project.custom.filter((x) => x !== src)].slice(
              0,
              24,
            ),
          }
        : {},
    );
  }
  function upload(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length) return;
    run(async () => {
      const kind = action.current;
      if (files.length > 40) throw Error("Choose up to 40 photos at once.");
      const images = [];
      for (const f of files) images.push(await readPhoto(f));
      if (kind === "cut") return cutout(images[0]);
      if (kind === "sticker") return addImage(images[0], "sticker", true);
      if (kind === "replace")
        return patch({
          src: images[0],
          example: false,
          zoom: 1,
          panX: 0,
          panY: 0,
        });
      if (
        project.demo ||
        (layers.some((l) => l.example) && !photos.length) ||
        (!layers.length && images.length > 1)
      )
        return arrange(pack, images);
      if (images.length === 1) return addImage(images[0]);
      const added = images.map((src, i) => {
        const k = (page + i) % count;
        return {
          id: uid(),
          type: "photo",
          src,
          w: 640,
          h: Math.min(720, height * 0.8),
          angle: 0,
          x: k * 1080 + 440 + (Math.floor(i / count) % 5) * 52,
          y: height / 2 + ((Math.floor(i / count) % 5) - 2) * 44,
          page: independent ? k : undefined,
        };
      });
      edit({ layers: [...layers, ...added] });
      select(null);
      show("Photos");
      note("Use Auto layout to arrange all photos.");
    });
  }
  async function inbox(p) {
    const c = document.createElement("canvas");
    await paint(c, p);
    await addImage(c.toDataURL());
  }
  function start(e) {
    if (e.button !== 0 || fingers.current.size >= 2) return;
    const r = track.current.getBoundingClientRect();
    const point = { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
    const points = fingers.current;
    points.set(e.pointerId, point);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (points.size === 2) {
      const d = drag.current;
      if (d && !d.layer && !pan && active && tool !== "Threads") {
        d.layer = active;
        move(true);
      }
      if (d?.layer) {
        d.base = d.layer;
        d.pinch = pair([...points.values()]);
        d.resize = false;
      }
      return;
    }
    const resize = !!e.target.dataset.resize;
    const { x, y } = point;
    const layer = pan ? null : resize ? active : [...layers].reverse().find(o =>
      (o.page == null || o.page === pageOf(x, count)) && hit(o, x, y));
    drag.current = {
      before: project, layer, base: layer, point, resize, changed: false,
      clientX: e.clientX, clientY: e.clientY, left: area.current.scrollLeft,
      top: area.current.scrollTop, page,
    };
    if (layer && tool === "Threads" && !closed) {
      threads.tap(layer);
      drag.current = null;
      points.clear();
      return;
    }
    if (layer) {
      select(layer.id);
      move(true);
    }
  }
  function motion(e) {
    const d = drag.current;
    const points = fingers.current;
    if (!d || !points.has(e.pointerId)) return;
    const dx = e.clientX - d.clientX, dy = e.clientY - d.clientY;
    if (!d.layer) {
      if (points.size > 1 || points.keys().next().value !== e.pointerId) return;
      if (Math.hypot(dx, dy) > 4) d.changed = true;
      area.current.scrollLeft = d.left - dx;
      area.current.scrollTop = d.top - dy;
      return;
    }
    const r = track.current.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
    points.set(e.pointerId, p);
    const l = d.base;
    if (d.pinch) {
      d.layer = transformLayer(l, d.pinch, pair([...points.values()]), count, height);
    } else {
      if (Math.hypot(p.x - d.point.x, p.y - d.point.y) * factor < 3 && !d.changed) return;
      if (d.resize) {
        const polar = q => ({ ...pair([l, q]), x: l.x, y: l.y });
        d.layer = transformLayer(l, polar(d.point), polar(p), count, height);
      } else {
        const left = (l.page ?? 0) * 1080;
        d.layer = { ...l,
          x: clamp(l.x + p.x - d.point.x, left + 1, l.page == null ? count * 1080 - 1 : left + 1079),
          y: clamp(l.y + p.y - d.point.y, 0, height),
        };
      }
    }
    d.changed = true;
    set({ ...d.before, demo: false,
      layers: d.before.layers.map(o => o.id === l.id ? d.layer : o) });
  }
  function finish(e) {
    const d = drag.current;
    const points = fingers.current;
    if (!d || !points.has(e.pointerId)) return;
    if (e.type === "pointerup" && !d.pinch && !d.changed &&
        Math.hypot(e.clientX-d.clientX, e.clientY-d.clientY) > 4) motion(e);
    points.delete(e.pointerId);
    if (e.type === "pointercancel") {
      points.clear();
      if (d.changed && d.layer) set(d.before);
    } else if (points.size) {
      d.pinch = null;
      d.point = points.values().next().value;
      const r = track.current.getBoundingClientRect();
      d.clientX = r.left + d.point.x * factor;
      d.clientY = r.top + d.point.y * factor;
      d.left = area.current.scrollLeft;
      d.top = area.current.scrollTop;
      d.base = d.layer;
      return;
    } else if (!d.layer) {
      if (!d.changed && !pan) select(null);
      if (d.changed && count > 1 && zoom === 1) {
        const delta = area.current.scrollLeft - d.left;
        const target = clamp(d.page + (Math.abs(delta) > Math.min(60, width * .2)
          ? Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta) / width)) : 0), 0, count - 1);
        area.current.scrollTo({ left: target * width,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    } else if (d.changed) remember(d.before);
    else if (!d.resize) {
      show("Edit");
    }
    drag.current = null;
    move(false);
  }
  useEffect(() => {
    const el = track.current;
    if (!visible || !el || !active || pan) return;
    function wheel(e) {
      if (drag.current || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (!e.ctrlKey && !e.shiftKey && (zoom > 1 || e.target.closest(".ps-slide") == null)) return;
      e.preventDefault();
      const prev = wheelEdit.current;
      const time = performance.now();
      const continuing = prev?.next === project && prev.id === active.id && time - prev.time < 400;
      if (!continuing) remember(project);
      const from = { x: 0, y: 0, angle: 0, distance: 1 };
      const to = { ...from, angle: e.shiftKey ? Math.sign(e.deltaY) * 5 : 0,
        distance: e.shiftKey ? 1 : Math.exp(-e.deltaY * (e.ctrlKey ? .008 : .0018)) };
      const layer = transformLayer(active, from, to, count, height);
      const next = { ...project, demo: false, layers: layers.map(o => o === active ? layer : o) };
      wheelEdit.current = { time, next, id: active.id };
      set(next);
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [visible, project, active, pan, zoom]);
  function openProject(p) {
    panning(false);
    history.current = { past: [], future: [] };
    set(p);
    go(0);
    select(null);
    show("Design");
    magnify(1);
    draw({});
  }
  function show(name) {
    resizePanel("normal");
    setTool(name);
  }
  function menus(name) {
    panning(false);
    if (name === "Threads") select(null);
    const compact = window.matchMedia("(max-width: 859px) and (min-height: 501px), (max-width: 579px)").matches;
    resizePanel(compact && name === tab && !closed ? "closed" : "normal");
    setTool(name);
    if (area.current)
      go(clamp(Math.round(area.current.scrollLeft / width), 0, count - 1));
  }
  function navigate(i) {
    go(i);
    area.current.scrollLeft = i * width;
    select(null);
  }
  function reorder(dir) {
    const a = layers.indexOf(active),
      b = clamp(a + dir, 0, layers.length - 1),
      copy = layers.slice();
    copy.splice(a, 1);
    copy.splice(b, 0, active);
    edit({ layers: copy });
  }
  function slider(label, key, def, min, max) {
    return (
      <Slider
        label={label}
        value={active[key] ?? def}
        min={min}
        max={max}
        change={(val) => patch({ [key]: val })}
      />
    );
  }
  function choice(label, key, values) {
    return (
      <Choice
        label={label}
        value={active[key] ?? values[0]}
        values={values}
        change={(val) => patch({ [key]: val })}
      />
    );
  }
  function color(label, key) {
    return (
      <div className="ps-choice">
        {label}
        <ColorButton label={label} value={active[key] || "#ffffff"}
          onChange={value => patch({ [key]: value })} />
      </div>
    );
  }
  React.useImperativeHandle(ref, () => ({ leave }));
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 859px) and (min-height: 501px), (max-width: 579px)");
    const reset = () => resizePanel("normal");
    mq.addEventListener("change", reset);
    return () => mq.removeEventListener("change", reset);
  }, []);
  const closed = panel === "closed";
  const threads = useThreads(project, edit, tool === "Threads" && !closed);
  const tab = tool === "Edit" && !active ? "Layers" : tool;
  return (
    <div
      className="ps"
      hidden={!visible}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target.closest("input,textarea,select") || cut || busy) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          undo(e.shiftKey);
        }
      }}
    >
      <StudioBar
        post
        switchMode={(next) => {
          if (!busy) switchMode(next);
        }}
        close={leave}
        undo={history.current.past.length ? () => undo(false) : null}
        redo={history.current.future.length ? () => undo(true) : null}
      >
        <small>{saved || "On this device"}</small>
        <button
          onClick={async () => {
            if (await persist()) {
              listing(await drafts(scope).catch(() => []));
              show("Drafts");
            }
          }}
        >
          Drafts
        </button>
        <button
          className="ps-cta"
          disabled={busy || !layers.length}
          onClick={() =>
            run(async () => {
              if (layers.some((l) => l.type === "photo" && !l.src))
                throw Error("Replace empty photo slots before exporting.");
              await exportSlides(project);
              note(count === 1 ? "PNG ready" : "Slides ready in order");
            })
          }
        >
          {busy ? "Working…" : count === 1 ? "Save PNG" : "Save ZIP"}
        </button>
      </StudioBar>
      <div className="ps-main" data-panel={panel} inert={!loaded || busy || !!cut}>
        <section className="ps-work">
          <div className="ps-row ps-format">
            <select
              aria-label="Post aspect ratio"
              value={height}
              onChange={(e) => edit(resizePost(project, +e.target.value))}
            >
              {Object.entries(ratios).map(([name, h]) => (
                <option key={h} value={h}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Post mode"
              value={
                count === 1
                  ? "Single"
                  : independent
                    ? "Independent"
                    : "Seamless"
              }
              onChange={(e) => {
                const single = e.target.value === "Single";
                if (single && count > 1) {
                  edit({
                    count: 1,
                    layers: layers
                      .filter((l) => pageOf(l.x, count) === page)
                      .map((l) => ({
                        ...l,
                        x: l.x - page * 1080,
                        page: undefined,
                      })),
                    independent: false,
                  });
                  go(0);
                } else
                  edit(
                    changeMode(
                      { ...project, count: Math.max(2, count) },
                      e.target.value === "Independent",
                    ),
                  );
                select(null);
              }}
            >
              <option>Single</option>
              <option>Seamless</option>
              <option>Independent</option>
            </select>
            <button
              aria-label="Zoom out post"
              disabled={zoom <= 0.4}
              onClick={() => magnify(Math.max(0.4, zoom - 0.2))}
            >
              −
            </button>
            <button aria-label="Fit post" onClick={() => magnify(1)}>
              {Math.round(zoom * 100)}%
            </button>
            <button
              aria-label="Zoom in post"
              disabled={zoom >= 2}
              onClick={() => magnify(Math.min(2, zoom + 0.2))}
            >
              +
            </button>
          </div>
          <div
            className="ps-area"
            ref={area}
            onScroll={(e) => {
              if (!moving) {
                const i = clamp(
                  Math.round(e.currentTarget.scrollLeft / width),
                  0,
                  count - 1,
                );
                if (i !== page) go(i);
              }
            }}
          >
            <div
              className="ps-track"
              ref={track}
              style={{
                cursor: pan ? "grab" : undefined,
                width: width * count,
                height: (width * height) / 1080,
                marginInline: Math.max(18, (size[0] - width) / 2),
              }}
              onPointerDown={start}
              onPointerMove={motion}
              onPointerUp={finish}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
            >
              {pages(count).map((i) => (
                <div
                  className="ps-slide"
                  key={i}
                  style={{ width, background: bg }}
                >
                  <Preview
                    project={project}
                    index={i}
                    width={Math.min(1080, Math.ceil(width * 1.5))}
                  />
                </div>
              ))}
              {active && (
                <div
                  className="ps-selection"
                  style={{
                    left: active.x * factor,
                    top: active.y * factor,
                    width: active.w * factor,
                    height: active.h * factor,
                    transform:
                      "translate(-50%,-50%) rotate(" +
                      (active.angle || 0) +
                      "deg)",
                  }}
                >
                  <span data-resize="true">↘</span>
                </div>
              )}
            </div>
          </div>
          <div className="ps-pages">
            {(count > 1 || zoom > 1 || pan) && (
              <button aria-pressed={pan} onClick={() => panning(!pan)}>
                {pan ? "Move layers" : "Pan"}
              </button>
            )}
            <button
              disabled={count >= 10}
              onClick={() => {
                edit({ count: count + 1 });
                navigate(count);
              }}
            >
              + Slide
            </button>
            {pages(count).map((i) => (
              <button
                key={i}
                aria-label={"Slide " + (i + 1)}
                aria-pressed={page === i}
                onClick={() => navigate(i)}
              >
                <Preview project={project} index={i} width={90} />
                {i + 1}
              </button>
            ))}
            {count > 1 && (
              <button
                aria-label="Remove current slide"
                onClick={() => {
                  edit(removeSlide(project, page));
                  navigate(Math.min(page, count - 2));
                }}
              >
                − Slide
              </button>
            )}
          </div>
        </section>
        <nav className="ps-tools" aria-label="Post tools">
          {tools.map((t, i) => (
            <button key={t} aria-pressed={!closed && (t === tab || (t === "Layers" && tab === "Edit"))} onClick={() => menus(t)}>
              <b>{["▦", "▧", "Aa", "✦", "✎", "⌁", "▤"][i]}</b>
              {t}
            </button>
          ))}
        </nav>
        <aside className="ps-panel" key={tab}>
          <SheetGrip expanded={panel === "large"}
            expand={v => resizePanel(v ? "large" : "normal")}
            collapse={() => resizePanel("closed")} />
          <div className="ps-heading">
            <strong>{tab}</strong>
            <small>
              {count} × 1080 × {height}
            </small>
          </div>
          {tab === "Drafts" && (
            <>
              <input
                aria-label="Draft name"
                value={project.name}
                onChange={(e) => edit({ name: e.target.value })}
                maxLength={60}
              />
              <button
                className="ps-cta"
                onClick={async () => {
                  if (await persist()) openProject(blank());
                }}
              >
                + New post
              </button>
              <small>
                Autosaved in this browser. Clearing site data removes drafts.
              </small>
              {list.map((d) => (
                <button
                  className="ps-draft"
                  key={d.id}
                  onClick={() => openProject(d.id === project.id ? project : d)}
                >
                  <Preview project={d} width={100} />
                  {d.name || "Untitled"} · {d.count} slides
                </button>
              ))}
            </>
          )}
          {tab === "Design" && (
            <>
              <button className="ps-cta" onClick={() => openFile("photos")}>
                + Add photos
              </button>
              <div className="ps-row" role="group" aria-label="Design options">
                {["Paper", "Backdrops", "Templates"].map(name => (
                  <button key={name} aria-pressed={designTab === name}
                    onClick={() => setDesignTab(name)}>{name}</button>
                ))}
              </div>
              {designTab === "Paper" ? <>
              <div className="ps-row">
                <button
                  onClick={() => {
                    edit({ layers: [], bg: "#fff8ed", texture: "Plain", backdrop: null, backdrops: [] });
                    select(null);
                  }}
                >
                  Blank canvas
                </button>
                <div className="ps-choice">
                  Paper
                  <ColorButton label="Paper colour" value={bg} onChange={bg => edit({ bg })} />
                </div>
              </div>
              <PaperPicker
                bg={bg}
                texture={project.texture}
                strength={project.strength}
                change={edit}
              />
              </> : designTab === "Backdrops" ? <>
                <div className="ps-row">
                  <button aria-pressed={!stack.length} onClick={() => saveStack([])}>Clear</button>
                  {["Film", "Scrapbook"].map(name => (
                    <button key={name} aria-pressed={stack.some(b => b.id === name)}
                      onClick={() => toggleBackdrop(name)}>{name}</button>
                  ))}
                </div>
                <small>Tap to stack or remove. Top layer first.</small>
                {stack.map(({id, opacity}, i) => (
                  <div className="ps-backdrop-layer" key={id}>
                    <div className="ps-row">
                      <strong>{id.replace(":", " · ")}</strong>
                      <button aria-label={"Raise " + id} disabled={i === stack.length-1}
                        onClick={() => shiftBackdrop(i, 1)}>↑</button>
                      <button aria-label={"Lower " + id} disabled={!i}
                        onClick={() => shiftBackdrop(i, -1)}>↓</button>
                      <button aria-label={"Remove " + id} onClick={() => toggleBackdrop(id)}>×</button>
                    </div>
                    <Slider label="Opacity" value={opacity}
                      change={value => saveStack(stack.map(b => b.id === id ? {...b, opacity:value} : b))} />
                  </div>
                )).reverse()}
                {[["Wall", tiles], ["Scene", sceneUrls]].map(([group, images]) => (
                  <React.Fragment key={group}>
                    <b>{group === "Wall" ? "Wall tiles" : "Pixel scenes"}</b>
                    <div className="ps-scenes ps-backdrops">
                      {Object.entries(images).map(([name, src]) => {
                        const id = group + ":" + name;
                        return <button key={id} aria-label={group + " " + name}
                          aria-pressed={stack.some(b => b.id === id)}
                          onClick={() => toggleBackdrop(id)}>
                          <img alt="" src={src} loading="lazy" />{name}
                        </button>;
                      })}
                    </div>
                  </React.Fragment>
                ))}
                <small>Applies behind all layers on every slide. Adjust the paper colour and texture under Paper.</small>
              </> : <>
              <div className="ps-row">
                <b>Variation</b>
                <div className="ps-space" />
                {pages(3).map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === variant}
                    onClick={() => vary(v)}
                  >
                    {v + 1}
                  </button>
                ))}
              </div>
              <div className="ps-templates">
                {templates.map((t) => (
                  <button
                    key={t.name}
                    aria-pressed={pack === t.name}
                    onClick={() =>
                      arrange(t.name, photos.length ? photos : sample)
                    }
                  >
                    <Preview project={t} width={240} />
                    {t.name}
                  </button>
                ))}
              </div>
              <small>
                Templates rebuild the layout from your photos. Tap a photo to
                replace it. Undo restores your last design.
              </small>
              </>}
            </>
          )}
          {tab === "Photos" && (
            <>
              <button className="ps-cta" onClick={() => openFile("photos")}>
                + Upload photos
              </button>
              <button
                disabled={!photos.length}
                onClick={() => arrange(pack, photos, (variant + 1) % 3)}
              >
                Auto layout · {photos.length} photos
              </button>
              <small>
                Choose several photos for a collage. Add slides first to spread
                the layout across them.
              </small>
              <b>Inbox cards</b>
              {!posts.length && (
                <small>
                  {handle
                    ? "Your wall has no memories yet."
                    : "Open Post from your wall’s Studio to add private inbox cards."}
                </small>
              )}
              {posts.map((p) => (
                <div key={p.id} className="ps-row">
                  <button
                    className="ps-memory"
                    onClick={() => run(() => inbox(p))}
                  >
                    {p.type} · {p.author || "Anonymous"}
                    <br />
                    {(p.text || "").slice(0, 50)}
                  </button>
                  {p.type === "Photo" && (
                    <button
                      onClick={() =>
                        run(async () => {
                          const img = await loadImage(p.src),
                            c = document.createElement("canvas");
                          c.width = img.width;
                          c.height = img.height;
                          c.getContext("2d").drawImage(img, 0, 0);
                          await addImage(c.toDataURL("image/jpeg", 0.94));
                        })
                      }
                    >
                      Photo only
                    </button>
                  )}
                </div>
              ))}
              <b>Pixel scenes</b>
              <div className="ps-scenes">
                {Object.entries(sceneUrls).map(([name, src]) => (
                  <button key={name} onClick={() => run(() => addImage(src))}>
                    <img alt={name} src={src} />
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === "Text" && (
            <>
              {[
                "Pixelify Sans",
                "Georgia",
                "Arial",
                "monospace",
                "cursive",
                "Impact",
              ].map((font) => (
                <button
                  className="ps-type"
                  key={font}
                  style={{ fontFamily: font }}
                  onClick={() =>
                    insert({
                      type: "text",
                      font,
                      text: "Your words",
                      w: 740,
                      h: 140,
                      color: "#faf3df",
                      shadow: true,
                    })
                  }
                >
                  + {font}
                </button>
              ))}
            </>
          )}
          {tab === "Stickers" && (
            <>
              <div className="ps-row">
                <button className="ps-cta" onClick={() => openFile("cut")}>
                  Make sticker
                </button>
                <button onClick={() => openFile("sticker")}>+ PNG</button>
                <button onClick={() => show("Draw")}>Draw</button>
              </div>
              {project.custom.length > 0 && (
                <div className="ps-scenes">
                  {project.custom.map((src, i) => (
                    <button
                      key={i}
                      onClick={() => run(() => addImage(src, "sticker"))}
                    >
                      <img src={src} alt={"My sticker " + (i + 1)} />
                    </button>
                  ))}
                </div>
              )}
              <StickerPicker
                className="ps-stickers"
                onPick={(symbol) =>
                  insert({ type: "sticker", symbol, w: 240, h: 240 })
                }
              />
              <b>Scrapbook</b>
              <div className="ps-row ps-wrap">
                {Object.entries(scrapSizes).map(([scrap, [w, h]]) => (
                  <button
                    key={scrap}
                    onClick={() =>
                      insert({
                        type: "scrap",
                        scrap,
                        w,
                        h,
                        color: scrap === "Tape" ? "#edd299" : "#ed7147",
                        angle: -8,
                      })
                    }
                  >
                    {scrap}
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === "Draw" && (
            <>
              <div className="guest ps-guest">
                <Doodle media={drawing} set={draw} paper={bg} />
              </div>
              <button
                className="ps-cta"
                disabled={!drawing.src}
                onClick={() =>
                  run(async () => {
                    await addImage(drawing.src, "sticker", true);
                    draw({});
                  })
                }
              >
                Add drawing as sticker
              </button>
            </>
          )}
          {tab === "Threads" && <StudioThreads model={threads} />}
          {tab === "Edit" && <small className="ps-gesture-hint">Drag to move · Pinch or scroll to resize · Twist or Shift+scroll to rotate</small>}
          {tab === "Edit" && <button onClick={() => show("Layers")}>← All layers</button>}
          {tab === "Layers" && (
            <>
              {!layers.length && (
                <small>Add photos, text or stickers to get started.</small>
              )}
              {[...layers].reverse().map((l, i) => (
                <button
                  key={l.id}
                  onClick={() => {
                    navigate(l.page ?? pageOf(l.x, count));
                    choose(l.id);
                  }}
                >
                  {layers.length - i} ·{" "}
                  {l.text || l.symbol || l.scrap || l.type} · Slide{" "}
                  {(l.page ?? pageOf(l.x, count)) + 1}
                </button>
              ))}
            </>
          )}
          {tab === "Edit" && active && (
            <>
              {active.type === "text" && (
                <>
                  <textarea
                    aria-label="Post text"
                    rows={2}
                    maxLength={220}
                    value={active.text}
                    onChange={(e) => patch({ text: e.target.value })}
                  />
                  {choice("Font", "font", [
                    "Pixelify Sans",
                    "Georgia",
                    "Arial",
                    "monospace",
                    "cursive",
                    "Impact",
                  ])}
                  {color("Text colour", "color")}
                  <div className="ps-row">
                    <button
                      aria-pressed={!!active.outline}
                      onClick={() =>
                        patch({ outline: active.outline ? null : "#141521" })
                      }
                    >
                      Outline
                    </button>
                    {active.outline && color("Edge", "outline")}
                  </div>
                  {slider("Curve", "curve", 0, -100, 100)}
                </>
              )}
              {active.type === "photo" && (
                <div className="ps-row">
                  <button
                    className="ps-cta"
                    onClick={() => openFile("replace")}
                  >
                    Replace photo
                  </button>
                  <button
                    disabled={!active.src}
                    onClick={() => cutout(active.src)}
                  >
                    Make sticker
                  </button>
                </div>
              )}
              {active.type === "scrap" && color("Colour", "color")}
              <div className="ps-row">
                <button onClick={() => reorder(-1)}>Lower</button>
                <button onClick={() => reorder(1)}>Raise</button>
                <button
                  onClick={() =>
                    insert({
                      ...active,
                      id: uid(),
                      x: clamp(active.x + 40, 0, count * 1080 - 1),
                      y: clamp(active.y + 40, 0, height),
                    })
                  }
                >
                  Copy
                </button>
                <button
                  onClick={() => {
                    edit({ layers: layers.filter((l) => l !== active) });
                    select(null);
                    show("Layers");
                  }}
                >
                  Delete
                </button>
              </div>
              <Slider
                label="Size"
                min={35}
                max={Math.max(2400, active.w)}
                value={active.w}
                change={(w) => patch({ w, h: (w * active.h) / active.w })}
              />
              {slider("Rotate", "angle", 0, -180, 180)}
              {slider("Opacity", "opacity", 100, 0, 100)}
              <div className="ps-row">
                <button
                  aria-pressed={!!active.flip}
                  onClick={() => patch({ flip: !active.flip })}
                >
                  Flip
                </button>
                <button
                  aria-pressed={!!active.shadow}
                  onClick={() => patch({ shadow: !active.shadow })}
                >
                  Shadow
                </button>
                {count > 1 && (
                  <button
                    onClick={() => {
                      const dest =
                        ((active.page ?? pageOf(active.x, count)) + 1) % count;
                      patch({
                        x: dest * 1080 + 540,
                        page: independent ? dest : undefined,
                      });
                      navigate(dest);
                      select(active.id);
                    }}
                  >
                    Next slide
                  </button>
                )}
              </div>
              {active.type === "photo" && (
                <>
                  {choice("Frame", "frame", [
                    "None",
                    "White",
                    "Polaroid",
                    "Film",
                  ])}
                  {choice("Shape", "mask", ["None", "Oval", "Torn", "Arch"])}
                  <b>Crop</b>
                  {slider("Width", "w", 800, 50, 2160)}
                  {slider("Height", "h", 800, 50, 2160)}
                  <Slider
                    label="Zoom %"
                    min={100}
                    max={300}
                    value={(active.zoom ?? 1) * 100}
                    change={(v) => patch({ zoom: v / 100 })}
                  />
                  {slider("Pan X", "panX", 0, -100, 100)}
                  {slider("Pan Y", "panY", 0, -100, 100)}
                  {choice("Filter", "filter", [
                    "Original",
                    "Mono",
                    "Warm",
                    "Cool",
                    "Vintage",
                  ])}
                  {slider("Brightness", "brightness", 100, 10, 200)}
                  {slider("Contrast", "contrast", 100, 0, 200)}
                  {slider("Grain", "grain", 0, 0, 100)}
                </>
              )}
              <small>Drag to move. Pull the corner to resize.</small>
            </>
          )}
        </aside>
      </div>
      <input type="file" ref={file} hidden accept="image/*" onChange={upload} />
      {(status || busy || saved.startsWith("Save failed")) && (
        <div role="status" className="ps-notice">
          {busy ? "Working…" : status || saved}
        </div>
      )}
      {cut && (
        <Cutout
          src={cut}
          onClose={() => cutout(null)}
          onAdd={(src) => {
            cutout(null);
            run(() => addImage(src, "sticker", true));
          }}
        />
      )}
    </div>
  );
}
