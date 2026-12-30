import React, { useState, useMemo, useEffect, useRef } from "react";
import { formatDate } from "../lib/art";
import {
  hasOpenDialog,
  isEditableTarget,
  matchesKey,
} from "../lib/shortcuts.mjs";
import Cassette from "./Cassette";
import "../styles/inbox.css";

export default function Inbox({
  wall,
  favorites,
  toggleFavorite,
  onOpenMemory,
  onOpenShare,
  onAddMemory,
  initialFilter = null,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(
    initialFilter === "public" && wall.visible ? "Public" : "All",
  );
  const [sort, setSort] = useState("Newest");
  const searchRef = useRef(null);

  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || hasOpenDialog()) return;
      if (isEditableTarget(e.target)) return;
      if (matchesKey(e, { key: "/", ignoreRepeat: true })) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (initialFilter === "public" && wall.visible) setFilter("Public");
    else if (!initialFilter && filter === "Public" && !wall.visible)
      setFilter("All");
  }, [initialFilter, wall.visible]);

  const chips = [
    "All",
    "Note",
    "Photo",
    "Voice",
    "Doodle",
    "Starred",
    ...(wall.visible ? ["Public"] : []),
  ];

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = wall.posts.filter((p) => {
      if (filter === "Starred" && !favorites.has(p.id)) return false;
      if (filter === "Public" && !p.published) return false;
      if (
        ["Note", "Photo", "Voice", "Doodle"].includes(filter) &&
        p.type !== filter
      )
        return false;
      if (!q) return true;
      return (
        (p.text || "").toLowerCase().includes(q) ||
        (p.author || "anonymous").toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q)
      );
    });
    if (sort === "Newest") list = [...list].reverse();
    return list;
  }, [wall.posts, favorites, filter, query, sort]);

  return (
    <main className="inbox">
      <div className="inbox-inner">
        <header className="owner-page-head">
          <div>
            <h1 className="inbox-heading" tabIndex={-1}>
              Memories
            </h1>
            <p>
              {wall.posts.length}{" "}
              {wall.posts.length === 1 ? "memory" : "memories"} on your wall
            </p>
          </div>
        </header>
        <div className="inbox-toolbar">
          <input
            ref={searchRef}
            type="search"
            aria-label="Search memories"
            aria-keyshortcuts="/"
            title="Search memories (/)"
            placeholder="Search notes or names… (/)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (query) {
                  setQuery("");
                } else {
                  e.currentTarget.blur();
                }
              }
            }}
          />
          <button
            type="button"
            className="inbox-sort"
            onClick={() => setSort(sort === "Newest" ? "Oldest" : "Newest")}
          >
            {sort === "Newest" ? "↓ Newest" : "↑ Oldest"}
          </button>
        </div>
        <div className="inbox-chips" role="group" aria-label="Filter memories">
          {chips.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              {name}
              {name === "Starred" && favorites.size > 0
                ? ` (${favorites.size})`
                : ""}
            </button>
          ))}
        </div>
        {!wall.posts.length ? (
          <section className="inbox-empty">
            <h2>No memories yet</h2>
            <p>Invite friends to leave notes, photos, voice clips, or doodles.</p>
            <div className="page-actions-row" style={{ justifyContent: "center" }}>
              <button type="button" className="hot" onClick={onOpenShare}>
                Get guest link ↗
              </button>
              {!wall.locked && onAddMemory && (
                <button type="button" onClick={onAddMemory}>
                  + Add a memory
                </button>
              )}
            </div>
          </section>
        ) : !items.length ? (
          <section className="inbox-empty">
            <p>No memories match your filter.</p>
            <button
              onClick={() => {
                setQuery("");
                setFilter("All");
              }}
            >
              Clear filters
            </button>
          </section>
        ) : (
          <div className="inbox-list">
            {items.map((p) => {
              const starred = favorites.has(p.id);
              const date = formatDate(p.created);
              return (
                <article
                  key={p.id}
                  className="inbox-row"
                  style={{ "--paper": p.style?.paper || "#ffe9cb" }}
                >
                  <button
                    type="button"
                    className="inbox-main"
                    onClick={() => onOpenMemory(p)}
                  >
                    <div className="inbox-thumb">
                      {["Photo", "Doodle"].includes(p.type) ? (
                        <img src={p.src} alt="" />
                      ) : (
                        <span className="inbox-badge">{p.type}</span>
                      )}
                    </div>
                    <div className="inbox-copy">
                      <div className="inbox-meta">
                        <strong>{p.author || "Anonymous"}</strong>
                        <small>
                          {p.type}
                          {date ? " · " + date : ""}
                          {wall.visible && p.published ? " · Public" : ""}
                        </small>
                      </div>
                      <p dir="auto">
                        {p.text ||
                          (p.type === "Voice"
                            ? `Voice clip (${Math.ceil(p.seconds || 0)}s)`
                            : `${p.type} memory`)}
                      </p>
                    </div>
                  </button>
                  <div className="inbox-side">
                    <button
                      type="button"
                      className="inbox-star"
                      aria-label={starred ? "Unstar memory" : "Star memory"}
                      aria-pressed={starred}
                      onClick={() => toggleFavorite(p.id)}
                    >
                      {starred ? "★" : "☆"}
                    </button>
                  </div>
                  {p.type === "Voice" && (
                    <div className="inbox-audio">
                      <Cassette
                        compact
                        src={p.src}
                        tape={p.style?.tape}
                        seconds={p.seconds}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
