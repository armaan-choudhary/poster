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
  "Layers",
  "Edit",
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
function Preview({ project, index = 0, width = 200 }) {
  const ref = useRef();
  useEffect(() => {
    let alive = true;
    const out = document.createElement("canvas");
    const frame = requestAnimationFrame(() =>
      renderSlide(out, project, index, width)
        .then(() => {
          if (!alive) return;
          const c = ref.current;
          c.width = out.width;
          c.height = out.height;
          c.getContext("2d").drawImage(out, 0, 0);
        })
        .catch(() => {
          if (alive)
            ref.current.setAttribute("aria-label", "Preview unavailable");
        }),
    );
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [project, index, width]);
  return <canvas ref={ref} style={{ aspectRatio: 1080 / project.height }} />;
}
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
export default function PostStudio({ posts = [], handle, close }) {
  const scope = handle ? "wall:" + handle : "standalone";
  const dialog = useRef(),
    area = useRef(),
    track = useRef(),
    file = useRef(),
    action = useRef(),
    drag = useRef(),
    history = useRef({ past: [], future: [] });
  const [pan, panning] = useState(false);
  const [project, set] = useState(starter),
    [selected, select] = useState(null),
    [tool, show] = useState("Design"),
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
    const d = dialog.current;
    d.showModal();
    const obs = new ResizeObserver(([e]) =>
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
      d.close();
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
  }, [width, count]);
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
    set({ ...project, ...patch, demo: false });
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
    edit(design);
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
      if (project.demo || layers.some(l => l.example) && !photos.length || (!layers.length && images.length > 1))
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
    if (pan || e.button !== 0 || drag.current) return;
    const r = track.current.getBoundingClientRect(),
      x = (e.clientX - r.left) / factor,
      y = (e.clientY - r.top) / factor;
    const resize = e.target.dataset.resize;
    const l = resize
      ? active
      : [...layers]
          .reverse()
          .find(
            (o) =>
              (o.page == null || o.page === pageOf(x, count)) && hit(o, x, y),
          );
    if (!l) {
      select(null);
      return;
    }
    select(l.id);
    drag.current = { before: project, l, x, y, resize, changed: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    move(true);
  }
  function motion(e) {
    const d = drag.current;
    if (!d) return;
    const r = track.current.getBoundingClientRect(),
      x = (e.clientX - r.left) / factor,
      y = (e.clientY - r.top) / factor;
    const { l } = d,
      dx = x - d.x,
      dy = y - d.y;
    if (!d.changed && Math.hypot(dx, dy) * factor < 3) return;
    d.changed = true;
    const ratio = clamp(
      Math.hypot(x - l.x, y - l.y) /
        Math.max(1, Math.hypot(d.x - l.x, d.y - l.y)),
      0.1,
      6,
    );
    const offset = independent ? l.page * 1080 : 0;
    const pos = d.resize
      ? { w: l.w * ratio, h: l.h * ratio }
      : {
          x: clamp(
            l.x + dx,
            offset + 1,
            independent ? offset + 1079 : count * 1080 - 1,
          ),
          y: clamp(l.y + dy, 0, height),
        };
    set({
      ...d.before,
      demo: false,
      layers: d.before.layers.map((o) => (o === l ? { ...o, ...pos } : o)),
    });
  }
  function finish(e) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    move(false);
    if (e.type === "pointercancel") set(d.before);
    else if (d.changed) remember(d.before);
    else if (!d.resize) show("Edit");
  }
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
  function menus(name) {
    panning(false);
    show(name);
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
      <label className="ps-choice">
        {label}
        <input
          type="color"
          value={active[key] || "#ffffff"}
          onChange={(e) => patch({ [key]: e.target.value })}
        />
      </label>
    );
  }
  const tab = tool === "Edit" && !active ? "Layers" : tool;
  return (
    <dialog
      ref={dialog}
      className="ps"
      aria-label="Post Studio"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (cut) cutout(null);
        else leave();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target.closest("input,textarea,select") || cut || busy) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          undo(e.shiftKey);
        }
      }}
    >
      <div className="ps-head">
        <button aria-label="Close Post Studio" onClick={leave}>
          ×
        </button>
        <strong>Post Studio</strong>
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
        <small>{saved || "On this device"}</small>
        <div className="ps-space" />
        <button
          aria-label="Undo post change"
          disabled={!history.current.past.length}
          onClick={() => undo(false)}
        >
          ↶
        </button>
        <button
          aria-label="Redo post change"
          disabled={!history.current.future.length}
          onClick={() => undo(true)}
        >
          ↷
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
      </div>
      <div className="ps-main" inert={!loaded || busy || !!cut}>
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
              disabled={count >= 10}
              onClick={() => {
                edit({ count: count + 1 });
                navigate(count);
              }}
            >
              + Slide
            </button>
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
                touchAction: pan ? "auto" : "none",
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
        <nav className="ps-tools">
          {tools.map((t, i) => (
            <button key={t} aria-pressed={t === tab} onClick={() => menus(t)}>
              <b>{["▦", "▧", "Aa", "✦", "✎", "▤", "☷"][i]}</b>
              {t}
            </button>
          ))}
        </nav>
        <aside className="ps-panel" key={tab}>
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
              <div className="ps-row">
                <button
                  onClick={() => {
                    edit({ layers: [], bg: "#fff8ed" });
                    select(null);
                  }}
                >
                  Blank canvas
                </button>
                <label className="ps-choice">
                  Paper
                  <input
                    type="color"
                    value={bg}
                    onChange={(e) => edit({ bg: e.target.value })}
                  />
                </label>
              </div>
              <div className="ps-row">
                <b>Templates</b>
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
    </dialog>
  );
}
