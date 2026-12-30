import React from "react";
import Icon from "../Icon";
import Preview from "./StudioPreview";
import CropOverlay from "./CropOverlay";
import { pages } from "./studioHelpers";
import { clamp, slideBgOf } from "../../lib/postProject.mjs";
import { dismissGestureHint } from "../../lib/studioTouch.mjs";

export default function StudioStage({
  areaRef,
  trackRef,
  trashRef,
  sheetTriggerRef,
  dragRef,
  project,
  layers,
  active,
  count,
  height,
  width,
  factor,
  size,
  page,
  moving,
  isPanning,
  safeZone,
  snapGuide,
  inlineEdit,
  setInlineEdit,
  patch,
  tool,
  closed,
  threadStartLayer,
  cropState,
  cropLayer,
  doneCropMode,
  cancelCropMode,
  set,
  overTrash,
  hud,
  dropActive,
  showGestureHint,
  setShowGestureHint,
  isCoarsePointer,
  go,
  start,
  motion,
  finish,
  setSheetLayerId,
  duplicateActive,
  deleteLayer,
}) {
  return (
    <div className="ps-stage-wrap">
      <div
        className="ps-area"
        ref={areaRef}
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
          ref={trackRef}
          style={{
            cursor: isPanning ? "grab" : undefined,
            width: width * count,
            height: (width * height) / 1080,
            marginInline: Math.max(18, (size[0] - width) / 2),
          }}
          onPointerDown={start}
          onPointerMove={motion}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
          onContextMenu={(e) => {
            if (active && !active.hidden && !cropState) {
              e.preventDefault();
              sheetTriggerRef.current = e.currentTarget;
              setSheetLayerId(active.id);
            }
          }}
        >
          {pages(count).map((i) => (
            <div
              className="ps-slide"
              key={i}
              style={{ width, background: slideBgOf(project, i) }}
            >
              <Preview
                project={project}
                index={i}
                width={Math.min(1080, Math.ceil(width * 1.5))}
              />
              {safeZone && (
                <div className="ps-safe-overlay" aria-hidden="true">
                  {height === 1920 ? (
                    <>
                      <div className="ps-safe-story-top"><span>IG Story header</span></div>
                      <div className="ps-safe-story-bot"><span>Reply &amp; stickers</span></div>
                    </>
                  ) : (
                    <>
                      <div className="ps-safe-margin" />
                      {height > 1080 && (
                        <div
                          className="ps-safe-square"
                          style={{
                            height: `${(1080 / height) * 100}%`,
                          }}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}

          {snapGuide.lines?.map((ln, idx) =>
            ln.axis === "x" ? (
              <div
                key={`gx-${idx}`}
                className={`ps-guide-x is-${ln.kind || "peer"}`}
                style={{ left: ln.value * factor }}
                aria-hidden="true"
              />
            ) : (
              <div
                key={`gy-${idx}`}
                className={`ps-guide-y is-${ln.kind || "peer"}`}
                style={{ top: ln.value * factor }}
                aria-hidden="true"
              />
            ),
          )}
          {snapGuide.spacing?.map((sp, idx) =>
            sp.axis === "x" ? (
              <div
                key={`sx-${idx}`}
                className="ps-spacing-bracket is-x"
                style={{
                  left: sp.from * factor,
                  top: sp.pos * factor,
                  width: Math.max(2, (sp.to - sp.from) * factor),
                }}
                aria-hidden="true"
              >
                <span>{sp.gap}</span>
              </div>
            ) : (
              <div
                key={`sy-${idx}`}
                className="ps-spacing-bracket is-y"
                style={{
                  left: sp.pos * factor,
                  top: sp.from * factor,
                  height: Math.max(2, (sp.to - sp.from) * factor),
                }}
                aria-hidden="true"
              >
                <span>{sp.gap}</span>
              </div>
            ),
          )}

          {snapGuide.angle != null && active && (
            <div
              className="ps-guide-angle"
              style={{
                left: active.x * factor,
                top: active.y * factor,
                transform: `translate(-50%, -50%) rotate(${snapGuide.angle}deg)`,
              }}
              aria-hidden="true"
            >
              <i className="ps-guide-angle-perp" />
            </div>
          )}

          {inlineEdit && active && active.type === "text" && (
            <textarea
              autoFocus
              className="ps-inline-editor"
              aria-label="Edit text directly on slide"
              value={active.text}
              onChange={(e) => patch({ text: e.target.value }, "text")}
              onBlur={() => setInlineEdit(false)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  e.preventDefault();
                  setInlineEdit(false);
                }
              }}
              style={{
                left: active.x * factor,
                top: active.y * factor,
                width: Math.max(120, active.w * factor),
                minHeight: Math.max(44, active.h * factor),
                transform:
                  "translate(-50%,-50%) rotate(" + (active.angle || 0) + "deg)",
                fontFamily: active.font || "sans-serif",
                textAlign: active.align || "center",
                fontWeight: active.bold ? 700 : 500,
                fontStyle: active.italic ? "italic" : "normal",
                color: active.color || "#faf3df",
              }}
            />
          )}

          {threadStartLayer && tool === "Threads" && !closed && (
            <div
              className="ps-thread-start"
              style={{
                left: threadStartLayer.x * factor,
                top: threadStartLayer.y * factor,
                width: threadStartLayer.w * factor,
                height: threadStartLayer.h * factor,
                transform:
                  "translate(-50%,-50%) rotate(" +
                  (threadStartLayer.angle || 0) +
                  "deg)",
              }}
              aria-hidden="true"
            />
          )}

          {active && !active.hidden && !cropLayer && (
            <div
              className={"ps-selection" + (active.locked ? " is-locked" : "")}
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
              {!active.locked && (
                <>
                  <span className="ps-h-rotate" data-handle="rotate" title="Drag to rotate">↻</span>
                  <span className="ps-h-resize" data-handle="resize" title="Drag to resize & rotate">↘</span>
                  <span className="ps-h-edge-r" data-handle="resizeW" title="Drag to adjust width" />
                  <span className="ps-h-edge-b" data-handle="resizeH" title="Drag to adjust height" />
                </>
              )}
            </div>
          )}

          {cropLayer && (
            <CropOverlay
              layer={cropLayer}
              factor={factor}
              onChange={(changes) => {
                set({
                  ...project,
                  layers: layers.map((l) =>
                    l.id === cropLayer.id ? { ...l, ...changes } : l,
                  ),
                });
              }}
              onDone={doneCropMode}
              onCancel={cancelCropMode}
            />
          )}
        </div>
      </div>

      {hud && (
        <div className="ps-hud" aria-live="polite">
          {hud}
        </div>
      )}
      {tool === "Threads" && !closed && (
        <div className="ps-mode-banner" aria-live="polite">
          {threadStartLayer
            ? "Now tap another layer to connect"
            : "Thread mode: tap two layers to link"}
        </div>
      )}
      {project.demo && (
        <div className="ps-demo-badge">Sample template · add your photos</div>
      )}
      {dropActive && (
        <div className="ps-drop-overlay">Drop photos to add them</div>
      )}
      {moving && dragRef.current?.mode === "move" && (
        <div
          ref={trashRef}
          className={"ps-trash" + (overTrash ? " is-over" : "")}
          aria-hidden="true"
        >
          {overTrash ? "Release to delete" : "Drop here to delete"}
        </div>
      )}
      {active && !moving && !inlineEdit && !cropLayer && isCoarsePointer && showGestureHint && (
        <div className="ps-gesture-hint" role="status">
          <span>Drag to move · Pinch with two fingers to resize and rotate · Long-press for actions.</span>
          <button
            type="button"
            aria-label="Dismiss gesture hint"
            onClick={() => {
              dismissGestureHint();
              setShowGestureHint(false);
            }}
          >
            Got it
          </button>
        </div>
      )}
      {active && !moving && !inlineEdit && !cropLayer && (
        <div className="ps-mobile-pill" role="group" aria-label="Quick layer actions">
          <button
            type="button"
            onClick={duplicateActive}
            aria-label="Duplicate layer"
          >
            <Icon name="duplicate" size={16} />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            className="is-danger"
            onClick={() => deleteLayer(active)}
            aria-label="Delete layer"
          >
            <Icon name="trash" size={16} />
            <span>Delete</span>
          </button>
          <button
            ref={sheetTriggerRef}
            type="button"
            onClick={() => setSheetLayerId(active.id)}
            aria-label="More layer actions"
          >
            <Icon name="more" size={16} />
            <span>More</span>
          </button>
        </div>
      )}
    </div>
  );
}
