import React, { useEffect, useRef, useState } from "react";
import { compressImage, formatBytes } from "../lib/compress.mjs";
import { normalizeTheme } from "../lib/themeSettings.mjs";

export default function AppearancePage({
  wall,
  tiles,
  saveTheme,
  onEditGuestPage,
  onDirtyChange,
}) {
  const saved = normalizeTheme(wall.theme);
  const [name, setName] = useState(saved.name);
  const [dim, setDim] = useState(saved.dim);
  const [image, setImage] = useState(saved.image);
  const [custom, setCustom] = useState(saved.image);
  const [sizeNote, setSizeNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const next = normalizeTheme(wall.theme);
    setName(next.name);
    setDim(next.dim);
    setImage(next.image);
    if (next.image) setCustom(next.image);
  }, [wall.theme?.name, wall.theme?.dim, wall.theme?.image]);

  const effectiveImage = name === "Custom" ? image : null;
  const isDirty =
    name !== saved.name ||
    dim !== saved.dim ||
    effectiveImage !== saved.image;

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    setSizeNote("");
    try {
      const out = await compressImage(file, {
        maxDim: 900,
        maxChars: 780000,
        startQuality: 0.78,
        minQuality: 0.36,
      });
      setCustom(out.src);
      setImage(out.src);
      setName("Custom");
      if (out.originalBytes > out.bytes * 1.15) {
        setSizeNote(
          `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
        );
      }
    } catch (err) {
      setError(err.message || "Choose a valid photo.");
    } finally {
      setBusy(false);
    }
  }

  function revert() {
    setName(saved.name);
    setDim(saved.dim);
    setImage(saved.image);
    setError("");
    setSizeNote("");
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      await saveTheme({ name, dim, image: effectiveImage }, "Appearance saved.");
    } catch (err) {
      setError(err.message || "Could not save appearance.");
    } finally {
      setBusy(false);
    }
  }

  const bg = effectiveImage || tiles[name] || tiles.Rooftops;

  return (
    <main className="owner-page">
      <div className="owner-page-inner">
        <header className="owner-page-head">
          <div>
            <h1 tabIndex={-1}>Appearance</h1>
            <p>Choose your wall wallpaper and background dim level.</p>
          </div>
          <div className="owner-page-head-actions">
            <button type="button" onClick={onEditGuestPage}>
              Edit guest page →
            </button>
          </div>
        </header>

        <section className="page-card">
          <div
            className="wall-sample"
            style={{
              backgroundImage:
                "linear-gradient(rgb(5 7 17 / " +
                dim +
                "%),rgb(5 7 17 / " +
                dim +
                "%)),url(" +
                bg +
                ")",
            }}
          >
            <span>{name}</span>
          </div>

          <div>
            <h3>Wallpaper</h3>
            <div className="tile-options" style={{ marginTop: 10 }}>
              {Object.entries(tiles).map(([tileName, url]) => (
                <button
                  key={tileName}
                  type="button"
                  aria-pressed={name === tileName}
                  onClick={() => {
                    setName(tileName);
                    setImage(null);
                  }}
                >
                  <span style={{ backgroundImage: "url(" + url + ")" }} />
                  {tileName}
                </button>
              ))}
            </div>
          </div>

          <input
            ref={inputRef}
            hidden
            type="file"
            accept="image/*"
            onChange={upload}
          />
          <div className="upload-row">
            {custom && (
              <button
                type="button"
                aria-pressed={name === "Custom"}
                onClick={() => {
                  setName("Custom");
                  setImage(custom);
                }}
              >
                Custom
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy
                ? "Compressing…"
                : custom
                  ? "Replace image"
                  : "↑ Upload wallpaper"}
            </button>
          </div>
          {sizeNote && <small>{sizeNote}</small>}

          <label className="dimmer">
            <span>
              Dim background <output>{dim}%</output>
            </span>
            <input
              type="range"
              value={dim}
              aria-label="Dim background"
              min="0"
              max="100"
              onChange={(e) => setDim(+e.target.value)}
            />
          </label>
        </section>

        <div className="page-sticky-footer">
          <div>
            {error ? (
              <small role="alert">{error}</small>
            ) : isDirty ? (
              <small className="menu-dirty-note">Unsaved changes</small>
            ) : (
              <small>All appearance changes saved</small>
            )}
          </div>
          <div className="page-actions-row">
            {isDirty && (
              <button type="button" disabled={busy} onClick={revert}>
                Revert
              </button>
            )}
            <button
              type="button"
              className="hot"
              disabled={busy || !isDirty}
              onClick={save}
            >
              {busy ? "Saving…" : "Save appearance"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
