import React, { useEffect, useRef, useState } from "react";
import { renderSlide } from "../lib/postRender";

function SlideCanvas({ project, index, width = 320, cropSquare = false }) {
  const ref = useRef();
  useEffect(() => {
    const controller = new AbortController();
    const el = ref.current;
    if (!el) return;
    renderSlide(el, project, index, width, controller.signal).catch(() => {});
    return () => controller.abort();
  }, [project, index, width]);
  return (
    <canvas
      ref={ref}
      className={cropSquare ? "igp-grid-canvas" : "igp-slide-canvas"}
      style={
        cropSquare
          ? { aspectRatio: "1 / 1", objectFit: "cover" }
          : { aspectRatio: 1080 / project.height }
      }
      aria-label={`Slide ${index + 1} preview`}
    />
  );
}

export default function IgPreviewModal({ project, handle, caption, onClose }) {
  const dialog = useRef(null);
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="igp-dialog"
      aria-label="Instagram swipe preview"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "ArrowLeft") setSlide((s) => Math.max(0, s - 1));
        if (e.key === "ArrowRight") setSlide((s) => Math.min(project.count - 1, s + 1));
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="igp-header">
        <strong>Instagram Preview</strong>
        <button type="button" onClick={onClose} aria-label="Close preview">
          Done
        </button>
      </div>

      <div className="igp-layout">
        <div className="igp-phone" aria-label="Feed post preview">
          <div className="igp-post-head">
            <span className="igp-avatar" aria-hidden="true">
              {(handle || "P")[0].toUpperCase()}
            </span>
            <strong>@{handle || "poster"}</strong>
            <span className="igp-counter">
              {project.count > 1 ? `${slide + 1}/${project.count}` : ""}
            </span>
          </div>

          <div className="igp-viewport">
            <SlideCanvas project={project} index={slide} width={540} />
            {project.count > 1 && (
              <>
                <button
                  type="button"
                  className="igp-nav is-left"
                  disabled={slide === 0}
                  aria-label="Previous slide"
                  onClick={() => setSlide((s) => Math.max(0, s - 1))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="igp-nav is-right"
                  disabled={slide >= project.count - 1}
                  aria-label="Next slide"
                  onClick={() => setSlide((s) => Math.min(project.count - 1, s + 1))}
                >
                  ›
                </button>
              </>
            )}
          </div>

          <div className="igp-actions">
            <span aria-hidden="true">♡  💬  ↗</span>
            {project.count > 1 && (
              <div className="igp-dots" aria-label="Slides">
                {Array.from({ length: project.count }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Go to slide ${i + 1}`}
                    aria-current={i === slide ? "true" : undefined}
                    onClick={() => setSlide(i)}
                  />
                ))}
              </div>
            )}
            <span aria-hidden="true">⌑</span>
          </div>

          <div className="igp-caption">
            <strong>@{handle || "poster"}</strong>{" "}
            <span>{caption || project.name || "Untitled post"}</span>
          </div>
        </div>

        <aside className="igp-side">
          <div className="igp-card">
            <b>1:1 Profile Grid Crop</b>
            <small>How slide 1 appears on your profile grid.</small>
            <div className="igp-grid-mock">
              <div className="igp-grid-cell is-active">
                <SlideCanvas project={project} index={0} width={280} cropSquare />
              </div>
              <div className="igp-grid-cell" />
              <div className="igp-grid-cell" />
            </div>
          </div>
        </aside>
      </div>
    </dialog>
  );
}
