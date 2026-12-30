import React, { useMemo, useState } from "react";
import { ratios } from "../../lib/postProject.mjs";
import {
  compose,
  filterTemplateCatalog,
  templateCatalog,
  templateTags,
} from "../../lib/postTemplates.mjs";
import Icon from "../Icon";

const RATIO_OPTIONS = ["all", "9:16", "4:5", "3:4", "1:1", "4:3"];

export default function TemplateBrowser({
  pack,
  variant,
  count,
  height,
  independent,
  photos,
  layersLength,
  prefs,
  Preview,
  onVary,
  onApplyTemplate,
  onApplyStyleAll,
  onApplyStyleSlide,
  onAddSeamAccents,
  onToggleFavorite,
}) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("all");
  const [aspect, setAspect] = useState("all");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const filtering =
    Boolean(query.trim()) || tag !== "all" || aspect !== "all" || onlyFavorites;

  const filtered = useMemo(
    () =>
      filterTemplateCatalog(templateCatalog, {
        query,
        tag,
        aspect,
        onlyFavorites,
        favorites: prefs.favorites,
      }),
    [query, tag, aspect, onlyFavorites, prefs.favorites],
  );

  // Limit preview inputs to first 6 photos for fast rendering.
  const previewPhotosKey = useMemo(
    () => photos.slice(0, 6).map((s) => (s ? s.slice(0, 32) + s.length : "")).join("|"),
    [photos],
  );
  const previewPhotos = useMemo(() => photos.slice(0, 6), [previewPhotosKey]);
  const previewHeight = aspect !== "all" ? ratios[aspect] || height : height;

  const previews = useMemo(() => {
    return filtered.map((item) => {
      const composed = compose(
        item.id,
        previewPhotos,
        previewHeight,
        1,
        independent,
        variant,
      );
      return {
        item,
        project: {
          ...composed,
          height: previewHeight,
          count: 1,
          independent,
        },
      };
    });
  }, [filtered, previewPhotos, previewHeight, independent, variant]);

  const recentItems = useMemo(() => {
    if (filtering || !prefs.recents?.length) return [];
    const byId = new Map(templateCatalog.map((t) => [t.id, t]));
    return prefs.recents.map((id) => byId.get(id)).filter(Boolean);
  }, [filtering, prefs.recents]);

  function clearFilters() {
    setQuery("");
    setTag("all");
    setAspect("all");
    setOnlyFavorites(false);
  }

  return (
    <>
      <div className="ps-tpl-search">
        <Icon name="search" size={14} className="ps-tpl-search-icon" />
        <input
          type="search"
          aria-label="Search templates"
          placeholder="Search templates…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="ps-mini-btn"
            aria-label="Clear template search"
            onClick={() => setQuery("")}
          >
            <Icon name="close" size={13} />
          </button>
        )}
      </div>

      <div className="ps-chip-scroll" role="group" aria-label="Filter templates by tag">
        <button
          type="button"
          className="ps-chip"
          aria-pressed={tag === "all"}
          onClick={() => setTag("all")}
        >
          All
        </button>
        {templateTags.map((t) => (
          <button
            type="button"
            key={t}
            className="ps-chip"
            aria-pressed={tag === t}
            onClick={() => setTag(tag === t ? "all" : t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="ps-row ps-tpl-filters">
        <select
          aria-label="Filter by aspect ratio"
          value={aspect}
          onChange={(e) => setAspect(e.target.value)}
        >
          {RATIO_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r === "all" ? "Any ratio" : r}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites((v) => !v)}
        >
          <Icon name={onlyFavorites ? "starFilled" : "star"} size={13} /> Favorites
        </button>
        <div className="ps-space" />
        <small>
          {filtered.length} {filtered.length === 1 ? "theme" : "themes"}
        </small>
      </div>

      {recentItems.length > 0 && (
        <div className="ps-tpl-recents">
          <small>Recently used</small>
          <div className="ps-chip-scroll">
            {recentItems.map((item) => (
              <button
                type="button"
                key={item.id}
                className="ps-chip"
                onClick={() => onApplyTemplate(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="ps-row">
        <b>Variation</b>
        <div className="ps-space" />
        {[0, 1, 2].map((v) => (
          <button
            type="button"
            key={v}
            aria-pressed={v === variant}
            onClick={() => onVary(v)}
          >
            {v + 1}
          </button>
        ))}
      </div>

      {!previews.length ? (
        <div className="ps-tpl-empty">
          <small>No templates match your filters.</small>
          <button type="button" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="ps-templates">
          {previews.map(({ item, project: previewProj }) => {
            const isFav = prefs.favorites.includes(item.id);
            const isActive = pack === item.id;
            return (
              <div
                className={"ps-tpl-card" + (isActive ? " is-active" : "")}
                key={item.id}
              >
                <button
                  type="button"
                  className="ps-tpl-apply"
                  aria-pressed={isActive}
                  onClick={() => onApplyTemplate(item.id)}
                >
                  <div
                    className="ps-tpl-preview"
                    style={{
                      aspectRatio: aspect !== "all" ? aspect.replace(":", "/") : "4/5",
                    }}
                  >
                    <Preview project={previewProj} width={220} />
                  </div>
                  <span className="ps-tpl-meta">
                    <strong>{item.name}</strong>
                    {isActive && <span className="ps-badge-pill">Active</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={"ps-tpl-fav" + (isFav ? " is-fav" : "")}
                  aria-label={
                    isFav ? `Remove ${item.name} from favorites` : `Favorite ${item.name}`
                  }
                  aria-pressed={isFav}
                  onClick={() => onToggleFavorite(item.id)}
                >
                  <Icon name={isFav ? "starFilled" : "star"} size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="ps-row ps-wrap">
        <button
          type="button"
          disabled={!layersLength}
          onClick={onApplyStyleAll}
        >
          Style every slide
        </button>
        <button
          type="button"
          disabled={!layersLength}
          onClick={onApplyStyleSlide}
        >
          Style this slide
        </button>
      </div>

      {count > 1 && !independent && (
        <div className="ps-row">
          <button type="button" onClick={onAddSeamAccents}>
            Seam accents
          </button>
        </div>
      )}

      <small>
        Templates rebuild the layout from your photos without resizing your project. Double-tap any photo to replace it. For Yearly dump or Wall recap generators, open the project menu → + New post….
      </small>
    </>
  );
}
