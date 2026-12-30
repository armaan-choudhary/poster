import React, { useEffect, useMemo, useRef, useState } from "react";
import { YEARLY_STYLES, bucketByMonth, buildYearGridDump, buildYearlyDump } from "../lib/yearlyDump.mjs";

export default function YearlyDumpModal({
  posts = [],
  handle = "",
  inviteUrl = "",
  height = 1350,
  onCreate,
  onClose,
}) {
  const dialog = useRef(null);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [format, setFormat] = useState("carousel");
  const [style, setStyle] = useState("Scrapbook");
  const [includeCoverOutro, setIncludeCoverOutro] = useState(true);
  const [includeEmpty, setIncludeEmpty] = useState(true);
  const [useWallMemories, setUseWallMemories] = useState(posts.length > 0);

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  const buckets = useMemo(
    () => (useWallMemories ? bucketByMonth(posts, year) : []),
    [posts, year, useWallMemories],
  );
  const filledMonths = buckets.filter((b) => b.length > 0).length;
  const totalMemories = buckets.reduce((sum, b) => sum + b.length, 0);
  const monthCount = includeEmpty || !filledMonths ? 12 : filledMonths;
  const slideTotal = format === "grid" ? 1 : monthCount + (includeCoverOutro ? 2 : 0);

  const years = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

  return (
    <dialog
      ref={dialog}
      className="yd-dialog"
      aria-label="Create yearly dump timeline"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="yd-head">
        <strong>Yearly dump timeline</strong>
        <button type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      <small>
        {format === "grid"
          ? "Puts all 12 months (JAN–DEC) with labels onto one single slide. Drop a photo directly into each month frame."
          : "Creates a seamless Jan → Dec carousel with a continuous timeline bar. Fill empty slots by dragging or double-tapping photos."}
      </small>

      <div className="yd-field">
        <span>Format</span>
        <div className="yd-pills yd-pills-2" role="group" aria-label="Dump format">
          <button
            type="button"
            aria-pressed={format === "grid"}
            onClick={() => setFormat("grid")}
          >
            1 slide (12 months)
          </button>
          <button
            type="button"
            aria-pressed={format === "carousel"}
            onClick={() => setFormat("carousel")}
          >
            Timeline carousel
          </button>
        </div>
      </div>

      <label className="yd-field">
        <span>Year</span>
        <select value={year} onChange={(e) => setYear(+e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>

      <div className="yd-field">
        <span>Style</span>
        <div className="yd-pills" role="group" aria-label="Timeline style">
          {YEARLY_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={style === s}
              onClick={() => setStyle(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="yd-checks">
        {format === "carousel" && (
          <label>
            <input
              type="checkbox"
              checked={includeCoverOutro}
              onChange={(e) => setIncludeCoverOutro(e.target.checked)}
            />
            Include cover &amp; outro slides
          </label>
        )}
        {posts.length > 0 && (
          <label>
            <input
              type="checkbox"
              checked={useWallMemories}
              onChange={(e) => setUseWallMemories(e.target.checked)}
            />
            Fill from wall memories ({totalMemories} in {year})
          </label>
        )}
        {format === "carousel" && useWallMemories && filledMonths > 0 && (
          <label>
            <input
              type="checkbox"
              checked={includeEmpty}
              onChange={(e) => setIncludeEmpty(e.target.checked)}
            />
            Keep all 12 months (even empty ones)
          </label>
        )}
      </div>

      <div className="yd-summary">
        <strong>
          {format === "grid"
            ? `1 slide · all 12 months · ${year} · ${style}`
            : `${slideTotal} slides · ${year} · ${style}`}
        </strong>
        {useWallMemories && totalMemories > 0 && (
          <small>
            {filledMonths} of 12 months have saved memories
          </small>
        )}
      </div>

      <div className="yd-actions">
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="ps-cta"
          onClick={() => {
            const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
            const draft =
              format === "grid"
                ? buildYearGridDump({
                    year,
                    handle,
                    posts,
                    style,
                    useWallMemories,
                    height,
                    seed,
                  })
                : buildYearlyDump({
                    year,
                    handle,
                    posts,
                    style,
                    includeCoverOutro,
                    includeEmpty,
                    useWallMemories,
                    inviteUrl,
                    height,
                    seed,
                  });
            onCreate(draft);
          }}
        >
          {format === "grid" ? "Create 12-month slide" : `Shuffle ${slideTotal} slides`}
        </button>
      </div>
    </dialog>
  );
}
