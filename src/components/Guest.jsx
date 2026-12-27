import React, { useState, useEffect, useRef } from "react";
import {
  compressImage,
  compressAudio,
  preferredAudioMime,
  formatBytes,
  blobToDataUrl,
} from "../lib/compress.mjs";
import "../styles/guest.css";

const palette = {
  font: ["Pixelify Sans", "Georgia", "monospace", "cursive"],
  ink: ["#252033", "#903d32", "#234977", "#265942"],
  paper: ["#ffe9cb", "#ffd0cd", "#c4dfec", "#d6e6bb"],
  tape: ["#f1b459", "#e88883", "#7ea6d4", "#87ae86"],
};
const defaultPrompts = [
  "What still makes you laugh together?",
  "Which day would you live over again?",
  "What’s a tiny thing they do that you love?",
  "Where did you first meet?",
];
const icons = {
  Note: (
    <>
      <path fill="#ffe9cb" d="M3 1h11v14H3z" />
      <path fill="#903d32" d="M5 4h7v1H5zM5 7h7v1H5zM5 10h4v1H5z" />
    </>
  ),
  Photo: (
    <>
      <path fill="#c4dfec" d="M1 3h4V1h5v2h5v11H1z" />
      <path
        fill="#234977"
        d="M6 5h4v1h1v1h1v3h-1v1h-1v1H6v-1H5v-1H4V7h1V6h1z"
      />
      <path fill="#fff" d="M6 7h2v2H6zm6-3h2v1h-2z" />
    </>
  ),
  Voice: (
    <>
      <path
        fill="#ffd0cd"
        d="M6 1h4v1h1v6h-1v1H6V8H5V2h1zM3 6h1v4h2v1h4v-1h2V6h1v5h-2v1H9v2h3v1H4v-1h3v-2H5v-1H3z"
      />
      <path fill="#903d32" d="M5 4h3v1H5zm0 2h3v1H5z" />
    </>
  ),
  Doodle: (
    <g transform="rotate(45 8 8)">
      <path fill="#f1b459" d="M6 1h4v11H6z" />
      <path fill="#ffd0cd" d="M6 0h4v3H6z" />
      <path fill="#ffe9cb" d="M6 3h4v1H6zm0 9h4v1H9v2H7v-2H6z" />
    </g>
  ),
};
const formatClock = (s) =>
  "0:" + String(Math.min(12, Math.floor(s))).padStart(2, "0");

function transformPhoto(img, rot = 0, crop = "orig", maxDim = 1200) {
  const sideways = rot % 180 !== 0;
  const rw = sideways ? img.height : img.width;
  const rh = sideways ? img.width : img.height;
  // First rotate onto an intermediate canvas
  const rotCanvas = document.createElement("canvas");
  rotCanvas.width = rw;
  rotCanvas.height = rh;
  const rg = rotCanvas.getContext("2d");
  rg.translate(rw / 2, rh / 2);
  rg.rotate((rot * Math.PI) / 180);
  rg.drawImage(img, -img.width / 2, -img.height / 2);
  // Compute centered crop box
  let sx = 0,
    sy = 0,
    sw = rw,
    sh = rh;
  if (crop !== "orig") {
    const target = crop === "1:1" ? 1 : 0.8;
    const current = rw / rh;
    if (current > target) {
      sw = Math.round(rh * target);
      sx = Math.round((rw - sw) / 2);
    } else if (current < target) {
      sh = Math.round(rw / target);
      sy = Math.round((rh - sh) / 2);
    }
  }
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(sw * scale));
  out.height = Math.max(1, Math.round(sh * scale));
  const og = out.getContext("2d");
  og.fillStyle = "#ffffff";
  og.fillRect(0, 0, out.width, out.height);
  og.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", 0.84);
}

function Media({ type, set, media, run }) {
  const ref = useRef(),
    audioInput = useRef(),
    rec = useRef(),
    rawPhoto = useRef(null),
    chunks = useRef([]),
    undoStack = useRef([]),
    drawn = useRef(false),
    disposed = useRef(false),
    [active, toggle] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [optimizing, setOptimizing] = useState(false),
    [sizeNote, setSizeNote] = useState(""),
    [photoRot, setPhotoRot] = useState(0),
    [photoCrop, setPhotoCrop] = useState("orig"),
    [color, ink] = useState("#382938"),
    [brush, setBrush] = useState(6),
    [eraser, setEraser] = useState(false),
    [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!active) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const id = setInterval(
      () => setElapsed(Math.min(12, (Date.now() - started) / 1000)),
      120,
    );
    return () => clearInterval(id);
  }, [active]);

  useEffect(() => {
    const c = ref.current;
    if (type !== "Doodle" || !c || !media.src) return;
    const img = new Image();
    img.onload = () => {
      c.getContext("2d").drawImage(img, 0, 0);
      drawn.current = true;
    };
    img.src = media.src;
  }, []);

  if (type === "Note") return null;
  if (type === "Photo")
    return (
      <>
        <input
          ref={ref}
          hidden
          type="file"
          accept="image/*"
          onChange={run(async (e) => {
            const file = e.target.files[0];
            e.target.value = "";
            if (!file) return;
            set({});
            setSizeNote("");
            setOptimizing(true);
            try {
              const out = await compressImage(file, {
                maxDim: 1200,
                maxChars: 1350000,
              });
              const img = new Image();
              img.src = out.src;
              await img.decode();
              if (!disposed.current) {
                rawPhoto.current = img;
                setPhotoRot(0);
                setPhotoCrop("orig");
                set({ src: out.src });
                if (out.originalBytes > out.bytes * 1.15)
                  setSizeNote(
                    `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
                  );
              }
            } finally {
              if (!disposed.current) setOptimizing(false);
            }
          })}
        />
        <button
          type="button"
          className="choose-photo"
          disabled={optimizing}
          onClick={() => ref.current.click()}
        >
          {optimizing
            ? "Compressing photo…"
            : media.src
              ? "Replace photo"
              : "↑ Choose photo"}
        </button>
        {sizeNote && <small className="g-size-note">{sizeNote}</small>}
        {media.src && (
          <>
            <img src={media.src} alt="Preview" />
            {rawPhoto.current && (
              <div className="g-photo-tools" role="group" aria-label="Crop and rotate">
                <button
                  type="button"
                  onClick={() => {
                    const nextRot = (photoRot + 90) % 360;
                    setPhotoRot(nextRot);
                    set({
                      src: transformPhoto(rawPhoto.current, nextRot, photoCrop),
                    });
                  }}
                >
                  ↻ 90°
                </button>
                {[
                  ["orig", "Original"],
                  ["1:1", "1:1"],
                  ["4:5", "4:5"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={photoCrop === val}
                    onClick={() => {
                      setPhotoCrop(val);
                      set({
                        src: transformPhoto(rawPhoto.current, photoRot, val),
                      });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </>
    );
  if (type === "Voice")
    return (
      <>
        <div className="g-voice-row">
          <button
            type="button"
            className={active ? "is-recording" : ""}
            onClick={run(async () => {
              if (active) {
                rec.current.stop();
                return;
              }
              if (!navigator.mediaDevices || !window.MediaRecorder)
                throw Error(
                  "Recording needs a secure connection and microphone access.",
                );
              const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
              });
              const close = () => stream.getTracks().forEach((t) => t.stop());
              if (disposed.current || rec.current?.state === "recording")
                return close();
              const start = Date.now();
              chunks.current = [];
              setSizeNote("");
              const mimeType = preferredAudioMime();
              let r;
              try {
                r = rec.current = new MediaRecorder(stream, {
                  ...(mimeType ? { mimeType } : {}),
                  audioBitsPerSecond: 32000,
                });
              } catch {
                try {
                  r = rec.current = new MediaRecorder(stream);
                } catch (err) {
                  close();
                  throw err;
                }
              }
              toggle(true);
              set({});
              const timer = setTimeout(() => {
                if (r.state === "recording") r.stop();
              }, 12000);
              r.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) chunks.current.push(e.data);
              };
              r.onstop = async () => {
                clearTimeout(timer);
                stream.getTracks().forEach((t) => t.stop());
                if (disposed.current) return;
                const elapsedSec = Math.max(
                  0.1,
                  Math.min(12, (Date.now() - start) / 1000),
                );
                const mime = r.mimeType || chunks.current[0]?.type || "audio/webm";
                const blob = new Blob(chunks.current, { type: mime });
                toggle(false);
                if (blob.size <= 0) return;
                setOptimizing(true);
                try {
                  if (blob.size > 320000) {
                    const out = await compressAudio(blob, { maxSeconds: 12 });
                    if (!disposed.current) {
                      set({ seconds: elapsedSec, src: out.src });
                      if (out.originalBytes > out.bytes * 1.15)
                        setSizeNote(
                          `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
                        );
                    }
                  } else {
                    const src = await blobToDataUrl(blob);
                    if (!disposed.current) set({ seconds: elapsedSec, src });
                  }
                } catch (err) {
                  if (!disposed.current) {
                    const src = await blobToDataUrl(blob);
                    if (src.length <= 1900000)
                      set({ seconds: elapsedSec, src });
                    else setSizeNote(err.message);
                  }
                } finally {
                  if (!disposed.current) setOptimizing(false);
                }
              };
              try {
                r.start();
              } catch (err) {
                close();
                toggle(false);
                clearTimeout(timer);
                throw err;
              }
            })}
          >
            {active ? `■ Stop (${formatClock(elapsed)})` : "● Record (12s max)"}
          </button>
          <input
            ref={audioInput}
            hidden
            type="file"
            accept="audio/webm,audio/mp4,audio/ogg,audio/mpeg,audio/wav,audio/aac,audio/x-m4a,audio/*"
            onChange={run(async (e) => {
              const file = e.target.files[0];
              e.target.value = "";
              if (!file) return;
              set({});
              setSizeNote("");
              setOptimizing(true);
              try {
                const out = await compressAudio(file, {
                  maxSeconds: 12,
                  maxChars: 1400000,
                });
                if (!disposed.current) {
                  set({ seconds: out.seconds, src: out.src });
                  if (out.originalBytes > out.bytes * 1.15)
                    setSizeNote(
                      `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
                    );
                }
              } finally {
                if (!disposed.current) setOptimizing(false);
              }
            })}
          />
          {!active && (
            <button
              type="button"
              disabled={optimizing}
              onClick={() => audioInput.current.click()}
            >
              {optimizing ? "Compressing…" : "↑ Upload"}
            </button>
          )}
        </div>
        {sizeNote && <small className="g-size-note">{sizeNote}</small>}
        {active && (
          <progress
            className="g-rec-bar"
            max={12}
            value={elapsed}
            aria-label="Recording progress"
          />
        )}
        {media.src && <audio controls src={media.src} />}
      </>
    );

  function saveSnapshot() {
    const c = ref.current;
    if (!c) return;
    if (drawn.current) set({ src: c.toDataURL() });
    else set({});
  }

  function undoStroke() {
    const c = ref.current;
    if (!c || !undoStack.current.length) return;
    const prev = undoStack.current.pop();
    c.getContext("2d").putImageData(prev.data, 0, 0);
    drawn.current = prev.drawn;
    setCanUndo(undoStack.current.length > 0);
    saveSnapshot();
  }

  function draw(e) {
    const c = ref.current,
      b = c.getBoundingClientRect(),
      g = c.getContext("2d");
    const x = ((e.clientX - b.left) * 600) / b.width;
    const y = ((e.clientY - b.top) * 360) / b.height;
    if (e.type === "pointerdown") {
      undoStack.current.push({
        data: g.getImageData(0, 0, 600, 360),
        drawn: drawn.current,
      });
      if (undoStack.current.length > 20) undoStack.current.shift();
      setCanUndo(true);
      c.setPointerCapture(e.pointerId);
      g.globalCompositeOperation = eraser ? "destination-out" : "source-over";
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = eraser ? brush * 2.5 : brush;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.arc(x, y, g.lineWidth / 2, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(x, y);
      if (!eraser) drawn.current = true;
      return;
    }
    if (!c.hasPointerCapture(e.pointerId)) return;
    g.globalCompositeOperation = eraser ? "destination-out" : "source-over";
    g.strokeStyle = color;
    g.lineWidth = eraser ? brush * 2.5 : brush;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineTo(x, y);
    g.stroke();
    g.beginPath();
    g.moveTo(x, y);
    if (!eraser) drawn.current = true;
  }

  return (
    <>
      <canvas
        ref={ref}
        width="600"
        height="360"
        aria-label="Doodle canvas"
        onPointerDown={draw}
        onPointerMove={draw}
        onPointerUp={saveSnapshot}
        onPointerCancel={saveSnapshot}
        onLostPointerCapture={saveSnapshot}
      />
      <div className="g-colors">
        {["#382938", "#e55545", "#386ab9", "#34845c"].map((v) => (
          <button
            aria-label={"Color " + v}
            aria-pressed={!eraser && color === v}
            type="button"
            key={v}
            style={{
              background: v,
              color: "white",
              padding: 5,
              width: 32,
              height: 32,
            }}
            onClick={() => {
              setEraser(false);
              ink(v);
            }}
          >
            {!eraser && color === v ? "✓" : ""}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={eraser}
          title="Eraser"
          onClick={() => setEraser(!eraser)}
        >
          Erase
        </button>
        <button
          type="button"
          disabled={!canUndo}
          title="Undo stroke"
          onClick={undoStroke}
        >
          ↶
        </button>
        <button
          type="button"
          onClick={() => {
            const c = ref.current;
            undoStack.current.push({
              data: c.getContext("2d").getImageData(0, 0, 600, 360),
              drawn: drawn.current,
            });
            setCanUndo(true);
            c.getContext("2d").clearRect(0, 0, 600, 360);
            drawn.current = false;
            set({});
          }}
        >
          Clear
        </button>
      </div>
      <div className="g-brushes" role="group" aria-label="Brush size">
        {[
          ["S", 3],
          ["M", 6],
          ["L", 12],
        ].map(([label, size]) => (
          <button
            key={label}
            type="button"
            aria-pressed={brush === size}
            onClick={() => setBrush(size)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

function loadDraft(handle) {
  try {
    return JSON.parse(sessionStorage.getItem("draft:" + handle) || "null");
  } catch {
    return null;
  }
}

export default function Guest({ handle, api, done, verified, meta }) {
  const initialDraft = useRef(loadDraft(handle)).current;
  const prompts = meta?.prompt
    ? [meta.prompt, ...defaultPrompts]
    : defaultPrompts;
  const [step, go] = useState(0),
    [type, choose] = useState(initialDraft?.type || "Note"),
    [text, write] = useState(initialDraft?.text || ""),
    [author, sign] = useState(initialDraft?.author || ""),
    [media, set] = useState({}),
    [prompt, rotate] = useState(0),
    [manualPrompt, pausePrompt] = useState(Boolean(meta?.prompt)),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [style, customize] = useState(() => ({
      ...Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, v[0]])),
      ...initialDraft?.style,
    }));

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "draft:" + handle,
        JSON.stringify({ type, text, author, style }),
      );
    } catch {}
  }, [handle, type, text, author, style]);

  useEffect(() => {
    if (step !== 1 || text || manualPrompt) return;
    const timer = setInterval(
      () => rotate((n) => (n + 1) % prompts.length),
      7000,
    );
    return () => clearInterval(timer);
  }, [step, text, manualPrompt, prompts.length]);

  const run = (fn) => async (e) => {
    warn("");
    try {
      await fn(e);
    } catch (ex) {
      warn(ex.message || "Couldn’t add that. Try again.");
    }
  };
  function next(n) {
    warn("");
    go(n);
    window.scrollTo(0, 0);
  }
  const send = run(async () => {
    wait(true);
    try {
      await api("post", {
        post: {
          type,
          text: text.trim(),
          author: author.trim(),
          ...media,
          style,
        },
      });
      try {
        sessionStorage.removeItem("draft:" + handle);
      } catch {}
      done();
    } finally {
      wait(false);
    }
  });
  const sheet = {
    background: style.paper,
    color: style.ink,
    fontFamily: style.font,
    "--tape": style.tape,
  };
  return (
    <section className="guest">
      <div className="g-track">
        For @{handle} {verified ? "✓" : ""} <span>{step + 1} / 3</span>
      </div>
      {meta?.title && <p className="g-wall-title">{meta.title}</p>}
      <h2>{["Pick a memory", "Make it yours", "Ready to send?"][step]}</h2>
      {step === 0 && (
        <div className="g-grid">
          {Object.keys(icons).map((t) => (
            <button
              key={t}
              onClick={() => {
                if (t !== type) {
                  choose(t);
                  set({});
                }
                next(1);
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                shapeRendering="crispEdges"
              >
                {icons[t]}
              </svg>
              {t}
            </button>
          ))}
        </div>
      )}
      <div hidden={step !== 1}>
        <div
          className="g-track g-prompt"
          onMouseEnter={() => pausePrompt(true)}
          onFocus={() => pausePrompt(true)}
        >
          <span aria-live="polite">{prompts[prompt % prompts.length]}</span>
          <button
            type="button"
            aria-label="Next prompt"
            onClick={() => {
              pausePrompt(true);
              rotate((prompt + 1) % prompts.length);
            }}
          >
            ↻
          </button>
        </div>
        <div className="g-sheet" style={sheet}>
          {step !== 0 && <Media key={type} {...{ type, set, media, run }} />}
          <textarea
            aria-label="Memory or caption"
            rows={type === "Note" ? 4 : 2}
            maxLength={200}
            value={text}
            onChange={(e) => write(e.target.value)}
            placeholder={
              type === "Note" ? "Write a memory…" : "Optional caption"
            }
          />
          <div className="g-track">
            <input
              aria-label="Your name (optional)"
              maxLength={32}
              value={author}
              onChange={(e) => sign(e.target.value)}
              placeholder="Your name (optional)"
            />
            <small>{text.length}/200</small>
          </div>
        </div>
        {Object.entries(palette).map(([k, values]) => (
          <div key={k} className="g-options">
            <span>{k}</span>
            {values.map((v, i) => (
              <button
                key={v}
                aria-label={k + " " + (k === "font" ? v : i + 1)}
                aria-pressed={style[k] === v}
                style={k === "font" ? { fontFamily: v } : { background: v }}
                onClick={() => customize({ ...style, [k]: v })}
              >
                {k === "font" ? "Aa" : ""}
              </button>
            ))}
          </div>
        ))}
      </div>
      {step === 2 && (
        <div className="g-sheet g-preview" style={sheet}>
          {media.src &&
            (type === "Voice" ? (
              <audio controls src={media.src} />
            ) : (
              <img src={media.src} alt={type} />
            ))}
          {text.trim() && <p>{text.trim()}</p>}
          <strong>— {author.trim() || "Anonymous"}</strong>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {step > 0 && (
        <div className="g-actions">
          <button disabled={busy} onClick={() => next(step - 1)}>
            {step === 1 ? "Back" : "Edit"}
          </button>
          <button
            disabled={busy}
            onClick={
              step === 2
                ? send
                : () => {
                    if (type === "Note" ? !text.trim() : !media.src)
                      return warn("Add your " + type.toLowerCase() + " first.");
                    next(2);
                  }
            }
          >
            {step === 1 ? "Preview →" : busy ? "Sending…" : "Send memory ↗"}
          </button>
        </div>
      )}
      <p className="g-info">
        Only the owner sees your memory. They can choose to share it.{" "}
        {verified ? "Instagram handle verified." : "Handle unverified."}
      </p>
    </section>
  );
}
