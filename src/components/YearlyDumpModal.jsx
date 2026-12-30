import React, { useEffect, useMemo, useRef, useState } from "react";
import { YEARLY_STYLES, bucketByMonth, buildYearlyDump } from "../lib/yearlyDump.mjs";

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
  const slideTotal = monthCount + (includeCoverOutro ? 2 : 0);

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
        Creates a seamless Jan → Dec carousel with a continuous timeline bar. Fill empty slots by dragging or double-tapping photos.
      </small>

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
        <label>
          <input
            type="checkbox"
            checked={includeCoverOutro}
            onChange={(e) => setIncludeCoverOutro(e.target.checked)}
          />
          Include cover &amp; outro slides
        </label>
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
        {useWallMemories && filledMonths > 0 && (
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
          {slideTotal} slides · {year} · {style}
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
            const draft = buildYearlyDump({
              year,
              handle,
              posts,
              style,
              includeCoverOutro,
              includeEmpty,
              useWallMemories,
              inviteUrl,
              height,
              seed: Date.now() ^ Math.floor(Math.random() * 1e9),
            });
            onCreate(draft);
          }}
        >
          Shuffle {slideTotal} slides
        </button>
      </div>
    </dialog>
  );
}
