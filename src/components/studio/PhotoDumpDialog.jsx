import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readPhoto } from "./studioHelpers";
import { createPhotoDumpLayers } from "../../lib/studioPhoto.mjs";

export default function PhotoDumpDialog({
  posts = [],
  page = 0,
  count = 1,
  height = 1080,
  independent = false,
  onDump,
  onClose,
}) {
  const dialogRef = useRef(null);
  const fileRef = useRef(null);
  const [deviceImages, setDeviceImages] = useState([]); // [{ id, src, name }]
  const [selectedPostIds, setSelectedPostIds] = useState(() => new Set());
  const [mode, setMode] = useState("grid");
  const [perSlide, setPerSlide] = useState(4);
  const [frame, setFrame] = useState("Polaroid");
  const [shuffle, setShuffle] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const photoPosts = posts.filter((p) => ["Photo", "Doodle"].includes(p.type) && p.src);

  useEffect(() => {
    dialogRef.current?.showModal?.();
  }, []);

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f.name),
    );
    if (!files.length) return;
    setLoading(true);
    setError("");
    const added = [];
    let skipped = 0;
    for (const file of files.slice(0, 40)) {
      try {
        const src = await readPhoto(file);
        added.push({
          id: `dev-${Math.random().toString(36).slice(2, 9)}`,
          src,
          name: file.name,
        });
      } catch {
        skipped++;
      }
    }
    setDeviceImages((prev) => [...prev, ...added].slice(0, 60));
    if (skipped) setError(`Skipped ${skipped} unsupported file${skipped === 1 ? "" : "s"}.`);
    setLoading(false);
  }

  function togglePost(id) {
    setSelectedPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const chosenPostSrcs = photoPosts
    .filter((p) => selectedPostIds.has(p.id))
    .map((p) => p.src);
  const allSources = [...deviceImages.map((d) => d.src), ...chosenPostSrcs];
  const totalSelected = allSources.length;

  function commitDump() {
    if (!totalSelected) return;
    const res = createPhotoDumpLayers(allSources, {
      mode,
      slideIndex: page,
      count,
      height,
      independent,
      perSlide,
      frame,
      shuffle,
      seed: Date.now() ^ Math.floor(Math.random() * 0xffffffff),
    });
    onDump(res, { mode, perSlide, total: totalSelected });
    dialogRef.current?.close?.();
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="ps-draw-dialog ps-dump-dialog"
      aria-label="Group photo dump"
      onClose={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="ps-row">
        <strong>Group photo dump</strong>
        <div className="ps-space" />
        <button type="button" onClick={() => dialogRef.current?.close?.()}>
          Cancel
        </button>
        <button
          type="button"
          className="ps-cta"
          disabled={!totalSelected || loading}
          onClick={commitDump}
        >
          Dump {totalSelected || ""} photo{totalSelected === 1 ? "" : "s"}
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div
        className="ps-dump-drop"
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          addFiles(e.dataTransfer.files);
        }}
      >
        <button
          type="button"
          className="ps-cta"
          disabled={loading}
          onClick={() => fileRef.current?.click()}
        >
          {loading ? "Loading photos…" : "+ Select multiple photos"}
        </button>
        <small>Or drag &amp; drop up to 40 photos here</small>
      </div>

      {error && <small style={{ color: "#ff95a1" }}>{error}</small>}

      {deviceImages.length > 0 && (
        <>
          <div className="ps-row">
            <small>Selected from device ({deviceImages.length})</small>
            <div className="ps-space" />
            <button type="button" onClick={() => setDeviceImages([])}>
              Clear device
            </button>
          </div>
          <div className="ps-dump-grid">
            {deviceImages.map((img) => (
              <div className="ps-dump-thumb" key={img.id}>
                <img src={img.src} alt={img.name} />
                <button
                  type="button"
                  aria-label={`Remove ${img.name}`}
                  onClick={() => setDeviceImages((prev) => prev.filter((x) => x.id !== img.id))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {photoPosts.length > 0 && (
        <>
          <div className="ps-row">
            <small>Wall photos ({selectedPostIds.size}/{photoPosts.length} selected)</small>
            <div className="ps-space" />
            <button
              type="button"
              onClick={() => setSelectedPostIds(new Set(photoPosts.map((p) => p.id)))}
            >
              Select all
            </button>
            <button
              type="button"
              disabled={!selectedPostIds.size}
              onClick={() => setSelectedPostIds(new Set())}
            >
              Clear
            </button>
          </div>
          <div className="ps-dump-grid">
            {photoPosts.map((p) => {
              const checked = selectedPostIds.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={"ps-dump-thumb ps-dump-pick" + (checked ? " is-selected" : "")}
                  aria-pressed={checked}
                  aria-label={`${checked ? "Deselect" : "Select"} photo from ${p.author || "wall"}`}
                  onClick={() => togglePost(p.id)}
                >
                  <img src={p.src} alt="" />
                  <span className="ps-dump-check" aria-hidden="true">
                    {checked ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="ps-row ps-wrap" role="group" aria-label="Dump layout">
        <button type="button" aria-pressed={mode === "grid"} onClick={() => setMode("grid")}>
          Fixed grid
        </button>
        <button type="button" aria-pressed={mode === "scatter"} onClick={() => setMode("scatter")}>
          Scatter pile
        </button>
        {mode === "grid" && (
          <select
            aria-label="Photos per slide in dump"
            value={perSlide}
            onChange={(e) => setPerSlide(+e.target.value)}
          >
            {[1, 2, 3, 4, 5, 6, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}/slide
              </option>
            ))}
          </select>
        )}
        <button type="button" aria-pressed={shuffle} onClick={() => setShuffle((v) => !v)}>
          Shuffle
        </button>
      </div>

      <div className="ps-row ps-wrap" role="group" aria-label="Dump frame style">
        {["None", "White", "Polaroid", "Film"].map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={frame === f}
            onClick={() => setFrame(f)}
          >
            {f}
          </button>
        ))}
      </div>
    </dialog>,
    document.body,
  );
}
