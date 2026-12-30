import React from "react";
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
  const presetNames = ["Off", "Rain", "Lo-fi", "Chiptune"];
  const trackName = globalTrack?.name || "Off";
  const isPreset = presetNames.includes(trackName);
  const soundtrack = isPreset ? trackName : "Off";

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
        <button className="ps-cta" disabled={busy} onClick={() => onExport(false)}>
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
        <button disabled={busy} onClick={() => onExport(true)}>
          Share ↗
        </button>
      </div>

      <details className="ps-fold">
        <summary>
          <span>More export options</span>
        </summary>
        <div className="ps-fold-body">
          <div className="ps-row" style={{ alignItems: "center" }}>
            <small>
              Video audio:{" "}
              <strong>{isPreset ? soundtrack : "Off (local audio active)"}</strong>
            </small>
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
            <small>
              Local audio isn’t available for Studio video — using Off.
            </small>
          )}
          <div className="ps-row">
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const res = await exportPrintSheet(project, {
                    onProgress: (msg) => setProgress(msg),
                  });
                  onClose();
                  note(`${res.filename} ready to print`);
                })
              }
            >
              Print sheet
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
