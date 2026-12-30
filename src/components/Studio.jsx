import { hexToHsl, hslToHex } from "./ColorButton";
import StudioThreads, { useThreads } from "./StudioThreads";
import { pruneThreads } from "../lib/studioThreads.mjs";
import { paintThreads } from "../lib/studioThreads.mjs";
import SheetGrip from "./SheetGrip";
import PaperPicker from "./PaperPicker";
import {materials, paintTexture, sheetURL} from "../lib/postTexture.mjs";
import {loadImage} from "../lib/art";
import StudioBar from "./StudioBar";
import PostStudio from "./PostStudio";
import { backdrop, loadBackdrop, sceneUrls } from "../lib/city";
import React, { useState, useRef, useEffect } from "react";
import { accents } from "../lib/colors.mjs";
import { Sticker, StickerPicker } from "./Sticker";
import { loadStickers, drawSticker } from "../lib/stickers";
import { paint } from "../lib/art";
import { inviteLink } from "../lib/links.mjs";
import { getQrCanvas } from "../lib/qr.js";
import "../styles/studio.css";

const iconPaths = {
  close: <path d="M18 6 6 18M6 6l12 12" />,
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </>
  ),
  redo: (
    <>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  rotate: (
    <>
      <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  up: <path d="M12 19V5m0 0-6 6m6-6 6 6" />,
  down: <path d="M12 5v14m0 0 6-6m-6 6-6-6" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
    </>
  ),
  scene: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 16-5-5-6 6-3-3-4 4" />
    </>
  ),
  layout: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </>
  ),
  alignLeft: <path d="M4 6h16M4 12h10M4 18h14" />,
  alignCenter: <path d="M4 6h16M7 12h10M5 18h14" />,
  alignRight: <path d="M4 6h16M10 12h10M6 18h14" />,
};
function Icon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name]}
    </svg>
  );
}

const formats = { Story: 1920, Portrait: 1350, Square: 1080 };
const modes = ["Poster", "Collage", "Reply", "Invite", "Recap", "Blank"];
const fonts = ["Pixelify Sans", "Georgia", "monospace", "cursive"];
const palette = [
  "#171928",
  "#ffe9cb",
  "#f17b45",
  "#b9a3ed",
  "#9edbc5",
  "#f6cb69",
];
const backgrounds = [...new Set([...palette, ...accents, "#183d43", "#4a2340", "#213967"])];
const quickColors = [...new Set([
  "#ffe9cb",
  "#171928",
  "#f17b45",
  "#ff7094",
  "#b9a3ed",
  "#9edbc5",
  "#f6cb69",
  "#89c2ff",
  "#ffffff",
  ...accents,
])];
const backdropNames = [...Object.keys(sceneUrls), "Film", "Scrapbook"];

function isDark(hex) {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const lum =
    0.299 * ((n >> 16) & 255) +
    0.587 * ((n >> 8) & 255) +
    0.114 * (n & 255);
  return lum < 140;
}

function InlineColorPicker({ value, onChange, label }) {
  const [h, s, l] = hexToHsl(value);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  return (
    <div className="igs-picker" role="group" aria-label={label}>
      <div className="igs-picker-row">
        <small>Hue</small>
        <input
          type="range"
          min="0"
          max="360"
          aria-label="Hue"
          className="igs-hue"
          value={h}
          onChange={(e) => onChange(hslToHex(+e.target.value, s || 85, l || 55))}
        />
      </div>
      <div className="igs-picker-row">
        <small>Shade</small>
        <input
          type="range"
          min="5"
          max="98"
          aria-label="Brightness"
          className="igs-shade"
          style={{
            background: `linear-gradient(to right, #000, hsl(${h}, ${s || 85}%, 50%), #fff)`,
          }}
          value={l}
          onChange={(e) => onChange(hslToHex(h, s || 85, +e.target.value))}
        />
      </div>
      <div className="igs-picker-hex">
        <i style={{ background: value }} aria-hidden="true" />
        <input
          type="text"
          aria-label="Hex color"
          maxLength={7}
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            if (/^#[a-f0-9]{6}$/i.test(v)) onChange(v.toLowerCase());
          }}
          onBlur={() => {
            if (!/^#[a-f0-9]{6}$/i.test(draft)) setDraft(value);
          }}
        />
      </div>
    </div>
  );
}

const layer = (
  text,
  x,
  y,
  size = 1,
  angle = 0,
  color = palette[1],
  font = fonts[0],
  align = "center",
  box = "none", // "none" | "solid" | "dark" | "outline"
) => ({
  id: crypto.randomUUID(),
  text,
  x,
  y,
  size,
  angle,
  color,
  font,
  align,
  box,
});

function prettyUrl(raw) {
  return raw.replace(/^https?:\/\//, "").replace(/\?guest=1$/, "");
}

function template(mode, posts, handle, url) {
  const title = layer("@" + handle, 540, 158, 0.85);
  if (mode === "Blank") return [];
  if (mode === "Recap")
    return [
      title,
      layer("In rewind", 540, 420, 1.45, -4, palette[2]),
      layer(String(posts.length), 540, 800, 3),
      layer(posts.length === 1 ? "memory" : "memories", 540, 1040),
      ...["Note", "Photo", "Voice", "Doodle"].map((t, i) =>
        layer(
          t + "   ×   " + posts.filter((p) => p.type === t).length,
          540,
          1240 + i * 120,
          0.86,
          0,
          palette[4],
        ),
      ),
    ];
  if (mode === "Poster")
    return [
      title,
      { ...layer(null, 540, 860, 1.16, -3), post: posts[0] },
      layer("After class", 540, 1550, 1.4, -4, palette[2]),
    ];
  if (mode === "Invite")
    return [
      layer("Leave me a\nmemory", 540, 340, 1.35, -3),
      layer("@" + handle, 540, 595, 0.82, 0, palette[2]),
      { ...layer(null, 540, 995, 0.82, 0), qr: url },
      layer(prettyUrl(url), 540, 1790, 0.62, 0, palette[1], fonts[0], "center", "dark"),
    ];
  if (mode === "Reply")
    return [
      title,
      { ...layer(null, 540, 785, 1, -4), post: posts[0] },
      layer("Made my day", 540, 1450, 1, 4, palette[5]),
    ];
  const count = posts.length,
    cols = Math.ceil(Math.sqrt(count * 0.75)),
    rows = Math.ceil(count / cols);
  return [
    title,
    ...posts.map((post, i) => {
      const row = Math.floor(i / cols),
        n = Math.min(cols, count - row * cols);
      return {
        ...layer(
          null,
          540 + (((i % cols) - (n - 1) / 2) * 980) / cols,
          270 + ((row + 0.5) * 1530) / rows,
          Math.min(1.05, 1.2 / cols, 1.48 / rows),
          i % 2 ? 4 : -4,
        ),
        post,
      };
    }),
  ];
}

function drawRoundedRect(g, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function snapAngle(deg) {
  const norm = (((deg % 360) + 540) % 360) - 180;
  const nearest = Math.round(norm / 45) * 45;
  if (Math.abs(norm - nearest) <= 4.5) {
    return { angle: nearest === -180 ? 180 : nearest, snapped: true };
  }
  return { angle: Math.round(norm), snapped: false };
}

function draw(canvas, layers, bg, height, images, grid, style, overlay, paper) {
  if (canvas.width !== 1080) canvas.width = 1080;
  if (canvas.height !== height) canvas.height = height;
  const g = canvas.getContext("2d");
  g.save();
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, height);
  if(style==="Plain" && paper?.texture)
    paintTexture(g,{bg,height,texture:paper.texture,strength:paper.strength},0,1080,images.get("paper"));
  g.fillStyle = "#ffffff24";
  if (grid)
    for (let x = 18; x < 1080; x += 42)
      for (let y = 18; y < height; y += 42) g.fillRect(x, y, 4, 4);
  backdrop(g, height, style);
  paintThreads(g, paper, 0, 1, height / 1920);

  let handleHit = null;
  const hitList = layers.map((l, idx) => {
    g.save();
    g.translate(l.x, (l.y * height) / 1920);
    g.rotate((l.angle * Math.PI) / 180);
    const scale = l.size * Math.min(1, height / 1500);
    g.scale(scale, scale);
    let w = 0,
      h = 0;
    if (l.sticker) {
      w = h = 240;
      drawSticker(g, images.get("stickers"), l.sticker, w);
    } else if (l.qr) {
      const qrImg = images.get(l.qr);
      if (qrImg) {
        w = 460;
        h = 460;
        g.shadowColor = "#08091288";
        g.shadowOffsetY = 12;
        g.shadowOffsetX = 10;
        g.fillStyle = "#ffe9cb";
        drawRoundedRect(g, -w / 2 - 22, -h / 2 - 22, w + 44, h + 44, 24);
        g.fill();
        g.shadowColor = "transparent";
        g.imageSmoothingEnabled = false;
        g.drawImage(qrImg, -w / 2, -h / 2, w, h);
      }
    } else if (l.post || l.photo) {
      const img = l.photo || images.get(l.post);
      if (img) {
        const ratio = Math.min(760 / img.width, 960 / img.height);
        w = img.width * ratio;
        h = img.height * ratio;
        g.shadowColor = "#08091277";
        g.shadowOffsetY = 12;
        g.shadowOffsetX = 10;
        if (l.photo) {
          g.fillStyle = "#fff3dc";
          g.fillRect(-w / 2 - 17, -h / 2 - 17, w + 34, h + 84);
          g.shadowColor = "transparent";
        }
        g.drawImage(img, -w / 2, -h / 2, w, h);
      }
    } else {
      const family = l.font || fonts[0];
      const face =
        family === "monospace" || family === "cursive"
          ? family
          : `"${family}", monospace`;
      g.font = `bold 84px ${face}`;
      g.textAlign = l.align || "center";
      g.textBaseline = "middle";
      const maxWidth = 970 / Math.max(1, Math.min(1.25, scale));
      const lines = (l.text || "").split("\n");
      const lineH = 104;
      h = lines.length * lineH;
      const widths = lines.map((s) => Math.min(maxWidth, g.measureText(s).width));
      w = Math.max(60, ...widths);
      const anchorX =
        l.align === "left" ? -w / 2 : l.align === "right" ? w / 2 : 0;

      // Support Instagram Story-style pill backgrounds & crisp outline mode
      const boxMode =
        l.box ||
        (style in sceneUrls && l.y > 1580 && (l.text || "").includes("/w/")
          ? "dark"
          : "none");
      if (boxMode === "solid" || boxMode === "dark") {
        lines.forEach((s, i) => {
          const ly = 52 + i * lineH - h / 2;
          const lw = Math.max(40, widths[i]) + 46;
          const lx =
            l.align === "left"
              ? anchorX - 23
              : l.align === "right"
                ? anchorX - lw + 23
                : -lw / 2;
          g.fillStyle = boxMode === "solid" ? l.color : "#10121dee";
          drawRoundedRect(g, lx, ly - 48, lw, 96, 18);
          g.fill();
        });
        g.fillStyle =
          boxMode === "solid"
            ? isDark(l.color)
              ? "#ffe9cb"
              : "#171928"
            : l.color;
        lines.forEach((s, i) => {
          g.fillText(s, anchorX, 52 + i * lineH - h / 2, maxWidth);
        });
      } else if (boxMode === "outline") {
        g.lineWidth = 14;
        g.lineJoin = "round";
        g.strokeStyle = isDark(l.color) ? "#ffe9cb" : "#10121d";
        lines.forEach((s, i) => {
          g.strokeText(s, anchorX, 52 + i * lineH - h / 2, maxWidth);
        });
        g.fillStyle = l.color;
        lines.forEach((s, i) => {
          g.fillText(s, anchorX, 52 + i * lineH - h / 2, maxWidth);
        });
      } else {
        g.fillStyle = l.color;
        lines.forEach((s, i) => {
          g.fillText(s, anchorX, 52 + i * lineH - h / 2, maxWidth);
        });
      }
    }

    // Selection frame + interactive resize/rotate corner handle (preview only, never exported)
    const inverse = g.getTransform().inverse();
    if (overlay && overlay.selected === idx && !overlay.editingText && w > 0) {
      const invScale = 1 / Math.max(0.25, scale);
      g.shadowColor = "transparent";
      g.strokeStyle = "#f17b45";
      g.lineWidth = 4 * invScale;
      g.setLineDash([14 * invScale, 10 * invScale]);
      g.strokeRect(-w / 2 - 22, -h / 2 - 22, w + 44, h + 44);
      g.setLineDash([]);

      // Draw bottom-right circular drag handle (scale + rotate)
      const hx = w / 2 + 22;
      const hy = h / 2 + 22;
      const hr = Math.min(46, Math.max(24, 30 * invScale));
      g.fillStyle = "#f17b45";
      g.strokeStyle = "#ffe9cb";
      g.lineWidth = Math.max(3, 5 * invScale);
      g.beginPath();
      g.arc(hx, hy, hr, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Tiny diagonal resize arrow glyph inside handle
      const a = hr * 0.42;
      g.strokeStyle = "#10121d";
      g.lineWidth = Math.max(2.5, 4 * invScale);
      g.beginPath();
      g.moveTo(hx - a, hy - a);
      g.lineTo(hx + a, hy + a);
      g.moveTo(hx + a * 0.25, hy + a);
      g.lineTo(hx + a, hy + a);
      g.lineTo(hx + a, hy + a * 0.25);
      g.moveTo(hx - a * 0.25, hy - a);
      g.lineTo(hx - a, hy - a);
      g.lineTo(hx - a, hy - a * 0.25);
      g.stroke();

      const worldMat = g.getTransform();
      const handleWorld = worldMat.transformPoint(new DOMPoint(hx, hy));
      const hitRadius = Math.max(58, hr * Math.max(0.5, scale) + 38);
      handleHit = (pt) =>
        Math.hypot(pt.x - handleWorld.x, pt.y - handleWorld.y) <= hitRadius;
    }

    g.restore();
    return (point) => {
      const p = inverse.transformPoint(point);
      return Math.abs(p.x) <= w / 2 + 24 && Math.abs(p.y) <= h / 2 + 24;
    };
  });

  // 45-degree rotational alignment guide passing through the active layer center
  if (
    overlay &&
    overlay.rotateGuide !== null &&
    overlay.rotateGuide !== undefined &&
    overlay.selected >= 0 &&
    layers[overlay.selected]
  ) {
    const activeLayer = layers[overlay.selected];
    const cx = activeLayer.x;
    const cy = (activeLayer.y * height) / 1920;
    const rad = (overlay.rotateGuide * Math.PI) / 180;
    const len = 2400;
    g.save();
    g.strokeStyle = "#8de5bde6";
    g.lineWidth = 4;
    g.setLineDash([18, 12]);
    g.beginPath();
    g.moveTo(cx - Math.cos(rad) * len, cy - Math.sin(rad) * len);
    g.lineTo(cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
    g.stroke();
    // Subtle perpendicular axis for 90° clarity
    g.strokeStyle = "#8de5bd77";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx + Math.sin(rad) * len, cy - Math.cos(rad) * len);
    g.lineTo(cx - Math.sin(rad) * len, cy + Math.cos(rad) * len);
    g.stroke();
    g.setLineDash([]);
    // Center pivot dot
    g.fillStyle = "#8de5bd";
    g.beginPath();
    g.arc(cx, cy, 10, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  if (overlay && (overlay.snapX || overlay.snapY || overlay.safe)) {
    g.save();
    if (overlay.safe && height === 1920) {
      g.strokeStyle = "#8de5bd88";
      g.lineWidth = 4;
      g.setLineDash([14, 10]);
      g.strokeRect(48, 220, 984, 1400);
      g.setLineDash([]);
    }
    g.strokeStyle = "#ff8146dd";
    g.lineWidth = 3;
    if (overlay.snapX) {
      g.beginPath();
      g.moveTo(540, 0);
      g.lineTo(540, height);
      g.stroke();
    }
    if (overlay.snapY) {
      g.beginPath();
      g.moveTo(0, height / 2);
      g.lineTo(1080, height / 2);
      g.stroke();
    }
    g.restore();
  }
  g.restore();
  return { hitList, handleHit };
}

const nextBoxMode = {
  none: "solid",
  solid: "dark",
  dark: "outline",
  outline: "none",
};
const boxLabel = {
  none: "Plain",
  solid: "Fill",
  dark: "Pill",
  outline: "Edge",
};

export default function Studio({
  startPost = false,
  recap = false,
  invite = false,
  posts = [],
  close,
  initialPost,
  handle,
  onPinToWall,
}) {
  const [makingPost, makePost] = useState(startPost);
  const [hasPost, mountPost] = useState(startPost);
  const postEditor = useRef(null);
  function switchMode(post) {
    if (!post) postEditor.current?.flush?.();
    if (post) mountPost(true);
    makePost(post);
  }
  function closeFromPost() {
    if (past.length) {
      makePost(false);
      message("Post saved locally. Close Story to discard its edits.");
    } else close();
  }
  const url = inviteLink(location.origin + "/w/" + handle);
  const initial = !handle ? "Blank" : recap
    ? "Recap"
    : invite
      ? "Invite"
      : initialPost
        ? "Reply"
        : posts.length
          ? "Collage"
          : "Invite";
  const defaultStyle = (m) =>
    m === "Invite" ? "Skyline" : m === "Collage" ? "Scrapbook" : "Film";

  // Active floating drawer/mode: null | "text" | "tray" | "stickers" | "backdrop" | "format"
  const [expanded, expand] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 860px)").matches
      : false,
  );
  const [sheet, setSheet] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(min-width: 860px)").matches
      ? "tray"
      : null,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 860px)");
    const onChange = (e) => {
      setIsDesktop(e.matches);
      if (e.matches) setSheet((s) => s || "tray");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const closeDrawer = () => {
    if (!isDesktop) setSheet(null);
  };
  useEffect(() => { expand(false); }, [sheet]);
  const visibleSheet =
    sheet === "text" ? "text" : sheet || (isDesktop ? "tray" : null);
  const [trayTab, setTrayTab] = useState(posts.length ? "Memories" : "Templates");
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [safeZone, setSafeZone] = useState(false);
  const [snap, setSnap] = useState({ snapX: false, snapY: false });
  const [rotateGuide, setRotateGuide] = useState(null);
  const [hud, setHud] = useState("");
  const [dragging, setDragging] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [overTrash, setOverTrash] = useState(false);
  const [status, message] = useState("");
  const [ready, loaded] = useState(false);

  const [history, setHistory] = useState(() => ({
    past: [],
    future: [],
    now: {
      mode: initial,
      layers: template(
        initial,
        initialPost ? [initialPost] : posts,
        handle,
        url,
      ),
      selected: initial === "Reply" ? 2 : -1,
      bg: palette[0],
      height: 1920,
      grid: false,
      style: defaultStyle(initial),
    },
  }));
  const { now, past, future } = history;
  const { mode, layers, selected, bg, height, grid, style } = now;
  const threads = useThreads(now, edit, sheet === "threads");
  const active = selected >= 0 ? layers[selected] : null;
  const isTextSelected = Boolean(
    active && !active.post && !active.photo && !active.qr && !active.sticker,
  );

  const dialog = useRef(),
    canvas = useRef(),
    upload = useRef(),
    hits = useRef([]),
    resizeHit = useRef(null),
    hudTimer = useRef(null),
    drag = useRef(),
    pointers = useRef(new Map()),
    trashRef = useRef(),
    images = useRef(new Map()),
    lastTap = useRef({ time: 0, i: -1 });

  function flashHud(text) {
    setHud(text);
    clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => {
      setHud("");
      setRotateGuide(null);
    }, 650);
  }

  function edit(patch, key) {
    const time = performance.now();
    setHistory((h) => {
      const merge = key && key === h.key && time - h.time < 650;
      return {
        now: pruneThreads({
          ...h.now,
          ...(typeof patch === "function" ? patch(h.now) : patch),
        }),
        past: merge ? h.past : [...h.past.slice(-39), h.now],
        future: [],
        key,
        time,
      };
    });
  }
  function select(index) {
    setHistory((h) => ({
      ...h,
      now: { ...h.now, selected: index },
      key: null,
    }));
  }
  function travel(redo) {
    const next = redo ? future[0] : past.at(-1);
    if (!next) return;
    setHistory({
      now: next,
      past: redo ? [...past, now] : past.slice(0, -1),
      future: redo ? future.slice(1) : [now, ...future],
    });
    message("");
  }
  function update(patch, index = selected) {
    edit(
      (state) => ({
        layers: state.layers.map((l, i) =>
          i === index ? { ...l, ...patch } : l,
        ),
      }),
      index + Object.keys(patch).join(","),
    );
  }
  function add(l) {
    const item = { ...l, id: crypto.randomUUID() };
    edit((state) => ({
      layers: [...state.layers, item],
      selected: state.layers.length,
    }));
  }
  function addSticker(sticker) {
    // Leave the message and reply text readable. Use another corner for
    // subsequent stickers instead of stacking them on top of each other.
    const placed = layers.filter((l) => l.sticker);
    const corners = [[900, 420], [180, 1540], [180, 420], [900, 1540],
      [900, 960], [180, 960], [540, 1670], [540, 310]];
    if (mode === "Blank") corners.unshift([540, 960]);
    const [x, y] = corners.find(([cx, cy]) =>
      placed.every((l) => Math.hypot(cx - l.x, cy - l.y) > 240 * l.size),
    ) || [540, 960];
    add({ ...layer(null, x, y, 1, 0), sticker });
    closeDrawer();
  }
  function openNewText() {
    add(layer("", 540, 960, 1.05, 0, quickColors[0], fonts[0], "center", "none"));
    setShowCustomPicker(false);
    setSheet("text");
  }
  function finishText() {
    if (isTextSelected && !(active.text || "").trim()) {
      edit((state) => ({
        layers: state.layers.filter((_, i) => i !== state.selected),
        selected: -1,
      }));
    }
    setSheet(null);
    setShowCustomPicker(false);
    if (isDesktop) setSheet("tray");
  }

  async function addPhotoFile(file, pos = null) {
    if (!file) return;
    const src = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const x = pos ? Math.min(1080, Math.max(0, pos.x)) : 540;
      const y = pos ? Math.min(1920, Math.max(0, (pos.y * 1920) / height)) : 960;
      add({ ...layer(null, x, y, 0.9, -4), photo: c });
      closeDrawer();
      message("");
    } catch {
      message("Could not open image. Try a JPEG or PNG.");
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  async function photo(e) {
    const file = e.target.files[0];
    e.target.value = "";
    await addPhotoFile(file);
  }

  function changeTemplate(m) {
    if (m === mode) return setSheet(null);
    const source =
      active?.post ||
      layers.find((l) => l.post)?.post ||
      initialPost ||
      posts[0];
    edit({
      mode: m,
      layers: template(m, m === "Reply" ? [source] : posts, handle, url),
      selected: m === "Reply" ? 2 : -1,
      style: defaultStyle(m),
      height: 1920,
    });
    closeDrawer();
    message("");
  }

  useEffect(() => {
    dialog.current.showModal();
    return () => images.current.clear();
  }, []);

  // Re-render preview canvas (draws immediately when cached for silky 60fps gestures!)
  useEffect(() => {
    let stale = false;
    const overlay = {
      ...snap,
      safe: safeZone,
      selected,
      editingText: sheet === "text",
      rotateGuide,
    };
    const needsPaper = style==="Plain" && materials.includes(now.texture) && !images.current.has("paper");
    const needsLoad = needsPaper || layers.some(
      ({ post, qr, sticker }) =>
        (sticker && !images.current.has("stickers")) ||
        (post && !images.current.has(post)) || (qr && !images.current.has(qr)),
    );
    if (!needsLoad && canvas.current && (!(style in sceneUrls) || images.current.has("scene:" + style))) {
      const result = draw(
        canvas.current,
        layers,
        bg,
        height,
        images.current,
        grid,
        style,
        overlay, now,
      );
      hits.current = result.hitList;
      resizeHit.current = result.handleHit;
      return;
    }
    loaded(false);
    (async () => {
      await Promise.all([document.fonts.ready, loadBackdrop(style)]);
      if (style in sceneUrls) images.current.set("scene:" + style, true);
      if (needsPaper) images.current.set("paper", await loadImage(sheetURL));
      for (const { post, qr, sticker } of layers) {
        if (sticker && !images.current.has("stickers")) {
          const atlas = await loadStickers();
          if (stale) return;
          images.current.set("stickers", atlas);
        }
        if (stale) return;
        if (qr && !images.current.has(qr)) {
          const qrCanvas = await getQrCanvas(qr, { size: 460, margin: 1 });
          if (stale) return;
          images.current.set(qr, qrCanvas);
        }
        if (!post || images.current.has(post)) continue;
        const img = document.createElement("canvas");
        await paint(img, post);
        if (stale) return;
        images.current.set(post, img);
      }
      if (!stale && canvas.current) {
        const result = draw(
          canvas.current,
          layers,
          bg,
          height,
          images.current,
          grid,
          style,
          overlay, now,
        );
        hits.current = result.hitList;
        resizeHit.current = result.handleHit;
        loaded(true);
      }
    })().catch(() => {
      if (!stale) message("A memory could not load. Remove it to export.");
    });
    return () => {
      stale = true;
    };
  }, [layers, now.threads, bg, height, grid, style, now.texture, now.strength, snap, safeZone, selected, sheet, rotateGuide]);

  // Non-passive wheel / trackpad pinch support
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    function handleWheel(e) {
      if (selected < 0 || !active || sheet === "text") return;
      e.preventDefault();
      if (e.shiftKey) {
        const raw = active.angle + Math.sign(e.deltaY) * 5;
        const { angle, snapped } = snapAngle(raw);
        setRotateGuide(snapped ? angle : null);
        update({ angle });
        flashHud(`${Math.round(active.size * 100)}% · ${angle}°`);
      } else {
        const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0018));
        const size = Math.min(3, Math.max(0.12, +(active.size * factor).toFixed(2)));
        update({ size });
        flashHud(`${Math.round(size * 100)}% · ${active.angle}°`);
      }
    }
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [selected, active, sheet, layers]);

  // Keyboard shortcuts for desktop precision
  useEffect(() => {
    function onKey(e) {
      if (makingPost) return;
      if (sheet === "text" || e.target.closest?.("input,textarea,select")) return;
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === "z") {
          e.preventDefault();
          return travel(e.shiftKey);
        }
        if (k === "d" && active) {
          e.preventDefault();
          return add({
            ...active,
            x: Math.min(1040, active.x + 30),
            y: Math.min(1880, active.y + 30),
          });
        }
        return;
      }
      if (!active) return;
      const step = e.shiftKey ? 24 : 5;
      const delta = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[e.key];
      if (delta) {
        e.preventDefault();
        return update({
          x: Math.min(1080, Math.max(0, active.x + delta[0])),
          y: Math.min(1920, Math.max(0, active.y + delta[1])),
        });
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeSelected();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, selected, sheet, past, future, layers, makingPost]);

  function clientToCanvas(clientX, clientY) {
    const r = canvas.current.getBoundingClientRect();
    return {
      x: ((clientX - r.left) * 1080) / r.width,
      y: ((clientY - r.top) * height) / r.height,
    };
  }
  function point(e) {
    return clientToCanvas(e.clientX, e.clientY);
  }
  function beginPinch(targetIdx) {
    const pts = [...pointers.current.values()];
    if (pts.length < 2) return;
    const [a, b] = pts;
    const item = layers[targetIdx];
    if (!item) return;
    const midClient = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const midCanvas = clientToCanvas(midClient.x, midClient.y);
    drag.current = {
      kind: "pinch",
      i: targetIdx,
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      startSize: item.size,
      startAngle: item.angle,
      offsetX: item.x - midCanvas.x,
      offsetY: item.y - (midCanvas.y * 1920) / height,
    };
  }
  function isOverTrash(clientX, clientY) {
    const el = trashRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      clientX >= r.left - 18 &&
      clientX <= r.right + 18 &&
      clientY >= r.top - 18 &&
      clientY <= r.bottom + 18
    );
  }
  function down(e) {
    if (sheet === "text" || pointers.current.size >= 2 || e.button !== 0) return;
    if (sheet === "threads") {
      const p = point(e);
      const i = hits.current.findLastIndex(test => test(p));
      threads.tap(layers[i]);
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.current.setPointerCapture(e.pointerId);

    // Two-finger pinch-to-move, scale & rotate (auto-picks layer if none selected!)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const midPt = clientToCanvas((a.x + b.x) / 2, (a.y + b.y) / 2);
      const hitIdx =
        selected >= 0
          ? selected
          : hits.current.findLastIndex((test) => test(midPt));
      const fallbackIdx =
        hitIdx >= 0
          ? hitIdx
          : hits.current.findLastIndex((test) =>
              test(clientToCanvas(a.x, a.y)),
            );
      if (fallbackIdx >= 0) {
        select(fallbackIdx);
        setSheet(null);
        setDragging(false);
        setOverTrash(false);
        beginPinch(fallbackIdx);
      }
      return;
    }

    const p = point(e);

    // Corner resize/rotate handle takes priority over body drag
    if (selected >= 0 && active && resizeHit.current?.(p)) {
      const cx = active.x;
      const cy = (active.y * height) / 1920;
      drag.current = {
        kind: "handle",
        i: selected,
        cx,
        cy,
        startDist: Math.hypot(p.x - cx, p.y - cy) || 1,
        startAng: (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI,
        startSize: active.size,
        startAngle: active.angle,
      };
      return;
    }

    const i = hits.current.findLastIndex((test) => test(p));
    if (i < 0) {
      select(-1);
      closeDrawer();
      return;
    }
    const nowTime = performance.now();
    if (lastTap.current.i === i && nowTime - lastTap.current.time < 320) {
      select(i);
      const item = layers[i];
      if (!item.post && !item.photo && !item.qr && !item.sticker) {
        setShowCustomPicker(false);
        setSheet("text");
      }
      lastTap.current = { time: 0, i: -1 };
      return;
    }
    lastTap.current = { time: nowTime, i };
    select(i);
    closeDrawer();
    drag.current = {
      kind: "move",
      i,
      moved: false,
      x: layers[i].x - p.x,
      y: layers[i].y - (p.y * 1920) / height,
      startX: e.clientX,
      startY: e.clientY,
    };
  }
  function move(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (!d) return;

    if (d.kind === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const midCanvas = clientToCanvas((a.x + b.x) / 2, (a.y + b.y) / 2);
      const size = Math.min(3, Math.max(0.15, +(d.startSize * (dist / d.dist)).toFixed(2)));
      const { angle, snapped } = snapAngle(d.startAngle + (ang - d.angle));
      let nx = Math.min(1080, Math.max(0, midCanvas.x + d.offsetX));
      let ny = Math.min(1920, Math.max(0, (midCanvas.y * 1920) / height + d.offsetY));
      const snapX = Math.abs(nx - 540) < 22;
      const snapY = Math.abs(ny - 960) < 22;
      if (snapX) nx = 540;
      if (snapY) ny = 960;
      setSnap({ snapX, snapY });
      setRotateGuide(snapped ? angle : null);
      flashHud(`${Math.round(size * 100)}% · ${angle}°`);
      update({ x: nx, y: ny, size, angle }, d.i);
      return;
    }

    if (d.kind === "handle") {
      const p = point(e);
      const dist = Math.hypot(p.x - d.cx, p.y - d.cy) || 1;
      const ang = (Math.atan2(p.y - d.cy, p.x - d.cx) * 180) / Math.PI;
      const size = Math.min(3, Math.max(0.15, +(d.startSize * (dist / d.startDist)).toFixed(2)));
      const { angle, snapped } = snapAngle(d.startAngle + (ang - d.startAng));
      setRotateGuide(snapped ? angle : null);
      flashHud(`${Math.round(size * 100)}% · ${angle}°`);
      update({ size, angle }, d.i);
      return;
    }

    if (d.kind !== "move") return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4)
      return;
    d.moved = true;
    setDragging(true);
    const p = point(e);
    let nx = Math.min(1080, Math.max(0, d.x + p.x));
    let ny = Math.min(1920, Math.max(0, d.y + (p.y * 1920) / height));
    const snapX = Math.abs(nx - 540) < 22;
    const snapY = Math.abs(ny - 960) < 22;
    if (snapX) nx = 540;
    if (snapY) ny = 960;
    setSnap({ snapX, snapY });
    setOverTrash(isOverTrash(e.clientX, e.clientY));
    update({ x: nx, y: ny }, d.i);
  }
  function up(e) {
    if (!pointers.current.delete(e.pointerId)) return;
    const d = drag.current;
    // Smoothly hand off from 2-finger pinch back to 1-finger move!
    if (d?.kind === "pinch" && pointers.current.size === 1) {
      const [rem] = [...pointers.current.values()];
      const remPt = clientToCanvas(rem.x, rem.y);
      const item = layers[d.i];
      if (item) {
        drag.current = {
          kind: "move",
          i: d.i,
          moved: true,
          x: item.x - remPt.x,
          y: item.y - (remPt.y * 1920) / height,
          startX: rem.x,
          startY: rem.y,
        };
        setRotateGuide(null);
        return;
      }
    }
    if (e.type === "pointerup" && d?.kind === "move" && d.moved && isOverTrash(e.clientX, e.clientY)) {
      edit((state) => ({
        layers: state.layers.filter((_, i) => i !== d.i),
        selected: -1,
      }));
      message("Layer removed.");
    }
    if (pointers.current.size === 0) drag.current = null;
    setDragging(false);
    setOverTrash(false);
    setSnap({ snapX: false, snapY: false });
    setRotateGuide(null);
  }

  function attemptClose() {
    if (past.length > 0 && !status.includes("discard")) {
      message("Unsaved studio edits — tap ✕ again to discard.");
      return;
    }
    close();
  }

  async function save(share) {
    try {
      message("");
      draw(canvas.current, layers, bg, height, images.current, grid, style, null, now);
      const blob = await new Promise((resolve) =>
        canvas.current.toBlob(resolve, "image/png"),
      );
      draw(canvas.current, layers, bg, height, images.current, grid, style, {
        ...snap,
        safe: safeZone,
        selected,
        editingText: sheet === "text",
      }, now);
      if (!blob) throw Error();
      const file = new File([blob], (handle || "poster") + "-" + mode + ".png", {
        type: "image/png",
      });
      if (share && navigator.canShare?.({ files: [file] }))
        return await navigator.share({
          files: [file],
          ...(mode === "Invite" ? { text: url } : {}),
        });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      if (share) message("File sharing unavailable. PNG downloaded instead.");
      else message("PNG saved!");
    } catch (e) {
      if (e.name !== "AbortError") message("Export failed. Try saving again.");
    }
  }

  function removeSelected() {
    if (selected < 0) return;
    edit((state) => ({
      layers: state.layers.filter((_, i) => i !== state.selected),
      selected: -1,
    }));
  }

  const formatShort = Object.entries(formats).find(([, v]) => v === height)?.[0] || "Story";

  return (
    <dialog
      className="studio-root"
      ref={dialog}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        if (makingPost) {
          e.preventDefault();
          postEditor.current?.leave();
          return;
        }
        if (sheet) {
          e.preventDefault();
          if (sheet === "text") finishText();
          else setSheet(null);
          return;
        }
        if (past.length > 0) {
          e.preventDefault();
          attemptClose();
        } else close();
      }}
      aria-label={makingPost ? "Post Studio" : mode === "Reply" ? "Reply studio" : "Poster studio"}
    >
      {hasPost && <PostStudio ref={postEditor} visible={makingPost} posts={posts}
        handle={handle} switchMode={switchMode} close={closeFromPost} onPinToWall={onPinToWall} />}
      <div
        className={"igs" + (dropActive ? " is-drop" : "")}
        hidden={makingPost}
        onDragOver={(e) => {
          if (Array.from(e.dataTransfer?.types || []).includes("Files")) {
            e.preventDefault();
            if (!dropActive) setDropActive(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false);
        }}
        onDrop={async (e) => {
          const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
            f.type.startsWith("image/"),
          );
          if (!files.length) return;
          e.preventDefault();
          setDropActive(false);
          const pos = canvas.current ? clientToCanvas(e.clientX, e.clientY) : null;
          for (let i = 0; i < files.length; i++) {
            const p = pos ? { x: pos.x + i * 36, y: pos.y + i * 36 } : null;
            await addPhotoFile(files[i], p);
          }
        }}
      >
      <input
        hidden
        type="file"
        aria-label="Upload photo"
        accept="image/*"
        ref={upload}
        onChange={photo}
      />

      <div className={"igs-shell" + (sheet === "text" ? " is-editing-text" : "")}>
        {/* Minimal top bar (Close / Undo / Redo / Format) */}
        {sheet !== "text" && (
          <StudioBar switchMode={switchMode} close={attemptClose}
            title={mode === "Reply" ? "Reply Studio" : "Studio"}
            undo={past.length ? () => travel(false) : null}
            redo={future.length ? () => travel(true) : null}>
            <button
              type="button"
              className="igs-pill-top"
              aria-label="Canvas format and template"
              aria-pressed={sheet === "format"}
              onClick={() => setSheet(sheet === "format" ? null : "format")}
            >
              {formatShort}<span> · {mode}</span> ▾
            </button>
          </StudioBar>
        )}

        {/* Live vertical Story Canvas */}
        <div className="igs-stage">
          <canvas
            ref={canvas}
            aria-label="Drag to move, pinch or drag corner to resize and rotate, double-tap text to edit."
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onLostPointerCapture={up}
          />
          {hud && !sheet && (
            <div className="igs-hud" aria-live="polite">
              {hud}
            </div>
          )}
          {dropActive && (
            <div className="igs-drop-overlay">Drop photos to add them</div>
          )}

          {/* Drag-to-delete trash target (IG Story signature!) */}
          {dragging && (
            <div
              ref={trashRef}
              className={"igs-trash" + (overTrash ? " is-over" : "")}
              aria-hidden="true"
            >
              {overTrash ? "Release to delete" : <Icon name="trash" size={20} />}
            </div>
          )}

          {/* Selected Layer Floating Quick Bar */}
          {!dragging && (!sheet || (isDesktop && sheet !== "text")) && active && (
            <div className="igs-selected-bar" role="group" aria-label="Selected layer actions">
              {isTextSelected && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomPicker(false);
                    setSheet("text");
                  }}
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                aria-label="Smaller"
                onClick={() => update({ size: Math.max(0.15, +(active.size - 0.12).toFixed(2)) })}
              >
                <Icon name="minus" size={16} />
              </button>
              <button
                type="button"
                aria-label="Larger"
                onClick={() => update({ size: Math.min(3, +(active.size + 0.12).toFixed(2)) })}
              >
                <Icon name="plus" size={16} />
              </button>
              <button
                type="button"
                aria-label="Rotate"
                onClick={() => update({ angle: (((active.angle + 15) + 540) % 360) - 180 })}
              >
                <Icon name="rotate" size={16} />
              </button>
              <button
                type="button"
                aria-label="Send back"
                disabled={selected <= 0}
                onClick={() => {
                  const next = [...layers];
                  [next[selected - 1], next[selected]] = [next[selected], next[selected - 1]];
                  edit({ layers: next, selected: selected - 1 });
                }}
              >
                <Icon name="down" size={16} />
              </button>
              <button
                type="button"
                aria-label="Bring front"
                disabled={selected >= layers.length - 1}
                onClick={() => {
                  edit({
                    layers: [...layers.filter((l) => l !== active), active],
                    selected: layers.length - 1,
                  });
                }}
              >
                <Icon name="up" size={16} />
              </button>
              <button
                type="button"
                aria-label="Duplicate"
                onClick={() =>
                  add({
                    ...active,
                    x: Math.min(1040, active.x + 30),
                    y: Math.min(1880, active.y + 30),
                  })
                }
              >
                <Icon name="copy" size={16} />
              </button>
              <button
                type="button"
                className="is-danger"
                aria-label="Delete layer"
                onClick={removeSelected}
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          )}

          {/* Status Toast inside canvas */}
          {status && (!sheet || (isDesktop && sheet !== "text")) && (
            <div className="igs-status" role="status">
              {status}
            </div>
          )}

          {/* === IG-STYLE TEXT EDITOR OVERLAY === */}
          {sheet === "text" && active && isTextSelected && (
            <div className="igs-text-overlay">
              <div className="igs-text-top">
                <button
                  type="button"
                  className="igs-icon"
                  aria-label="Cycle alignment"
                  onClick={() => {
                    const order = ["center", "left", "right"];
                    const cur = active.align || "center";
                    update({ align: order[(order.indexOf(cur) + 1) % 3] });
                  }}
                >
                  <Icon
                    name={
                      (active.align || "center") === "left"
                        ? "alignLeft"
                        : active.align === "right"
                          ? "alignRight"
                          : "alignCenter"
                    }
                  />
                </button>
                <button
                  type="button"
                  className="igs-pill-top"
                  aria-label="Text style"
                  onClick={() =>
                    update({ box: nextBoxMode[active.box || "none"] })
                  }
                >
                  A · {boxLabel[active.box || "none"]}
                </button>
                <button
                  type="button"
                  className="igs-done"
                  onClick={finishText}
                >
                  Done
                </button>
              </div>

              {/* Left vertical size slider (classic IG Story!) */}
              <div className="igs-size-rail">
                <input
                  type="range"
                  aria-label="Text size"
                  min="0.25"
                  max="2.8"
                  step="0.02"
                  value={active.size}
                  onChange={(e) => update({ size: +e.target.value })}
                />
              </div>

              <div className="igs-text-center">
                <textarea
                  autoFocus
                  rows={2}
                  ref={(el) => {
                    if (!el) return;
                    el.style.height = "auto";
                    el.style.height = Math.max(54, Math.min(el.scrollHeight, window.innerHeight * 0.44)) + "px";
                  }}
                  maxLength={300}
                  aria-label="Story text"
                  placeholder="Type something…"
                  value={active.text}
                  onChange={(e) => {
                    const el = e.target;
                    el.style.height = "auto";
                    el.style.height = Math.max(54, Math.min(el.scrollHeight, window.innerHeight * 0.44)) + "px";
                    update({ text: el.value });
                  }}
                  style={{
                    fontFamily:
                      active.font === "monospace" || active.font === "cursive"
                        ? active.font
                        : `"${active.font || fonts[0]}", monospace`,
                    textAlign: active.align || "center",
                    color:
                      active.box === "solid"
                        ? isDark(active.color)
                          ? "#ffe9cb"
                          : "#171928"
                        : active.color,
                    background:
                      active.box === "solid"
                        ? active.color
                        : active.box === "dark"
                          ? "#10121dee"
                          : "transparent",
                    textShadow:
                      active.box === "outline"
                        ? `0 0 8px ${isDark(active.color) ? "#ffe9cb" : "#000"}`
                        : "none",
                  }}
                />
              </div>

              <div className="igs-text-bottom">
                <div className="igs-font-strip" role="group" aria-label="Fonts">
                  {fonts.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={(active.font || fonts[0]) === f}
                      style={{
                        fontFamily:
                          f === "monospace" || f === "cursive"
                            ? f
                            : `"${f}", monospace`,
                      }}
                      onClick={() => update({ font: f })}
                    >
                      {f === "Pixelify Sans" ? "Pixel" : f}
                    </button>
                  ))}
                </div>
                <div className="igs-swatch-strip" role="group" aria-label="Colors">
                  {quickColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={"Color " + c}
                      aria-pressed={active.color.toLowerCase() === c.toLowerCase()}
                      style={{ background: c }}
                      onClick={() => update({ color: c })}
                    />
                  ))}
                  <button
                    type="button"
                    className="igs-plus-dot"
                    aria-label="Custom color"
                    aria-expanded={showCustomPicker}
                    onClick={() => setShowCustomPicker(!showCustomPicker)}
                  >
                    +
                  </button>
                </div>
                {showCustomPicker && (
                  <InlineColorPicker
                    label="Custom text color"
                    value={active.color}
                    onChange={(c) => update({ color: c })}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Side inspector on desktop / slide-up drawer on mobile */}
        <div
          className={
            "igs-side" +
            (sheet && sheet !== "text" ? " is-open" : "")
          }
        >
          {visibleSheet === "threads" && (
            <div className="igs-sheet" data-expanded={expanded}>
              <SheetGrip expanded={expanded} expand={expand} collapse={() => setSheet(null)} />
              <div className="igs-sheet-head">
                <b>Threads</b>
                <button className="igs-icon-sm" aria-label="Close threads" onClick={() => setSheet(null)}>×</button>
              </div>
              <StudioThreads model={threads} />
            </div>
          )}
          {visibleSheet === "stickers" && (
            <div className="igs-sheet" data-expanded={expanded}>
              <SheetGrip expanded={expanded} expand={expand} collapse={() => setSheet(null)} />
              <div className="igs-sheet-head">
                <b>Stickers</b>
                <button
                  type="button"
                  className="igs-icon-sm"
                  aria-label="Close stickers"
                  onClick={() => setSheet(null)}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
              <StickerPicker className="igs-symbol-grid" onPick={addSticker} />
            </div>
          )}

          {/* Add memories, photos and QR codes, or choose a template. */}
          {visibleSheet === "tray" && (
            <div className="igs-sheet" data-expanded={expanded}>
              <SheetGrip expanded={expanded} expand={expand} collapse={() => setSheet(null)} />
              <div className="igs-sheet-head">
                <div className="igs-sheet-tabs">
                  {!handle && <b>Add a photo</b>}
                  {handle && ["Memories", "Templates"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={trayTab === t}
                      onClick={() => setTrayTab(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="igs-icon-sm"
                  aria-label="Close panel"
                  onClick={() => setSheet(null)}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className="igs-action-row">
                <button
                  type="button"
                  className="igs-action-chip"
                  onClick={() => upload.current.click()}
                >
                  + Photo
                </button>
                {handle && <button
                  type="button"
                  className="igs-action-chip"
                  onClick={() => {
                    add({ ...layer(null, 540, 960, 0.72, 0), qr: url });
                    closeDrawer();
                  }}
                >
                  + QR code
                </button>}
              </div>

              {handle && trayTab === "Memories" && (
                <div className="igs-mem-grid">
                  {posts.length ? (
                    posts.map((p, i) => (
                      <button
                        key={p.id || i}
                        type="button"
                        className="igs-mem-tile"
                        style={{
                          background: p.style?.paper || "#ffe9cb",
                          color: p.style?.ink || "#252033",
                        }}
                        onClick={() => {
                          add({ ...layer(null, 540, 960, 0.78, i % 2 ? 3 : -3), post: p });
                          setSheet(null);
                        }}
                      >
                        {["Photo", "Doodle"].includes(p.type) ? (
                          <img src={p.src} alt="" />
                        ) : (
                          <span>{(p.text || p.type).slice(0, 42)}</span>
                        )}
                        <small>{p.author || p.type}</small>
                      </button>
                    ))
                  ) : (
                    <p className="igs-empty">No memories on this wall yet.</p>
                  )}
                </div>
              )}

              {handle && trayTab === "Templates" && (
                <div className="igs-template-pane">
                  <div className="igs-template-grid">
                    {modes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        disabled={!posts.length && m !== "Invite" && m !== "Blank"}
                        onClick={() => changeTemplate(m)}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {mode === "Invite" && (
                    <button
                      type="button"
                      className="igs-action-chip"
                      onClick={() =>
                        navigator.clipboard
                          ? navigator.clipboard.writeText(url).then(
                              () => {
                                message("Guest link copied.");
                                setSheet(null);
                              },
                              () => message(url),
                            )
                          : message(url)
                      }
                    >
                      Copy guest link for IG Link Sticker ↗
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === BACKDROP DRAWER === */}
          {visibleSheet === "backdrop" && (
            <div className="igs-sheet" data-expanded={expanded}>
              <SheetGrip expanded={expanded} expand={expand} collapse={() => setSheet(null)} />
              <div className="igs-sheet-head">
                <b>Backdrop</b>
                <div className="igs-sheet-mini-actions">
                  <button
                    type="button"
                    aria-pressed={grid}
                    onClick={() => edit({ grid: !grid })}
                  >
                    Dots
                  </button>
                  {height === 1920 && (
                    <button
                      type="button"
                      aria-pressed={safeZone}
                      onClick={() => setSafeZone(!safeZone)}
                    >
                      Safe zone
                    </button>
                  )}
                  <button
                    type="button"
                    className="igs-icon-sm"
                    aria-label="Close backdrop panel"
                    onClick={() => setSheet(null)}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              </div>
              <PaperPicker bg={bg} texture={style==="Plain"?(now.texture || "Plain"):null} strength={now.strength}
                change={patch=>edit({style:"Plain",...patch},patch.strength!=null?"strength":null)}/>
              <div className="igs-bg-strip">
                {backdropNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={style === name}
                    onClick={() => edit({ style: name,texture:"Plain" })}
                  >
                    <Swatch name={name} bg={bg} />
                    <span>{name}</span>
                  </button>
                ))}
              </div>
              <div className="igs-swatch-strip" role="group" aria-label="Background color">
                {backgrounds.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={"Background " + c}
                    aria-pressed={bg.toLowerCase() === c.toLowerCase()}
                    style={{ background: c }}
                    onClick={() =>
                      edit({
                        bg: c,
                        layers: layers.map((l) =>
                          l.color === c
                            ? {
                                ...l,
                                color: isDark(c) ? palette[1] : palette[0],
                              }
                            : l,
                        ),
                      })
                    }
                  />
                ))}
                <button
                  type="button"
                  className="igs-plus-dot"
                  aria-label="Custom background color"
                  aria-expanded={showCustomPicker}
                  onClick={() => setShowCustomPicker(!showCustomPicker)}
                >
                  +
                </button>
              </div>
              {showCustomPicker && (
                <InlineColorPicker
                  label="Custom background color"
                  value={bg}
                  onChange={(c) => edit({ bg: c })}
                />
              )}
            </div>
          )}

          {/* === FORMAT & TEMPLATE POPOVER === */}
          {visibleSheet === "format" && (
            <div className="igs-sheet" data-expanded={expanded}>
              <SheetGrip expanded={expanded} expand={expand} collapse={() => setSheet(null)} />
              <div className="igs-sheet-head">
                <b>{handle ? "Format & template" : "Format"}</b>
                <button
                  type="button"
                  className="igs-icon-sm"
                  aria-label="Close format panel"
                  onClick={() => setSheet(null)}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
              <div className="igs-format-row">
                {Object.entries(formats).map(([label, val]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={height === val}
                    onClick={() => edit({ height: val })}
                  >
                    {label}
                    <small>1080×{val}</small>
                  </button>
                ))}
              </div>
              {handle && <div className="igs-template-grid">
                {modes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    disabled={!posts.length && m !== "Invite" && m !== "Blank"}
                    onClick={() => changeTemplate(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>}
            </div>
          )}

          {/* Bottom Thumb-Zone Tool Dock + Export Bar */}
          {sheet !== "text" && (
            <div className="igs-footer">
              <div className="igs-dock" role="toolbar" aria-label="Studio tools">
                <button
                  type="button"
                  onClick={() => {
                    if (isTextSelected) {
                      setShowCustomPicker(false);
                      setSheet("text");
                    } else openNewText();
                  }}
                >
                  <span aria-hidden="true">Aa</span>
                  Text
                </button>
                <button
                  type="button"
                  aria-pressed={visibleSheet === "tray"}
                  onClick={() => setSheet(sheet === "tray" && !isDesktop ? null : "tray")}
                >
                  <Icon name="plus" size={19} />
                  Add
                </button>
                <button
                  type="button"
                  aria-pressed={visibleSheet === "stickers"}
                  onClick={() => setSheet(sheet === "stickers" ? null : "stickers")}
                >
                  <span aria-hidden="true"><Sticker symbol="Star" /></span>
                  Stickers
                </button>
                <button type="button" aria-pressed={visibleSheet === "threads"}
                  onClick={() => { select(-1); setSheet(sheet === "threads" ? null : "threads"); }}>
                  <span aria-hidden="true">⌁</span>Threads
                </button>
                <button
                  type="button"
                  aria-pressed={visibleSheet === "backdrop"}
                  onClick={() => {
                    setShowCustomPicker(false);
                    setSheet(sheet === "backdrop" && !isDesktop ? null : "backdrop");
                  }}
                >
                  <Icon name="scene" size={19} />
                  Scene
                </button>
                <button
                  type="button"
                  aria-pressed={visibleSheet === "format"}
                  onClick={() => setSheet(sheet === "format" && !isDesktop ? null : "format")}
                >
                  <Icon name="layout" size={19} />
                  Layout
                </button>
              </div>
              <small className="igs-kbd-hint">
                Drag to move · Scroll to resize · Shift+Scroll to rotate · Del removes
              </small>
              <div className="igs-bottom">
                <button
                  type="button"
                  className="igs-save"
                  disabled={!ready}
                  onClick={() => save(false)}
                >
                  ↓ Save PNG
                </button>
                <button
                  type="button"
                  className="igs-share"
                  disabled={!ready}
                  onClick={() => save(true)}
                >
                  Share Story ↗
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </dialog>
  );
}

function Swatch({ name, bg }) {
  const ref = useRef();
  useEffect(() => {
    let alive = true;
    loadBackdrop(name).then(() => {
      if (!alive || !ref.current) return;
      const g = ref.current.getContext("2d");
      g.setTransform(0.125, 0, 0, 0.125, 0, 0);
      g.fillStyle = bg;
      g.fillRect(0, 0, 1080, 1080);
      backdrop(g, 1080, name);
    });
    return () => {
      alive = false;
    };
  }, [name, bg]);
  return <canvas aria-hidden="true" width="135" height="135" ref={ref} />;
}
