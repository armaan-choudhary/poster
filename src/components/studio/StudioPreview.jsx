import React, { useEffect, useRef } from "react";
import { renderSlide } from "../../lib/postRender";
import { samePreview } from "../../lib/postProject.mjs";

const Preview = React.memo(function Preview({ project, index = 0, width = 200 }) {
  const ref = useRef();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current;
      if (!canvas) return;
      renderSlide(canvas, project, index, width, signal)
        .then(() => {
          if (!signal.aborted) {
            canvas.setAttribute("aria-label", `Slide ${index + 1} preview`);
          }
        })
        .catch(() => {
          if (!signal.aborted) canvas.setAttribute("aria-label", "Preview unavailable");
        });
    });
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, [project, index, width]);
  return <canvas ref={ref} style={{ aspectRatio: 1080 / project.height }} />;
}, samePreview);

export default Preview;
