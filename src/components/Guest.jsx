import React, { useState, useEffect, useRef } from "react";
import {
  compressImage,
  compressAudio,
  preferredAudioMime,
  formatBytes,
  blobToDataUrl,
} from "../lib/compress.mjs";
import "../styles/guest.css";
import Doodle from "./Doodle";
import Colors from "./Colors";
import { Sticker, StickerPicker } from "./Sticker";
import { accents, lowContrast, lettering } from "../lib/colors.mjs";

const palette = {
  font: ["Pixelify Sans", "Georgia", "monospace", "cursive"],
  ink: ["#252033", "#903d32", "#234977", "#265942", "#5d367e", "#8e2854", "#914815", "#005a63", "#000000", "#ffffff"],
  paper: ["#ffe9cb", "#ffd0cd", "#c4dfec", "#d6e6bb", "#ffe594", "#d7cafa", "#b7eddf", "#fffdf3", "#ffd3ad", "#171928"],
  tape: ["#f1b459", "#e88883", "#7ea6d4", "#87ae86", ...accents],
};
const vibePresets = [
  { font: "Pixelify Sans", paper: "#ffe9cb", ink: "#252033", tape: "#f1b459" },
  { font: "Georgia", paper: "#fffdf3", ink: "#234977", tape: "#7ea6d4" },
  { font: "monospace", paper: "#171928", ink: "#ffe9cb", tape: "#f17b45" },
  { font: "cursive", paper: "#ffd0cd", ink: "#903d32", tape: "#e88883" },
  { font: "Pixelify Sans", paper: "#d6e6bb", ink: "#265942", tape: "#87ae86" },
  { font: "Georgia", paper: "#d7cafa", ink: "#5d367e", tape: "#b9a3ed" },
  { font: "monospace", paper: "#b7eddf", ink: "#005a63", tape: "#2fc5c5" },
  { font: "cursive", paper: "#ffe594", ink: "#914815", tape: "#ffcb55" },
];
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

const photoFilters = [
  ["orig", "Original"],
  ["disposable", "Disposable"],
  ["warm", "Warm"],
  ["sepia", "Sepia"],
  ["bw", "B&W"],
  ["pixel", "Pixel"],
];
function formatFilmDate(d = new Date()) {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `'${yy} ${mm} ${dd}`;
}
function applyDisposableLook(og, w, h, dateStamp) {
  const imgData = og.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    // Deterministic lightweight grain so re-crops stay stable.
    const px = i >> 2;
    const hash = Math.sin(px * 12.9898 + 78.233) * 43758.5453;
    const grain = ((hash - Math.floor(hash)) - 0.5) * 20;
    // Slight lifted matte blacks + warm green-gold disposable tint.
    const r = d[i] * 1.04 + 14 + grain;
    const g = d[i + 1] * 1.02 + 12 + grain * 0.9;
    const b = d[i + 2] * 0.88 + 16 + grain * 0.8;
    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }
  og.putImageData(imgData, 0, 0);
  // Gentle edge vignette.
  const rad = Math.max(w, h) * 0.72;
  const grad = og.createRadialGradient(w / 2, h / 2, rad * 0.35, w / 2, h / 2, rad);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(22,12,8,0.38)");
  og.fillStyle = grad;
  og.fillRect(0, 0, w, h);
  if (dateStamp) {
    const size = Math.max(14, Math.round(Math.min(w, h) * 0.055));
    const pad = Math.round(size * 0.9);
    const stamp = formatFilmDate();
    og.save();
    og.font = `700 ${size}px monospace`;
    og.textAlign = "right";
    og.textBaseline = "bottom";
    og.shadowColor = "rgba(255,110,24,0.85)";
    og.shadowBlur = Math.max(4, Math.round(size * 0.35));
    og.fillStyle = "#ff9a3c";
    og.fillText(stamp, w - pad, h - pad);
    og.restore();
  }
}
function transformPhoto(
  img,
  rot = 0,
  crop = "orig",
  filter = "orig",
  dateStamp = false,
  maxDim = 1200,
) {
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
  if (filter === "pixel") {
    const pxW = Math.max(24, Math.min(96, Math.round(out.width / 10)));
    const pxH = Math.max(24, Math.round((pxW * out.height) / out.width));
    const tiny = document.createElement("canvas");
    tiny.width = pxW;
    tiny.height = pxH;
    tiny.getContext("2d").drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, pxW, pxH);
    og.imageSmoothingEnabled = false;
    og.drawImage(tiny, 0, 0, out.width, out.height);
  } else {
    if (filter === "warm")
      og.filter = "contrast(1.05) saturate(1.18) sepia(0.22) brightness(1.03)";
    else if (filter === "sepia")
      og.filter = "sepia(0.88) contrast(1.06) brightness(0.98)";
    else if (filter === "bw")
      og.filter = "grayscale(1) contrast(1.22) brightness(1.02)";
    og.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
    og.filter = "none";
    if (filter === "disposable")
      applyDisposableLook(og, out.width, out.height, dateStamp);
  }
  return out.toDataURL("image/jpeg", 0.84);
}

function Media({ type, set, media, run }) {
  const ref = useRef(),
    camInput = useRef(),
    videoRef = useRef(),
    camStream = useRef(null),
    audioInput = useRef(),
    rec = useRef(),
    rawPhoto = useRef(null),
    chunks = useRef([]),
    disposed = useRef(false),
    [active, toggle] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [optimizing, setOptimizing] = useState(false),
    [sizeNote, setSizeNote] = useState(""),
    [photoRot, setPhotoRot] = useState(0),
    [photoCrop, setPhotoCrop] = useState("orig"),
    [photoFilter, setPhotoFilter] = useState("orig"),
    [dateStamp, setDateStamp] = useState(true),
    [compareSrc, setCompareSrc] = useState(""),
    [camOpen, setCamOpen] = useState(false),
    [facing, setFacing] = useState("user");

  const stopCamera = () => {
    camStream.current?.getTracks().forEach((t) => t.stop());
    camStream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      stopCamera();
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (camOpen && videoRef.current && camStream.current) {
      videoRef.current.srcObject = camStream.current;
      videoRef.current.play?.().catch(() => {});
    }
  }, [camOpen, facing]);

  const startCamera = async (nextFacing = facing) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      camInput.current?.click();
      return;
    }
    stopCamera();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
        audio: false,
      });
    } catch (err) {
      if (err?.name === "OverconstrainedError") {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      } else {
        throw err;
      }
    }
    if (disposed.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    camStream.current = stream;
    setFacing(nextFacing);
    setCamOpen(true);
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play?.().catch(() => {});
    }
  };

  const snapPhoto = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight)
      throw Error("Camera is still warming up. Try again.");
    const scale = Math.min(1, 1200 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(v.videoWidth * scale));
    c.height = Math.max(1, Math.round(v.videoHeight * scale));
    const g = c.getContext("2d");
    if (facing === "user") {
      g.translate(c.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(v, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.86);
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    stopCamera();
    setCamOpen(false);
    if (!disposed.current) {
      rawPhoto.current = img;
      setPhotoRot(0);
      setPhotoCrop("orig");
      setPhotoFilter("orig");
      setDateStamp(true);
      setCompareSrc("");
      setSizeNote("");
      set({ src: dataUrl });
    }
  };

  const handlePhotoFile = async (file) => {
    if (!file) return;
    stopCamera();
    setCamOpen(false);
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
        setPhotoFilter("orig");
        setDateStamp(true);
        setCompareSrc("");
        set({ src: out.src });
        if (out.originalBytes > out.bytes * 1.15)
          setSizeNote(
            `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
          );
      }
    } finally {
      if (!disposed.current) setOptimizing(false);
    }
  };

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
            await handlePhotoFile(file);
          })}
        />
        <input
          ref={camInput}
          hidden
          type="file"
          accept="image/*"
          capture="environment"
          onChange={run(async (e) => {
            const file = e.target.files[0];
            e.target.value = "";
            await handlePhotoFile(file);
          })}
        />
        <div className="g-photo-source">
          <button
            type="button"
            className="choose-photo"
            disabled={optimizing}
            onClick={() => {
              stopCamera();
              setCamOpen(false);
              ref.current.click();
            }}
          >
            {optimizing
              ? "Compressing…"
              : media.src
                ? "Replace"
                : "↑ Choose photo"}
          </button>
          <button
            type="button"
            className={"choose-photo g-cam-btn" + (camOpen ? " is-active" : "")}
            disabled={optimizing}
            onClick={run(async () => {
              if (camOpen) {
                stopCamera();
                setCamOpen(false);
              } else {
                await startCamera(facing);
              }
            })}
          >
            {camOpen ? "× Close" : "◉ Camera"}
          </button>
        </div>
        {camOpen && (
          <div className="g-camera-box">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={facing === "user" ? "is-mirrored" : ""}
            />
            <div className="g-camera-controls">
              <button
                type="button"
                className="g-snap-btn"
                onClick={run(snapPhoto)}
              >
                ● Snap
              </button>
              <button
                type="button"
                aria-label="Switch camera"
                onClick={run(async () => {
                  await startCamera(facing === "user" ? "environment" : "user");
                })}
              >
                ⇄ Flip
              </button>
            </div>
          </div>
        )}
        {sizeNote && <small className="g-size-note">{sizeNote}</small>}
        {media.src && !camOpen && (
          <>
            <img src={compareSrc || media.src} alt={compareSrc ? "Original preview" : "Preview"} />
            {rawPhoto.current && (
              <>
                <div className="g-photo-tools" role="group" aria-label="Crop and rotate">
                  <button
                    type="button"
                    onClick={() => {
                      const nextRot = (photoRot + 90) % 360;
                      setPhotoRot(nextRot);
                      setCompareSrc("");
                      set({
                        src: transformPhoto(
                          rawPhoto.current,
                          nextRot,
                          photoCrop,
                          photoFilter,
                          dateStamp,
                        ),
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
                        setCompareSrc("");
                        set({
                          src: transformPhoto(
                            rawPhoto.current,
                            photoRot,
                            val,
                            photoFilter,
                            dateStamp,
                          ),
                        });
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="g-photo-tools g-photo-filters" role="group" aria-label="Photo filter">
                  {photoFilters.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={photoFilter === val}
                      onClick={() => {
                        setPhotoFilter(val);
                        setCompareSrc("");
                        set({
                          src: transformPhoto(
                            rawPhoto.current,
                            photoRot,
                            photoCrop,
                            val,
                            dateStamp,
                          ),
                        });
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {photoFilter !== "orig" && (
                  <div className="g-photo-subrow">
                    {photoFilter === "disposable" && (
                      <button
                        type="button"
                        className="g-stamp-toggle"
                        aria-pressed={dateStamp}
                        onClick={() => {
                          const next = !dateStamp;
                          setDateStamp(next);
                          setCompareSrc("");
                          set({
                            src: transformPhoto(
                              rawPhoto.current,
                              photoRot,
                              photoCrop,
                              photoFilter,
                              next,
                            ),
                          });
                        }}
                      >
                        {dateStamp ? "✓ Date stamp" : "Date stamp"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={compareSrc ? "is-comparing" : ""}
                      onPointerDown={() => {
                        setCompareSrc(
                          transformPhoto(
                            rawPhoto.current,
                            photoRot,
                            photoCrop,
                            "orig",
                            false,
                          ),
                        );
                      }}
                      onPointerUp={() => setCompareSrc("")}
                      onPointerLeave={() => setCompareSrc("")}
                      onPointerCancel={() => setCompareSrc("")}
                    >
                      {compareSrc ? "Original" : "Hold to compare"}
                    </button>
                  </div>
                )}
              </>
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

  return null;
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
  const allowedTypes =
    Array.isArray(meta?.types) && meta.types.length
      ? Object.keys(icons).filter((t) => meta.types.includes(t))
      : Object.keys(icons);
  const prompts = meta?.prompt
    ? [meta.prompt, ...defaultPrompts]
    : defaultPrompts;
  const initialType =
    initialDraft?.type && allowedTypes.includes(initialDraft.type)
      ? initialDraft.type
      : allowedTypes[0];
  const [step, go] = useState(0),
    [type, choose] = useState(initialType),
    [text, write] = useState(initialDraft?.text || ""),
    [author, sign] = useState(initialDraft?.author || ""),
    [media, set] = useState({}),
    [prompt, rotate] = useState(0),
    [manualPrompt, pausePrompt] = useState(Boolean(meta?.prompt)),
    [showStickers, setShowStickers] = useState(false),
    [vibeIdx, setVibeIdx] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [style, customize] = useState(() => ({
      ...Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, v[0]])),
      ...initialDraft?.style,
    }));
  const activeType = allowedTypes.includes(type) ? type : allowedTypes[0];
  const accent = meta?.accent || "#f17b45";
  const accentInk = lettering(accent);

  useEffect(() => {
    if (!allowedTypes.includes(type)) {
      choose(allowedTypes[0]);
      set({});
    }
  }, [allowedTypes.join(",")]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "draft:" + handle,
        JSON.stringify({ type: activeType, text, author, style }),
      );
    } catch {}
  }, [handle, activeType, text, author, style]);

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
  function shuffleVibe() {
    const nextIdx = (vibeIdx + 1) % vibePresets.length;
    setVibeIdx(nextIdx);
    const preset = vibePresets[nextIdx];
    customize((prev) => ({
      ...preset,
      ...(prev.sticker ? { sticker: prev.sticker } : {}),
    }));
  }
  const send = run(async () => {
    wait(true);
    try {
      const cleanStyle = {
        font: style.font,
        ink: style.ink,
        paper: style.paper,
        tape: style.tape,
        ...(style.sticker ? { sticker: style.sticker } : {}),
      };
      await api("post", {
        post: {
          type: activeType,
          text: text.trim(),
          author: author.trim(),
          ...media,
          style: cleanStyle,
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
    <section
      className="guest"
      style={{ "--g-accent": accent, "--g-accent-ink": accentInk }}
    >
      <div className="g-track">
        For @{handle} {verified ? "✓" : ""} <span>{step + 1} / 3</span>
      </div>
      {meta?.title && <p className="g-wall-title">{meta.title}</p>}
      {meta?.welcome && step === 0 && (
        <p className="g-welcome">{meta.welcome}</p>
      )}
      <h2>{["Pick a memory", "Make it yours", "Ready to send?"][step]}</h2>
      {step === 0 && (
        <div
          className={
            "g-grid" + (allowedTypes.length === 1 ? " is-single" : "")
          }
        >
          {allowedTypes.map((t) => (
            <button
              key={t}
              onClick={() => {
                if (t !== activeType) {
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
        {step !== 0 && activeType === "Doodle" && (
          <Doodle media={media} set={set} paper={style.paper} />
        )}
        <div className="g-sheet" style={sheet}>
          {style.sticker && (
            <Sticker symbol={style.sticker} className="g-sheet-sticker" />
          )}
          {step !== 0 && activeType !== "Doodle" && (
            <Media key={activeType} {...{ type: activeType, set, media, run }} />
          )}
          <textarea
            aria-label="Memory or caption"
            rows={activeType === "Note" ? 4 : 2}
            maxLength={200}
            value={text}
            onChange={(e) => write(e.target.value)}
            placeholder={
              activeType === "Note" ? "Write a memory…" : "Optional caption"
            }
          />
          <div className="g-track">
            <input
              aria-label={
                meta?.requireName ? "Your name (required)" : "Your name (optional)"
              }
              required={Boolean(meta?.requireName)}
              maxLength={32}
              value={author}
              onChange={(e) => sign(e.target.value)}
              placeholder={
                meta?.requireName ? "Your name (required)" : "Your name (optional)"
              }
            />
            <small>{text.length}/200</small>
          </div>
        </div>
        <div className="g-quick-row">
          <button type="button" onClick={shuffleVibe}>
            ↻ Shuffle vibe
          </button>
          <button
            type="button"
            aria-expanded={showStickers}
            onClick={() => setShowStickers((v) => !v)}
          >
            {style.sticker ? `★ ${style.sticker}` : "+ Sticker"}
          </button>
          {style.sticker && (
            <button
              type="button"
              aria-label="Remove sticker"
              onClick={() => {
                const { sticker: _, ...rest } = style;
                customize(rest);
              }}
            >
              ×
            </button>
          )}
        </div>
        {showStickers && (
          <StickerPicker
            className="g-sticker-grid"
            onPick={(symbol) => {
              customize({ ...style, sticker: symbol });
              setShowStickers(false);
            }}
          />
        )}
        <div className="g-options">
          <span>Font</span>
          {palette.font.map((font) => (
            <button key={font} type="button" aria-label={"Font " + font}
              aria-pressed={style.font === font} style={{fontFamily:font}}
              onClick={() => customize({...style,font})}>Aa</button>
          ))}
        </div>
        {["ink", "paper", "tape"].map((k) => (
          <div key={k} className="g-color-row">
            <span>{k}</span>
            <Colors label={k} colors={palette[k]} value={style[k]}
              onChange={(value) => customize({...style,[k]:value})} />
          </div>
        ))}
        {lowContrast(style.ink, style.paper) && (
          <button type="button" className="g-contrast"
            onClick={() => customize({...style, ink:lettering(style.paper)})}>
            Low contrast · Fix ink
          </button>
        )}
      </div>
      {step === 2 && (
        <div className="g-sheet g-preview" style={sheet}>
          {style.sticker && (
            <Sticker symbol={style.sticker} className="g-sheet-sticker" />
          )}
          {media.src &&
            (activeType === "Voice" ? (
              <audio controls src={media.src} />
            ) : (
              <img src={media.src} alt={activeType} />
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
                    if (activeType === "Note" ? !text.trim() : !media.src)
                      return warn(
                        "Add your " + activeType.toLowerCase() + " first.",
                      );
                    if (meta?.requireName && !author.trim())
                      return warn("Add your name first.");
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
