import { inviteLink, wallAccess } from "./lib/links.mjs";
import { sameFeed, watchFeed } from "./lib/live.mjs";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { downloadBoard } from "./lib/downloadBoard";
import { paint, download, formatDate } from "./lib/art";
import { soundtrack, renderScore } from "./lib/soundscape.mjs";
const handle = location.pathname.split("/")[2],
  publicLink = location.origin + "/w/" + handle;
const key = "owner:" + handle;
let { token, fragment } = wallAccess(location, handle, localStorage);
if (fragment) history.replaceState(null, "", location.pathname);
const pendingKey = "pending:" + handle + ":";
async function api(action, fields = {}) {
  const persist = token && ["theme", "layout"].includes(action);
  try {
    const result = await request(action, fields);
    if (persist) localStorage.removeItem(pendingKey + action);
    return result;
  } catch (error) {
    if (
      persist &&
      (error.status === 400 || error.status >= 500 || !error.status)
    ) {
      try {
        localStorage.setItem(pendingKey + action, JSON.stringify(fields));
      } catch {}
    }
    throw error;
  }
}
async function request(action, fields = {}, signal) {
  const r = await fetch("/api/wall", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ handle, action, token, ...fields }),
  });
  if (!r.ok)
    throw Object.assign(
      Error(
        {
          400:
            action === "layout" || action === "theme"
              ? "Restart npm run dev and retry."
              : "Check the handle or memory format.",
          403:
            action === "recover"
              ? "Check the handle and recovery code."
              : "Owner access expired. Reopen your latest owner link.",
          413: "Upload too large.",
          422: "Wall full (100 memories).",
          404: "Wall not found.",
          409: "That handle is already taken.",
          423: "This wall is closed.",
          429: "Too many requests. Try again later.",
          503: "Connect Supabase to start.",
        }[r.status] || "Could not save. Try again.",
      ),
      { status: r.status },
    );
  const data = await r.json();
  if ((action === "layout" || action === "theme") && data.ok !== true)
    throw Error("Restart npm run dev and retry.");
  return data;
}
const defaultPapers = {
  Note: "#ffe594",
  Voice: "#cfc0fa",
  Photo: "#fffdf3",
  Doodle: "#c1e5d3",
};
function readerStyle(p) {
  const s = p.style || {};
  const family = s.font || "Pixelify Sans";
  return {
    backgroundColor: s.paper || defaultPapers[p.type] || "#ffe594",
    color: s.ink || "#382938",
    fontFamily:
      family === "monospace" || family === "cursive"
        ? family
        : `"${family}", monospace`,
    "--tape": s.tape || "#e7bc7b",
  };
}
function Card({ p, compact = false, onError, ...attrs }) {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current;
    let alive = true;
    document.fonts.ready
      .then(() => paint(c, p, compact))
      .then(() => {
        if (alive && c) c.dataset.ready = "yes";
      })
      .catch(() => {
        if (alive && onError) onError();
      });
    return () => {
      alive = false;
    };
  }, [p, compact]);
  const label = [p.type, "by " + (p.author || "anonymous"), p.text]
    .filter(Boolean)
    .join(" — ");
  return <canvas ref={ref} aria-label={label} {...attrs} />;
}
function Home() {
  const [name, set] = useState("");
  const [recovery, recover] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const inputRef = useRef(null);
  const walls = Object.keys(localStorage)
    .filter((k) => /^owner:[a-z0-9_.]{1,30}$/.test(k))
    .map((k) => k.slice(6));
  const jumpToCreate = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => inputRef.current?.focus(), 250);
  };

  return (
    <>
      <main className="hero">
        <section className="intro">
          <h1>A wall for your people.</h1>
          <p>
            Keep the notes, photos, voices and doodles your friends leave behind.
          </p>
          <form
            className="handle"
            onSubmit={async (e) => {
              e.preventDefault();
              const h = name.trim().replace(/^@/, "").toLowerCase();
              if (busy) return;
              wait(true);
              warn("");
              try {
                const data = await api(recovery ? "recover" : "create", {
                  handle: h,
                  ...(recovery ? { code: e.target.elements.code.value } : {}),
                });
                localStorage.setItem("new:" + h, "1");
                location.assign("/w/" + h + "#" + data.token);
              } catch (err) {
                warn(err.message);
                wait(false);
              }
            }}
          >
            <input
              ref={inputRef}
              required
              placeholder="@instagram_handle"
              aria-label="Instagram handle"
              value={name}
              onChange={(e) => set(e.target.value)}
            />
            {recovery && (
              <input
                required
                name="code"
                type="password"
                autoComplete="off"
                aria-label="One-time recovery code"
                placeholder="One-time recovery code"
              />
            )}
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="hot">
              {busy
                ? "Please wait…"
                : recovery
                  ? "Recover wall"
                  : "Create wall ↗"}
            </button>
          </form>
          <small>
            {recovery
              ? "Recovery replaces the previous owner link."
              : "No login. Instagram verification is optional."}
          </small>
          <div className="home-tools">
            <button
              onClick={() => {
                recover(!recovery);
                warn("");
              }}
            >
              {recovery ? "Back to create" : "Recover a wall"}
            </button>
            {walls.map((h) => (
              <a className="menu-link" key={h} href={"/w/" + h}>
                @{h} ↗
              </a>
            ))}
          </div>
          <a className="hero-scroll" href="#how-it-works">
            See how it works ↓
          </a>
        </section>
        <HeroWall />
      </main>
      <LandingSections onStart={jumpToCreate} demoWall={walls[0]} />
    </>
  );
}
import { tick } from "./lib/sounds";
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) tick();
});
import Board from "./components/Board";
import Inbox from "./components/Inbox";
import Guest from "./components/Guest";
import Studio from "./components/Studio";
import Replay from "./components/Replay";
import { tiles } from "./lib/wallpaper";
import HeroWall from "./components/HeroWall";
import LandingSections from "./components/LandingSections";
import {
  Modal,
  Toast,
  ConfirmDialog,
  Copy,
  LinkBox,
  Style,
  Recovery,
  Verify,
} from "./components/Menus";
import { SoundMenu } from "./components/SoundMenu";
import Cassette from "./components/Cassette";
import { Sticker } from "./components/Sticker";
import { lettering } from "./lib/colors.mjs";
const titles = {
  settings: "Settings",
  key: "Owner link",
  share: "Invite friends",
  style: "Style",
  add: "Add a memory",
  sound: "Audio",
  privacy: "Privacy",
  access: "Owner access",
  backup: "Recovery code",
  verify: "Instagram",
};

const viewing = new URLSearchParams(location.search).has("view");
document.documentElement.style.setProperty(
  "--roofs",
  "url(" + tiles.Rooftops + ")",
);
function PublicGallery({ wall, handle, publicLink, tiles, Card, onMediaError }) {
  const [filter, setFilter] = useState("All");
  const [reading, setReading] = useState(null);
  const posts = wall.posts || [];
  const filtered = useMemo(
    () => (filter === "All" ? posts : posts.filter((p) => p.type === filter)),
    [posts, filter],
  );
  const theme = wall.theme || {};
  const bg = theme.image || tiles[theme.name] || tiles.Rooftops;
  const gAccent = theme.accent || "#f17b45";
  const readingIdx = reading
    ? filtered.findIndex((p) => p.id === reading.id)
    : -1;
  useEffect(() => {
    if (!reading) return;
    function onKey(e) {
      if (e.key === "ArrowRight" && readingIdx < filtered.length - 1)
        setReading(filtered[readingIdx + 1]);
      else if (e.key === "ArrowLeft" && readingIdx > 0)
        setReading(filtered[readingIdx - 1]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reading, readingIdx, filtered]);
  return (
    <main
      className="gallery"
      style={{
        "--wallpaper": "url(" + bg + ")",
        "--dim": (theme.dim ?? 20) / 100,
        "--g-accent": gAccent,
        "--g-accent-ink": lettering(gAccent),
      }}
    >
      <div className="gallery-head">
        <a className="brand gallery-brand" href="/">
          <img className="brand-icon" src="/mark.png" alt="" />
          <h2>
            @{handle}
            {wall.verified ? " · ✓" : ""}
          </h2>
        </a>
        <div className="gallery-actions">
          <Copy value={publicLink + "?view=1"}>Copy link</Copy>
          {wall.posts && (
            <a className="hot create gallery-cta" href={inviteLink(publicLink)}>
              Leave a memory ↗
            </a>
          )}
        </div>
      </div>
      {wall.posts ? (
        <>
          {(theme.title || theme.welcome) && (
            <div className="gallery-meta">
              {theme.title && <h3>{theme.title}</h3>}
              {theme.welcome && <p>{theme.welcome}</p>}
            </div>
          )}
          {posts.length > 0 && (
            <div className="gallery-filters" role="group" aria-label="Filter gallery">
              {["All", "Note", "Photo", "Voice", "Doodle"].map((t) => (
                <button
                  key={t}
                  aria-pressed={filter === t}
                  onClick={() => setFilter(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="gallery-grid">
            {filtered.map((p) => (
              <article key={p.id} className="gallery-card">
                <button
                  type="button"
                  className="gallery-open"
                  onClick={() => setReading(p)}
                >
                  <Card p={p} onError={onMediaError} />
                </button>
                {p.type === "Voice" && <audio controls src={p.src} />}
              </article>
            ))}
          </div>
          {!filtered.length && (
            <p className="gallery-empty">
              {posts.length
                ? "No memories in this category."
                : "No public memories yet."}
            </p>
          )}
        </>
      ) : (
        <p className="gallery-empty">This wall is private.</p>
      )}
      {reading && readingIdx >= 0 && (
        <Modal
          key={reading.id}
          title={reading.type}
          close={() => setReading(null)}
        >
          {filtered.length > 1 && (
            <div className="reader-nav">
              <button
                disabled={readingIdx <= 0}
                onClick={() => setReading(filtered[readingIdx - 1])}
              >
                ← Prev
              </button>
              <span>
                {readingIdx + 1} / {filtered.length}
              </span>
              <button
                disabled={readingIdx >= filtered.length - 1}
                onClick={() => setReading(filtered[readingIdx + 1])}
              >
                Next →
              </button>
            </div>
          )}
          <article
            className={"reader reader-" + reading.type.toLowerCase()}
            style={readerStyle(reading)}
          >
            {reading.style?.sticker && (
              <Sticker symbol={reading.style.sticker} className="reader-sticker" />
            )}
            <div className="reader-meta">
              <strong>{reading.author || "Anonymous"}</strong>
              {reading.created && <time>{formatDate(reading.created)}</time>}
            </div>
            {["Photo", "Doodle"].includes(reading.type) && (
              <img src={reading.src} alt={reading.type} />
            )}
            {reading.text && <p dir="auto">{reading.text}</p>}
          </article>
          {reading.type === "Voice" && (
            <Cassette
              src={reading.src}
              tape={reading.style?.tape}
              seconds={reading.seconds}
            />
          )}
        </Modal>
      )}
    </main>
  );
}

function FullscreenButton() {
  const [supported, setSupported] = useState(
    () =>
      typeof document !== "undefined" &&
      Boolean(
        document.fullscreenEnabled ||
          document.webkitFullscreenEnabled ||
          document.documentElement.requestFullscreen,
      ),
  );
  const [active, setActive] = useState(
    () =>
      typeof document !== "undefined" &&
      Boolean(document.fullscreenElement || document.webkitFullscreenElement),
  );
  useEffect(() => {
    const sync = () =>
      setActive(
        Boolean(document.fullscreenElement || document.webkitFullscreenElement),
      );
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  if (!supported) return null;
  const toggle = async () => {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else {
        const el = document.documentElement;
        if (el.requestFullscreen)
          await el.requestFullscreen({ navigationUI: "hide" });
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else setSupported(false);
      }
    } catch {
      setSupported(false);
    }
  };
  return (
    <button
      aria-label={active ? "Exit fullscreen" : "Enter fullscreen"}
      aria-pressed={active}
      title={active ? "Exit fullscreen" : "Fullscreen"}
      onClick={toggle}
    >
      {active ? "⤡" : "⛶"}
    </button>
  );
}
function App() {
  const cardRef = useRef(null);
  const [pending, showPending] = useState(false);
  const [wall, set] = useState(null),
    [viewMode, setViewMode] = useState("wall"),
    [modal, open] = useState(null),
    [sent, finish] = useState(false),
    [error, fail] = useState(""),
    [toast, setToast] = useState(null),
    [confirmPrompt, setConfirmPrompt] = useState(null);
  const [sfx, sound] = useState(localStorage.getItem("poster:sfx") === "on");
  const [track, setTrack] = useState({ name: "Off", src: "" });
  const loadedAt = useRef(0),
    mediaWarned = useRef(false),
    toastTimer = useRef(null),
    trackRestored = useRef(false);

  function notify(message, isError = false, memoryId) {
    clearTimeout(toastTimer.current);
    setToast({ message, error: isError, memoryId });
    toastTimer.current = setTimeout(() => setToast(null), isError || memoryId ? 5000 : 3200);
  }
  const safeRun = (fn) => async (e) => {
    try {
      await fn(e);
    } catch (err) {
      notify(err.message || "Something went wrong.", true);
    }
  };
  const onMediaError = () => {
    if (mediaWarned.current) return;
    mediaWarned.current = true;
    notify("Some media expired or failed to load. Tap ↻ to refresh.", true);
  };
  useEffect(
    () => () => {
      if (track.src) URL.revokeObjectURL(track.src);
    },
    [track.src],
  );
  // Only send a numeric seed to the worker. Changing tracks cancels old work.
  useEffect(() => {
    if (track.seed == null) return;
    let worker;
    const finishTrack = blob => {
      const src = URL.createObjectURL(blob);
      setTrack({ name: track.name, src });
    };
    const fallback = () => finishTrack(renderScore(track.name, track.seed));
    try {
      worker = new Worker("/score-worker.js");
      worker.onmessage = event => finishTrack(event.data);
      worker.onerror = fallback;
      worker.postMessage(track);
    } catch {
      fallback();
    }
    return () => {
      if (!worker) return;
      worker.onmessage = worker.onerror = null;
      worker.terminate();
    };
  }, [track]);
  const close = () => open(null);
  async function reload(silent = false) {
    try {
      const w = await api("read", { view: viewing });
      mediaWarned.current = false;
      loadedAt.current = Date.now();
      if (w.mine) {
        localStorage.setItem(key, token);
        let unsaved = false;
        for (const action of ["theme", "layout"]) {
          const draft = localStorage.getItem(pendingKey + action);
          if (!draft) continue;
          const fields = JSON.parse(draft);
          try {
            await api(action, fields);
          } catch {
            unsaved = true;
          }
          w[action] = fields[action];
        }
        showPending(unsaved);
        if (!trackRestored.current && w.posts?.length) {
          trackRestored.current = true;
          const savedTrack = localStorage.getItem("poster:track");
          if (savedTrack && ["Rain", "Lo-fi", "Chiptune"].includes(savedTrack))
            setTrack(soundtrack(savedTrack, w.posts));
        }
        if (localStorage.getItem("new:" + handle)) {
          localStorage.removeItem("new:" + handle);
          open("key");
        }
      } else if (token) {
        fail("Owner key expired. Open your latest owner link.");
        return;
      }
      set(w);
      fail("");
      return w;
    } catch (e) {
      if (silent) notify(e.message, true);
      else fail(e.message);
    }
  }
  useEffect(() => {
    if (handle) reload();
  }, []);
  // Keep the same splash across bundle startup and the initial wall request.
  const ready = !handle || Boolean(wall || error);
  useEffect(() => {
    const boot = document.getElementById("boot");
    if (!ready || !boot) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      boot.remove();
      return;
    }
    const timer = setTimeout(() => {
      boot.inert = true;
      boot.dataset.ready = "";
      setTimeout(() => boot.remove(), 220);
    }, Math.max(0, 450 - performance.now()));
    return () => clearTimeout(timer);
  }, [ready]);
  const live = wall && !error && (wall.mine || viewing) && !modal;
  useEffect(() => {
    if (!live) return;
    return watchFeed(async (signal) => {
      const renew = Date.now() - loadedAt.current > 45 * 60 * 1000;
      if (!renew) {
        const summary = await request("read", { view: viewing, probe: true }, signal);
        if (signal.aborted || sameFeed(wall, summary)) return;
      }
      const next = await request("read", { view: viewing }, signal);
      if (signal.aborted) return;
      if (wall.mine && !next.mine) {
        fail("Owner key expired. Open your latest owner link.");
        return;
      }
      const existing = new Map(wall.posts?.map((p) => [p.id, p]));
      const added = next.posts?.filter((p) => !existing.has(p.id));
      // Keep existing cards and audio players mounted between URL renewals.
      if (!renew && next.posts)
        next.posts = next.posts.map((p) => {
          const old = existing.get(p.id);
          return old && old.published === p.published ? old : p;
        });
      if (renew) loadedAt.current = Date.now();
      set((current) => {
        if (current.posts !== wall.posts) return current;
        // Never replace local layout edits, favorites or wallpaper during a poll.
        return current.mine
          ? { ...current, posts: next.posts, locked: next.locked, visible: next.visible }
          : next;
      });
      if (added?.length && wall.mine)
        notify(
          added.length === 1 ? "New memory" : `${added.length} new memories`,
          false,
          added.at(-1).id,
        );
    });
  }, [live, wall?.posts, wall?.locked, wall?.visible]);
  const commit = safeRun(async (action, fields, msg) => {
    await api(action, fields);
    await reload(true);
    if (msg) notify(msg);
    close();
  });
  const favorites = useMemo(
    () => new Set(wall?.layout?.favorites || []),
    [wall?.layout?.favorites],
  );
  const toggleFavorite = safeRun(async (id) => {
    const next = new Set(favorites);
    const added = !next.has(id);
    if (added) next.add(id);
    else next.delete(id);
    const layout = {
      ...(wall.layout || {}),
      favorites: [...next],
    };
    set((old) => ({ ...old, layout }));
    await api("layout", { layout });
    notify(added ? "Starred memory ★" : "Removed star");
  });
  const activePosts = wall?.posts || [];
  const modalIndex =
    modal && typeof modal === "object" && modal.id
      ? activePosts.findIndex((p) => p.id === modal.id)
      : -1;
  useEffect(() => {
    if (modalIndex < 0) return;
    function onKey(e) {
      if (e.target.closest?.("input,textarea,select")) return;
      if (e.key === "ArrowRight" && modalIndex < activePosts.length - 1)
        open(activePosts[modalIndex + 1]);
      else if (e.key === "ArrowLeft" && modalIndex > 0)
        open(activePosts[modalIndex - 1]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalIndex, activePosts]);
  const guestMeta =
    wall?.meta ||
    (wall?.theme
      ? {
          title: wall.theme.title,
          prompt: wall.theme.prompt,
          welcome: wall.theme.welcome,
          thanks: wall.theme.thanks,
          accent: wall.theme.accent,
          types: wall.theme.types,
          requireName: wall.theme.requireName,
          ...(wall.theme.guestBg
            ? {
                wallpaper: {
                  name: wall.theme.name,
                  dim: wall.theme.dim,
                  ...(wall.theme.name === "Custom" && wall.theme.image
                    ? { image: wall.theme.image }
                    : {}),
                },
              }
            : {}),
        }
      : undefined);
  const guest = (
    <Guest
      handle={handle}
      verified={wall?.verified}
      meta={guestMeta}
      api={api}
      done={() => {
        if (wall?.mine) {
          notify("Memory added!");
          close();
          reload(true);
        } else finish(true);
      }}
    />
  );
  const brand = (
    <a className="brand" href="/">
      <img className="brand-icon" src="/mark.png" alt="" />
      <span>Poster</span>
    </a>
  );
  if (location.pathname === "/create") return <Studio startPost close={() => location.assign("/")} />;
  if (!handle)
    return (
      <>
        <header>{brand}<a className="menu-link" href="/create">Create post ↗</a></header>
        <Home />
      </>
    );
  if (error)
    return (
      <section className="panel">
        {error}
        <p>
          <a href="/">Home</a>
        </p>
      </section>
    );
  if (!wall) return null;
  if (viewing)
    return (
      <PublicGallery
        wall={wall}
        handle={handle}
        publicLink={publicLink}
        tiles={tiles}
        Card={Card}
        onMediaError={onMediaError}
      />
    );
  if (!wall.mine) {
    const gBg = guestMeta?.wallpaper
      ? guestMeta.wallpaper.image || tiles[guestMeta.wallpaper.name] || tiles.Rooftops
      : null;
    const gAccent = guestMeta?.accent || "#f17b45";
    const shellStyle = {
      "--g-accent": gAccent,
      "--g-accent-ink": lettering(gAccent),
      ...(gBg
        ? {
            "--wallpaper": "url(" + gBg + ")",
            "--dim": (guestMeta.wallpaper.dim ?? 20) / 100,
          }
        : {}),
    };
    return (
      <main
        className={"guest-shell" + (gBg ? " has-wallpaper" : "")}
        style={shellStyle}
      >
        {sent ? (
          <section className="panel">
            {guestMeta?.title && (
              <p className="invite-wall-title" style={{ margin: "0 auto 10px" }}>
                {guestMeta.title}
              </p>
            )}
            <h2>Memory sent.</h2>
            {guestMeta?.thanks && (
              <p className="guest-thanks">{guestMeta.thanks}</p>
            )}
            <a className="hot create" href="/">
              Create your own wall ↗
            </a>
            <button className="another" onClick={() => finish(false)}>
              Send another
            </button>
          </section>
        ) : wall.locked ? (
          <section className="panel">This wall is closed.</section>
        ) : (
          guest
        )}
      </main>
    );
  }
  const { posts, theme = {} } = wall;
  const bg = theme.image || tiles[theme.name] || tiles.Rooftops;
  const save = safeRun(async (story) => {
    const cards = story
      ? [document.querySelector(".preview")]
      : await Promise.all(
          posts.map(async (p) => {
            const c = document.createElement("canvas");
            await paint(c, p);
            return c;
          }),
        );
    if (story && !cards[0].dataset.ready) throw Error("Still loading");
    await download(cards, handle, story);
    notify(story ? "Story PNG saved." : "Wall poster PNG saved.");
  });
  return (
    <div
      className="owner"
      style={{
        "--wallpaper": "url(" + bg + ")",
        "--dim": (theme.dim ?? 20) / 100,
      }}
    >
      <header>
        {brand}
        <nav>
          <FullscreenButton />
          <button aria-label="Refresh wall" onClick={() => reload(true)}>
            ↻
          </button>
          {!wall.locked && (
            <button aria-label="Add a memory" onClick={() => open("add")}>
              +<span className="add-label"> Add</span>
            </button>
          )}
          <button className="hot" onClick={() => open("share")}>
            Invite
          </button>
          <button aria-label="Settings" onClick={() => open("settings")}>
            ⚙
          </button>
        </nav>
      </header>
      {pending && (
        <button className="retry" onClick={() => reload(true)}>
          Local changes pending · Retry sync
        </button>
      )}
      {viewMode === "inbox" ? (
        <Inbox
          wall={wall}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          open={open}
        />
      ) : (
        <Board
          cardRef={cardRef}
          {...{ wall, open, api, favorites, Card, onMediaError }}
          onLayout={(layout) => set((old) => ({ ...old, layout }))}
          onNotify={(msg) => notify(msg, true)}
        />
      )}
      <footer className="dock">
        {[
          ["Wall", "wall", "▦"],
          ["Inbox", "inbox", "☰"],
          ["Studio", "studio", "✎"],
          ["Replay", "replay", "▶"],
          ["Style", "style", "◩"],
        ].map(([label, target, icon]) => {
          const isCurrent =
            target === "wall"
              ? !modal && viewMode === "wall"
              : target === "inbox"
                ? !modal && viewMode === "inbox"
                : modal === target;
          return (
            <button
              key={label}
              aria-current={isCurrent ? "true" : undefined}
              disabled={target === "replay" && !posts.length}
              onClick={() => {
                if (target === "wall" || target === "inbox") {
                  close();
                  setViewMode(target);
                } else open(target);
              }}
            >
              <span>{icon}</span>
              {label}
            </button>
          );
        })}
      </footer>
      {modal === "replay" ? (
        <Replay
          {...{ posts, handle, close, track, setTrack, favorites, Card, onMediaError }}
          musicSrc={track.src}
          recap={() => open("recap")}
        />
      ) : ["studio", "invitation", "recap"].includes(modal) || modal?.reply ? (
        <Studio
          {...{ posts, handle, close }}
          initialPost={modal.reply}
          invite={modal === "invitation"}
          recap={modal === "recap"}
          onPinToWall={async ({ src, text }) => {
            await api("post", {
              post: {
                type: "Photo",
                text: (text || "").slice(0, 140),
                author: "@" + handle,
                src,
                style: {
                  font: "Pixelify Sans",
                  ink: "#252033",
                  paper: "#fffdf3",
                  tape: "#e7bc7b",
                },
              },
            });
            await reload();
          }}
        />
      ) : (
        modal && (
          <Modal
            key={typeof modal === "string" ? modal : modal.id}
            title={titles[modal] || modal.type || "Memory"}
            close={close}
            back={
              ["verify", "access", "sound", "privacy"].includes(modal)
                ? () => open("settings")
                : modal === "backup"
                  ? () => {
                      reload();
                      open("access");
                    }
                  : null
            }
          >
            {modal === "key" || modal === "share" ? (
              <LinkBox
                secret={modal === "key"}
                wallTitle={modal === "share" ? theme.title : undefined}
                wallAccent={modal === "share" ? theme.accent : undefined}
                {...{ open, publicLink, token }}
              />
            ) : modal === "style" ? (
              <Style
                wall={wall}
                tiles={tiles}
                commit={async (action, fields) => {
                  await api(action, fields);
                  await reload();
                  close();
                }}
              />
            ) : modal === "settings" ? (
              <>
                <p>
                  @{handle} · {posts.length}{" "}
                  {posts.length === 1 ? "memory" : "memories"}
                </p>
                <section className="menu-group">
                  <h3>Wall</h3>
                  <button
                    className="menu-option"
                    onClick={() => open("privacy")}
                  >
                    Privacy & submissions{" "}
                    <span>{wall.visible ? "Public" : "Private"} ›</span>
                  </button>
                  <button className="menu-option" onClick={() => open("style")}>
                    Wallpaper <span>{theme.name || "Rooftops"} ›</span>
                  </button>
                  <button className="menu-option" onClick={() => open("sound")}>
                    Audio{" "}
                    <span>{track.name === "Off" ? "Settings" : "On"} ›</span>
                  </button>
                  {!!wall.layout?.stickers?.length && (
                    <button
                      onClick={safeRun(async () => {
                        await downloadBoard(wall, bg, handle, cardRef.current);
                        notify("Wall poster PNG saved.");
                      })}
                    >
                      Download wall poster with stickers
                    </button>
                  )}
                  <button disabled={!posts.length} onClick={() => save(false)}>
                    {wall.layout?.stickers?.length
                      ? "Download memories grid"
                      : "Download wall poster"}
                  </button>
                </section>
                <section className="menu-group">
                  <h3>Access</h3>
                  <button
                    className="menu-option"
                    onClick={() => open("access")}
                  >
                    Owner access <span>Manage ›</span>
                  </button>
                  <button
                    className="menu-option"
                    onClick={() => open("verify")}
                  >
                    Instagram{" "}
                    <span>{wall.verified ? "Verified" : "Unverified"} ›</span>
                  </button>
                </section>
              </>
            ) : modal === "sound" ? (
              <SoundMenu {...{ track, setTrack, sfx, sound, posts }} />
            ) : modal === "verify" ? (
              <Verify {...{ wall, handle, api, reload, close }} />
            ) : modal === "backup" ? (
              <Recovery {...{ wall, api }} />
            ) : modal === "privacy" ? (
              <>
                <section className="menu-group">
                  <h3>Submissions</h3>
                  <p>
                    {wall.locked
                      ? "Your guest form is closed."
                      : "Anyone with your guest link can send a memory."}
                  </p>
                  <button onClick={() => commit("lock")}>
                    {wall.locked ? "Reopen guest form" : "Close guest form"}
                  </button>
                </section>
                <section className="menu-group">
                  <h3>Public gallery</h3>
                  <p>
                    {wall.visible
                      ? "Tap individual memories on your wall to choose what to share."
                      : "Memories are private. You can open a separate public gallery for selected posts."}
                  </p>
                  {wall.visible && (
                    <>
                      <a
                        className="menu-link"
                        href={publicLink + "?view=1"}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View public gallery ↗
                      </a>
                      <Copy primary value={publicLink + "?view=1"}>
                        Copy gallery link
                      </Copy>
                    </>
                  )}
                  <button
                    onClick={() =>
                      commit("visibility", { visible: !wall.visible })
                    }
                  >
                    {wall.visible ? "Make private" : "Enable public gallery"}
                  </button>
                </section>
              </>
            ) : modal === "access" ? (
              <>
                <button className="hot" onClick={() => open("key")}>
                  View owner link
                </button>
                <button onClick={() => open("backup")}>Recovery code</button>
                <button
                  onClick={() =>
                    setConfirmPrompt({
                      title: "Replace owner link?",
                      message:
                        "This immediately revokes the previous link on all devices.",
                      confirmLabel: "Replace link",
                      onConfirm: safeRun(async () => {
                        const r = await api("rotate");
                        token = r.token;
                        localStorage.setItem(key, token);
                        open("key");
                        notify("New owner link created.");
                      }),
                    })
                  }
                >
                  Replace owner link
                </button>
                <button
                  className="danger"
                  onClick={() =>
                    setConfirmPrompt({
                      title: "Forget access here?",
                      message:
                        "Save your owner link or recovery code before continuing. Local drafts will be removed.",
                      confirmLabel: "Forget access",
                      danger: true,
                      onConfirm: () => {
                        for (const action of ["layout", "theme"])
                          localStorage.removeItem(pendingKey + action);
                        localStorage.removeItem(key);
                        location.reload();
                      },
                    })
                  }
                >
                  Forget access on this device
                </button>
              </>
            ) : modal === "add" ? (
              guest
            ) : (
              <>
                {modalIndex >= 0 && activePosts.length > 1 && (
                  <div className="reader-nav">
                    <button
                      disabled={modalIndex <= 0}
                      onClick={() => open(activePosts[modalIndex - 1])}
                    >
                      ← Prev
                    </button>
                    <span>
                      {modalIndex + 1} / {activePosts.length}
                    </span>
                    <button
                      disabled={modalIndex >= activePosts.length - 1}
                      onClick={() => open(activePosts[modalIndex + 1])}
                    >
                      Next →
                    </button>
                  </div>
                )}
                <Card p={modal} className="preview" hidden onError={onMediaError} />
                <article
                  className={"reader reader-" + modal.type.toLowerCase()}
                  style={readerStyle(modal)}
                >
                  {modal.style?.sticker && (
                    <Sticker symbol={modal.style.sticker} className="reader-sticker" />
                  )}
                  <div className="reader-meta">
                    <strong>{modal.author || "Anonymous"}</strong>
                    {modal.created && <time>{formatDate(modal.created)}</time>}
                  </div>
                  {["Photo", "Doodle"].includes(modal.type) && (
                    <img src={modal.src} alt={modal.type} />
                  )}
                  {modal.text && <p dir="auto">{modal.text}</p>}
                </article>
                {modal.type === "Voice" && (
                  <Cassette
                    src={modal.src}
                    tape={modal.style?.tape}
                    seconds={modal.seconds}
                  />
                )}
                <div className="settings">
                  <button className="hot" onClick={() => save(true)}>
                    Save story
                  </button>
                  <button onClick={() => open({ reply: modal })}>Reply</button>
                  <button onClick={() => toggleFavorite(modal.id)}>
                    {favorites.has(modal.id) ? "★ Starred" : "☆ Star"}
                  </button>
                  {modal.text && <Copy value={modal.text}>Copy text</Copy>}
                  {wall.visible && (
                    <button
                      onClick={() =>
                        commit(
                          "publish",
                          {
                            id: modal.id,
                            published: !modal.published,
                          },
                          modal.published
                            ? "Hidden from public wall."
                            : "Added to public wall.",
                        )
                      }
                    >
                      {modal.published
                        ? "Remove from public wall"
                        : "Show publicly"}
                    </button>
                  )}
                  <button
                    className="danger"
                    onClick={() =>
                      setConfirmPrompt({
                        title: "Delete memory?",
                        message: "This removes the memory permanently.",
                        confirmLabel: "Delete",
                        danger: true,
                        onConfirm: () =>
                          commit(
                            "delete",
                            { id: modal.id },
                            "Memory deleted.",
                          ),
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </Modal>
        )
      )}
      <ConfirmDialog
        prompt={confirmPrompt}
        close={() => setConfirmPrompt(null)}
      />
      <Toast
        toast={toast}
        dismiss={() => setToast(null)}
        onView={() => open(posts.find((p) => p.id === toast.memoryId) || null)}
      />
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
