import React, { useState } from "react";
import { copySlideToClipboard, exportCarouselVideo, exportPrintSheet } from "../lib/postRender";
import { buildCaption } from "../lib/postStudioExtras.mjs";

export default function PostExportPopover({
  project,
  posts,
  handle,
  page,
  count,
  busy,
  exportFmt,
  setExportFmt,
  exportScale,
  setExportScale,
  exportCurrentOnly,
  setExportCurrentOnly,
  globalTrack,
  onOpenAudio,
  captionDraft,
  setCaptionDraft,
  onClose,
  onExport,
  onOpenPreview,
  onPinToWall,
  run,
  setProgress,
  note,
}) {
  const [quality, setQuality] = useState(94);
  const [transparent, setTransparent] = useState(false);
  const [customName, setCustomName] = useState("");
  const [paperSize, setPaperSize] = useState("a4");
  const [orientation, setOrientation] = useState("portrait");
  const [showHeader, setShowHeader] = useState(true);
  const [videoTransition, setVideoTransition] = useState("pan");
  const [videoHold, setVideoHold] = useState(count === 1 ? 3.5 : 1.1);
  const [videoPan, setVideoPan] = useState(0.85);
  const [videoWidth, setVideoWidth] = useState(720);

  const presetNames = ["Off", "Rain", "Lo-fi", "Chiptune"];
  const trackName = globalTrack?.name || "Off";
  const isPreset = presetNames.includes(trackName);
  const soundtrack = isPreset ? trackName : "Off";

  const exportOpts = {
    quality: quality / 100,
    transparent: exportFmt === "png" && transparent,
    filename: customName.trim(),
  };

  return (
    <div className="ps-export-pop" role="dialog" aria-label="Export options">
      <div className="ps-row">
        <strong>Export</strong>
        <div className="ps-space" />
        <button
          disabled={busy}
          onClick={() => {
            onClose();
            onOpenPreview();
          }}
        >
          IG preview
        </button>
        <button aria-label="Close export options" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="ps-row" role="group" aria-label="Format">
        {["png", "jpeg", "webp"].map((f) => (
          <button
            key={f}
            aria-pressed={exportFmt === f}
            onClick={() => setExportFmt(f)}
          >
            {f.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="ps-row" role="group" aria-label="Resolution">
        {[
          [1, "1× · 1080px"],
          [2, "2× · 2160px"],
        ].map(([s, lbl]) => (
          <button
            key={s}
            aria-pressed={exportScale === s}
            onClick={() => setExportScale(s)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {exportFmt === "png" ? (
        <div className="ps-row">
          <button
            type="button"
            aria-pressed={transparent}
            onClick={() => setTransparent((v) => !v)}
          >
            {transparent ? "Transparent bg: On" : "Transparent bg: Off"}
          </button>
        </div>
      ) : (
        <label className="ps-range">
          <span>Quality</span>
          <input
            type="range"
            aria-label="Export image quality"
            min="30"
            max="100"
            value={quality}
            onChange={(e) => setQuality(+e.target.value)}
          />
          <output>{quality}%</output>
        </label>
      )}

      <input
        type="text"
        aria-label="Export filename override"
        placeholder={`Filename (${project.name || "poster"})`}
        maxLength={48}
        value={customName}
        onChange={(e) => setCustomName(e.target.value)}
      />

      {count > 1 && (
        <div className="ps-row" role="group" aria-label="Export scope">
          <button
            aria-pressed={!exportCurrentOnly}
            onClick={() => setExportCurrentOnly(false)}
          >
            All {count} slides (ZIP)
          </button>
          <button
            aria-pressed={exportCurrentOnly}
            onClick={() => setExportCurrentOnly(true)}
          >
            Slide {page + 1} only
          </button>
        </div>
      )}

      <div className="ps-row">
        <button className="ps-cta" disabled={busy} onClick={() => onExport(false, exportOpts)}>
          ↓ Save {count > 1 && !exportCurrentOnly ? "ZIP" : exportFmt.toUpperCase()}
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await copySlideToClipboard(project, page);
              onClose();
              note(`Copied slide ${page + 1} PNG!`);
            })
          }
        >
          Copy PNG
        </button>
        <button disabled={busy} onClick={() => onExport(true, exportOpts)}>
          Share ↗
        </button>
      </div>

      <details className="ps-fold">
        <summary>
          <span>More export options</span>
        </summary>
        <div className="ps-fold-body">
          <div className="ps-row" role="group" aria-label="Video transition">
            {["pan", "fade", "zoom", "cut"].map((tr) => (
              <button
                key={tr}
                type="button"
                aria-pressed={videoTransition === tr}
                onClick={() => setVideoTransition(tr)}
              >
                {tr[0].toUpperCase() + tr.slice(1)}
              </button>
            ))}
          </div>
          <label className="ps-range">
            <span>Hold</span>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.1"
              value={videoHold}
              onChange={(e) => setVideoHold(+e.target.value)}
            />
            <output>{videoHold.toFixed(1)}s</output>
          </label>
          <label className="ps-range">
            <span>Transition</span>
            <input
              type="range"
              min="0.2"
              max="2.5"
              step="0.05"
              value={videoPan}
              onChange={(e) => setVideoPan(+e.target.value)}
            />
            <output>{videoPan.toFixed(2)}s</output>
          </label>
          <div className="ps-row" style={{ alignItems: "center" }}>
            <select
              aria-label="Video resolution width"
              value={videoWidth}
              onChange={(e) => setVideoWidth(+e.target.value)}
            >
              <option value={720}>720p</option>
              <option value={1080}>1080p</option>
            </select>
            <div className="ps-space" />
            {onOpenAudio && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAudio();
                }}
              >
                Audio ♪
              </button>
            )}
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const res = await exportCarouselVideo(project, {
                    soundtrack,
                    width: videoWidth,
                    holdSec: videoHold,
                    panSec: videoPan,
                    transition: videoTransition,
                    onProgress: (msg) => setProgress(msg),
                  });
                  onClose();
                  note(`${res.filename} ready`);
                })
              }
            >
              Video
            </button>
          </div>
          {!isPreset && globalTrack?.src && (
            <small>Local audio isn’t available for Studio video — using Off.</small>
          )}
          <div className="ps-row ps-wrap" role="group" aria-label="Print sheet settings">
            <select aria-label="Print paper size" value={paperSize} onChange={(e) => setPaperSize(e.target.value)}>
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
              <option value="square">Square</option>
            </select>
            <select aria-label="Print orientation" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
            <button type="button" aria-pressed={showHeader} onClick={() => setShowHeader((v) => !v)}>
              Header
            </button>
          </div>
          <div className="ps-row ps-wrap">
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const res = await exportPrintSheet(project, {
                    paperSize,
                    orientation,
                    showHeader,
                    onProgress: (msg) => setProgress(msg),
                  });
                  onClose();
                  note(`${res.filename} ready to print`);
                })
              }
            >
              Print PNG
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await exportPrintSheet(project, {
                    paperSize,
                    orientation,
                    showHeader,
                    asPdf: true,
                    onProgress: (msg) => setProgress(msg),
                  });
                  onClose();
                })
              }
            >
              Print / PDF
            </button>
            {onPinToWall && (
              <button
                disabled={busy}
                onClick={() => {
                  onClose();
                  onPinToWall();
                }}
              >
                Pin to wall
              </button>
            )}
          </div>
          <div className="ps-caption-box">
            <div className="ps-row">
              <small>Caption &amp; alt text</small>
              <div className="ps-space" />
              <button
                onClick={() => {
                  const gen = buildCaption(project, posts, handle);
                  setCaptionDraft(gen.caption);
                  navigator.clipboard?.writeText(gen.caption).then(
                    () => note("Caption copied!"),
                    () => note("Caption generated below."),
                  );
                }}
              >
                Copy
              </button>
              <button
                onClick={() => {
                  const gen = buildCaption(project, posts, handle);
                  navigator.clipboard?.writeText(gen.altText).then(
                    () => note("Alt text copied!"),
                    () => note(gen.altText),
                  );
                }}
              >
                Alt
              </button>
            </div>
            {captionDraft && (
              <textarea
                rows={3}
                aria-label="Generated caption"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
              />
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
