import React, { useState, useMemo } from "react";
import { formatDate } from "../lib/art";
import Cassette from "./Cassette";
import "../styles/inbox.css";

export default function Inbox({ wall, favorites, toggleFavorite, open }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("Newest");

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
        <div className="inbox-toolbar">
          <input
            type="search"
            aria-label="Search memories"
            placeholder="Search notes or names…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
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
            <button className="hot" onClick={() => open("share")}>
              Get guest link ↗
            </button>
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
                    onClick={() => open(p)}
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
