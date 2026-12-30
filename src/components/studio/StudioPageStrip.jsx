import React from "react";
import Preview from "./StudioPreview";
import { pages, uid } from "./studioHelpers";
import {
  MAX_SLIDES,
  duplicateSlide,
  moveSlide,
  pageOf,
  removeSlide,
} from "../../lib/postProject.mjs";

export default function StudioPageStrip({
  project,
  layers,
  count,
  page,
  zoom,
  pan,
  dragSlideIdx,
  pageStripRef,
  onEdit,
  onNavigate,
  onSetPan,
  onSetDragSlideIdx,
}) {
  return (
    <div className="ps-pages" ref={pageStripRef}>
      {(count > 1 || zoom > 1 || pan) && (
        <button aria-pressed={pan} onClick={() => onSetPan(!pan)}>
          {pan ? "Move layers" : "Pan"}
        </button>
      )}
      {count > 1 && (
        <>
          <button
            aria-label="Move slide left"
            disabled={page === 0}
            onClick={() => {
              onEdit(moveSlide(project, page, page - 1));
              onNavigate(page - 1);
            }}
          >
            ◀
          </button>
          <button
            aria-label="Move slide right"
            disabled={page >= count - 1}
            onClick={() => {
              onEdit(moveSlide(project, page, page + 1));
              onNavigate(page + 1);
            }}
          >
            ▶
          </button>
        </>
      )}
      <button
        aria-label="Duplicate current slide"
        disabled={count >= MAX_SLIDES}
        onClick={() => {
          onEdit(duplicateSlide(project, page, uid));
          onNavigate(page + 1);
        }}
      >
        ⧉
      </button>
      <button
        disabled={count >= MAX_SLIDES}
        onClick={() => {
          onEdit({ count: count + 1 });
          onNavigate(count);
        }}
      >
        + Slide
      </button>
      {pages(count).map((i) => (
        <button
          key={i}
          draggable={count > 1}
          className={dragSlideIdx === i ? "ps-drag-over" : undefined}
          onDragStart={() => onSetDragSlideIdx(i)}
          onDragOver={(e) => {
            if (dragSlideIdx != null) e.preventDefault();
          }}
          onDrop={() => {
            if (dragSlideIdx != null && dragSlideIdx !== i) {
              onEdit(moveSlide(project, dragSlideIdx, i));
              onNavigate(i);
            }
            onSetDragSlideIdx(null);
          }}
          onDragEnd={() => onSetDragSlideIdx(null)}
          aria-label={"Slide " + (i + 1)}
          aria-current={page === i ? "true" : undefined}
          aria-pressed={page === i}
          onClick={() => onNavigate(i)}
        >
          <Preview project={project} index={i} width={90} />
          {i + 1}
        </button>
      ))}
      {count > 1 && (
        <button
          aria-label="Remove current slide"
          onClick={() => {
            const hasLayers = layers.some(
              (l) => (l.page ?? pageOf(l.x, count)) === page,
            );
            if (
              hasLayers &&
              !window.confirm(`Remove slide ${page + 1} and its layers?`)
            )
              return;
            onEdit(removeSlide(project, page));
            onNavigate(Math.min(page, count - 2));
          }}
        >
          − Slide
        </button>
      )}
    </div>
  );
}
