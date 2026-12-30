import "./styles/tokens.css";
import { inviteLink, wallAccess } from "./lib/links.mjs";
import { sameFeed, watchFeed } from "./lib/live.mjs";
import { parseOwnerRoute, buildOwnerUrl, ownerPageTitle, OWNER_PAGES } from "./lib/nav.mjs";
import { mergeThemePayload } from "./lib/themeSettings.mjs";
import {
  OWNER_NAV_SHORTCUTS,
  getDigitFromEvent,
  hasOpenDialog,
  isEditableTarget,
  isHelpShortcut,
  isShortcutsDialogOpen,
  matchesKey,
} from "./lib/shortcuts.mjs";
import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { downloadBoard } from "./lib/downloadBoard";
import { paint, download, formatDate } from "./lib/art";
import { soundtrack, renderScore } from "./lib/soundscape.mjs";
const handle = location.pathname.split("/")[2],
  publicLink = location.origin + "/w/" + handle;
const key = "owner:" + handle;
let { token, fragment } = wallAccess(location, handle, localStorage);
if (fragment) history.replaceState(null, "", location.pathname + location.search);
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
import AppShell from "./components/AppShell";
import SharePage from "./components/SharePage";
import AppearancePage from "./components/AppearancePage";
import AudioPage from "./components/AudioPage";
import SettingsPage from "./components/SettingsPage";
import MemoryDetail from "./components/MemoryDetail";
import ShortcutsDialog from "./components/ShortcutsDialog";
import { tiles } from "./lib/wallpaper";
import HeroWall from "./components/HeroWall";
import LandingSections from "./components/LandingSections";
import {
  Modal,
  Toast,
  ConfirmDialog,
  Copy,
  OwnerLinkSection,
} from "./components/Menus";
import Cassette from "./components/Cassette";
import { Sticker } from "./components/Sticker";
import { lettering } from "./lib/colors.mjs";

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

function App() {
  const cardRef = useRef(null);
  const [pending, showPending] = useState(false);
  const [wall, set] = useState(null),
    [route, setRoute] = useState(() => parseOwnerRoute(location.search)),
    [pageDir, setPageDir] = useState(1),
    [studioIntent, setStudioIntent] = useState(null),
    [memory, setMemory] = useState(null),
    [overlay, setOverlay] = useState(null),
    [sent, finish] = useState(false),
    [error, fail] = useState(""),
    [toast, setToast] = useState(null),
    [confirmPrompt, setConfirmPrompt] = useState(null),
    [drawerOpen, setDrawerOpen] = useState(false),
    [dirty, setDirty] = useState(false),
    [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem("poster:sidebar");
      if (saved === "collapsed") return true;
      if (saved === "expanded") return false;
    } catch {}
    return typeof window !== "undefined" && window.innerWidth >= 768 && window.innerWidth < 1024;
  });
  const [sfx, sound] = useState(localStorage.getItem("poster:sfx") === "on");
  const [track, setTrack] = useState({ name: "Off", src: "" });
  const loadedAt = useRef(0),
    mediaWarned = useRef(false),
    toastTimer = useRef(null),
    trackRestored = useRef(false),
    lastNonStudioRef = useRef({
      page: route.page === "studio" ? "wall" : route.page,
      shareSection: route.shareSection,
      settingsSection: route.settingsSection,
      memoriesFilter: route.memoriesFilter,
    }),
    dirtyRef = useRef(false),
    routeRef = useRef(route);
  dirtyRef.current = dirty;
  routeRef.current = route;

  const toggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      if (window.innerWidth >= 1024) {
        try {
          localStorage.setItem("poster:sidebar", next ? "collapsed" : "expanded");
        } catch {}
      }
      return next;
    });
  }, []);

  const navigate = useCallback((patch, options = {}) => {
    const { replace = false, intent = null, skipDirty = false } = options;
    const current = routeRef.current;
    const next = {
      page: patch.page ?? current.page,
      shareSection:
        patch.shareSection !== undefined
          ? patch.shareSection
          : patch.page === "share"
            ? "invite"
            : current.shareSection,
      settingsSection:
        patch.settingsSection !== undefined
          ? patch.settingsSection
          : patch.page === "settings"
            ? "access"
            : current.settingsSection,
      memoriesFilter:
        patch.memoriesFilter !== undefined
          ? patch.memoriesFilter
          : null,
    };
    if (
      !skipDirty &&
      dirtyRef.current &&
      next.page !== current.page &&
      !window.confirm("You have unsaved changes. Discard them and leave this page?")
    ) {
      return;
    }
    if (next.page !== current.page) {
      setDirty(false);
    }
    if (current.page !== "studio" && next.page === "studio") {
      lastNonStudioRef.current = current;
    } else if (next.page !== "studio") {
      lastNonStudioRef.current = next;
    }
    const prevIdx = OWNER_PAGES.indexOf(current.page);
    const nextIdx = OWNER_PAGES.indexOf(next.page);
    const dir = nextIdx >= prevIdx ? 1 : -1;
    routeRef.current = next;
    const apply = () => {
      setPageDir(dir);
      setStudioIntent(next.page === "studio" ? intent : null);
      setRoute(next);
    };
    const isPageChange = next.page !== current.page;
    const involvesStudio = current.page === "studio" || next.page === "studio";
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (
      isPageChange &&
      !involvesStudio &&
      !reduced &&
      typeof document.startViewTransition === "function"
    ) {
      document.startViewTransition(() => {
        flushSync(apply);
      });
    } else {
      apply();
    }
    const url = buildOwnerUrl(location.pathname, next, location.search);
    if (url !== location.pathname + location.search) {
      if (replace) history.replaceState(null, "", url);
      else history.pushState(null, "", url);
    }
    if (next.page !== current.page) {
      document.title = `${ownerPageTitle(next.page)} · @${handle || "Poster"}`;
      requestAnimationFrame(() => {
        document.querySelector(".owner-page-head h1, .inbox-heading")?.focus({
          preventScroll: true,
        });
      });
    }
  }, []);

  useEffect(() => {
    if (!handle || viewing) return;
    function onPopState() {
      const prev = routeRef.current;
      const next = parseOwnerRoute(location.search);
      const dir =
        OWNER_PAGES.indexOf(next.page) >= OWNER_PAGES.indexOf(prev.page) ? 1 : -1;
      routeRef.current = next;
      setPageDir(dir);
      setDirty(false);
      setStudioIntent(null);
      setRoute(next);
      if (next.page !== "studio") lastNonStudioRef.current = next;
      document.title = `${ownerPageTitle(next.page)} · @${handle || "Poster"}`;
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openStudio = useCallback(
    (intent = null) => {
      setMemory(null);
      setOverlay(null);
      navigate({ page: "studio" }, { intent });
    },
    [navigate],
  );

  const closeStudio = useCallback(() => {
    const back = lastNonStudioRef.current || { page: "wall" };
    setStudioIntent(null);
    navigate(back, { replace: true, skipDirty: true });
  }, [navigate]);

  const selectPresetTrack = useCallback(
    (name, postsOverride) => {
      try {
        localStorage.setItem("poster:track", name);
      } catch {}
      setTrack(soundtrack(name, postsOverride || wall?.posts || []));
    },
    [wall?.posts],
  );

  const selectLocalAudio = useCallback((file) => {
    try {
      localStorage.setItem("poster:track", "Off");
    } catch {}
    setTrack({ name: file.name, src: URL.createObjectURL(file) });
  }, []);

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
  const closeOverlay = () => setOverlay(null);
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
          setOverlay("key");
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
  const live =
    wall &&
    !error &&
    (wall.mine || viewing) &&
    !overlay &&
    !memory &&
    route.page !== "studio";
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
  });
  const saveTheme = async (patch, msg) => {
    const merged = mergeThemePayload(wall?.theme, patch);
    await api("theme", { theme: merged });
    set((old) => (old ? { ...old, theme: merged } : old));
    showPending(false);
    if (msg) notify(msg);
  };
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
  // Alt+1..8 destination shortcuts, Alt+N add memory, and ? shortcuts help.
  useEffect(() => {
    if (!wall?.mine || viewing) return;
    const navByDigit = Object.fromEntries(
      OWNER_NAV_SHORTCUTS.map((entry) => [entry.key, entry.id]),
    );
    function onNavKey(e) {
      if (e.defaultPrevented) return;
      if (isHelpShortcut(e)) {
        if (isEditableTarget(e.target) || isShortcutsDialogOpen()) return;
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (isEditableTarget(e.target) || hasOpenDialog()) return;
      if (matchesKey(e, { key: "n", alt: true, ignoreRepeat: true })) {
        e.preventDefault();
        if (wall.locked) {
          notify("Guest form is closed — reopen in Share → Guest form.");
        } else {
          setOverlay("add");
        }
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      const digit = getDigitFromEvent(e);
      const target = digit ? navByDigit[digit] : null;
      if (!target) return;
      if (target === "replay" && !wall.posts?.length) return;
      e.preventDefault();
      if (target === "studio") openStudio();
      else navigate({ page: target });
    }
    window.addEventListener("keydown", onNavKey);
    return () => window.removeEventListener("keydown", onNavKey);
  }, [wall?.mine, wall?.locked, wall?.posts?.length, navigate, openStudio]);
  const activePosts = wall?.posts || [];
  const activeMemory = useMemo(
    () =>
      memory ? activePosts.find((p) => p.id === memory.id) || null : null,
    [memory, activePosts],
  );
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
          closeOverlay();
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
  const isStudioOpen = route.page === "studio";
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
  const exportStickersPoster = safeRun(async () => {
    await downloadBoard(wall, bg, handle, cardRef.current);
    notify("Wall poster PNG saved.");
  });
  const handleNavFromSidebar = (target) => {
    if (target === "studio") openStudio();
    else navigate({ page: target });
  };
  const mobileAction =
    route.page === "wall" && !wall.locked ? (
      <button
        type="button"
        className="mobile-topbar-action hot"
        onClick={() => setOverlay("add")}
      >
        + Add
      </button>
    ) : null;

  return (
    <AppShell
      style={{
        "--wallpaper": "url(" + bg + ")",
        "--dim": (theme.dim ?? 20) / 100,
      }}
      handle={handle}
      verified={wall.verified}
      postCount={posts.length}
      locked={wall.locked}
      pending={pending}
      onRetryPending={() => reload(true)}
      page={route.page}
      studioOpen={isStudioOpen}
      onNavigate={handleNavFromSidebar}
      onAddMemory={() => setOverlay("add")}
      onOpenShortcuts={() => setShortcutsOpen(true)}
      collapsed={collapsed}
      onToggleCollapse={toggleCollapse}
      drawerOpen={drawerOpen}
      setDrawerOpen={setDrawerOpen}
      mobileAction={mobileAction}
    >
      <div
        key={route.page}
        className={"page-stage" + (route.page === "wall" ? " is-canvas" : "")}
        style={{ "--page-dir": pageDir }}
      >
      {route.page === "memories" ? (
        <Inbox
          wall={wall}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          initialFilter={route.memoriesFilter}
          onOpenMemory={(p) => setMemory(p)}
          onOpenShare={() => navigate({ page: "share", shareSection: "invite" })}
          onAddMemory={() => setOverlay("add")}
        />
      ) : route.page === "replay" ? (
        posts.length > 0 ? (
          <Replay
            posts={posts}
            handle={handle}
            track={track}
            musicSrc={track.src}
            onSelectPreset={selectPresetTrack}
            favorites={favorites}
            Card={Card}
            onMediaError={onMediaError}
            recap={() => openStudio({ kind: "recap" })}
          />
        ) : (
          <main className="owner-page">
            <div className="owner-page-inner">
              <section className="page-card" style={{ textAlign: "center" }}>
                <h2>No memories to replay yet</h2>
                <p>Add or collect a memory first to play your wall in rewind.</p>
                <div className="page-actions-row" style={{ justifyContent: "center" }}>
                  <button
                    type="button"
                    className="hot"
                    onClick={() => navigate({ page: "share", shareSection: "invite" })}
                  >
                    Get guest link ↗
                  </button>
                </div>
              </section>
            </div>
          </main>
        )
      ) : route.page === "share" ? (
        <SharePage
          wall={wall}
          tiles={tiles}
          publicLink={publicLink}
          section={route.shareSection}
          onSectionChange={(shareSection) =>
            navigate({ page: "share", shareSection }, { replace: true })
          }
          saveTheme={saveTheme}
          commit={commit}
          onDesignInvite={() => openStudio({ kind: "invite" })}
          onOpenPublicMemories={() =>
            navigate({ page: "memories", memoriesFilter: "public" })
          }
          onDirtyChange={setDirty}
        />
      ) : route.page === "appearance" ? (
        <AppearancePage
          wall={wall}
          tiles={tiles}
          saveTheme={saveTheme}
          onEditGuestPage={() =>
            navigate({ page: "share", shareSection: "guest" })
          }
          onDirtyChange={setDirty}
        />
      ) : route.page === "audio" ? (
        <AudioPage
          track={track}
          onSelectPreset={selectPresetTrack}
          onSelectLocalAudio={selectLocalAudio}
          sfx={sfx}
          onToggleSfx={() => {
            localStorage.setItem("poster:sfx", sfx ? "off" : "on");
            sound(!sfx);
          }}
        />
      ) : route.page === "settings" ? (
        <SettingsPage
          wall={wall}
          handle={handle}
          publicLink={publicLink}
          token={token}
          api={api}
          reload={() => reload(true)}
          section={route.settingsSection}
          onSectionChange={(settingsSection) =>
            navigate({ page: "settings", settingsSection }, { replace: true })
          }
          onRotateToken={() =>
            setConfirmPrompt({
              title: "Replace owner link?",
              message:
                "This immediately revokes the previous link on all devices.",
              confirmLabel: "Replace link",
              onConfirm: safeRun(async () => {
                const r = await api("rotate");
                token = r.token;
                localStorage.setItem(key, token);
                notify("New owner link created.");
              }),
            })
          }
          onForgetDevice={() =>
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
        />
      ) : (
        <Board
          cardRef={cardRef}
          wall={wall}
          api={api}
          favorites={favorites}
          Card={Card}
          onMediaError={onMediaError}
          onOpenMemory={(p) => setMemory(p)}
          onOpenShare={() => navigate({ page: "share", shareSection: "invite" })}
          onRefresh={() => reload(true)}
          onExportStickersPoster={exportStickersPoster}
          onExportGrid={() => save(false)}
          onLayout={(layout) => set((old) => ({ ...old, layout }))}
          onNotify={(msg) => notify(msg, true)}
        />
      )}
      </div>

      {isStudioOpen && (
        <Studio
          posts={posts}
          handle={handle}
          close={closeStudio}
          initialPost={studioIntent?.kind === "reply" ? studioIntent.post : null}
          invite={studioIntent?.kind === "invite"}
          recap={studioIntent?.kind === "recap"}
          globalTrack={track}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenAudio={() => {
            setStudioIntent(null);
            navigate({ page: "audio" }, { skipDirty: true });
          }}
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
            await reload(true);
          }}
        />
      )}

      {overlay === "add" && (
        <Modal title="Add a memory" close={closeOverlay}>
          {guest}
        </Modal>
      )}

      {overlay === "key" && (
        <Modal title="Save your owner link" close={closeOverlay}>
          <OwnerLinkSection
            publicLink={publicLink}
            token={token}
            onSetupRecovery={() => {
              closeOverlay();
              navigate({ page: "settings", settingsSection: "access" });
            }}
          />
        </Modal>
      )}

      {activeMemory && (
        <MemoryDetail
          memory={activeMemory}
          posts={posts}
          favorites={favorites}
          wallVisible={Boolean(wall.visible)}
          Card={Card}
          readerStyle={readerStyle}
          onMediaError={onMediaError}
          onClose={() => setMemory(null)}
          onSelect={(p) => setMemory(p)}
          onSaveStory={() => save(true)}
          onReply={() => openStudio({ kind: "reply", post: activeMemory })}
          onToggleFavorite={toggleFavorite}
          onTogglePublish={(m) =>
            commit(
              "publish",
              { id: m.id, published: !m.published },
              m.published
                ? "Hidden from public wall."
                : "Added to public wall.",
            )
          }
          onDelete={(m) =>
            setConfirmPrompt({
              title: "Delete memory?",
              message: "This removes the memory permanently.",
              confirmLabel: "Delete",
              danger: true,
              onConfirm: async () => {
                await commit("delete", { id: m.id }, "Memory deleted.");
                setMemory(null);
              },
            })
          }
        />
      )}

      <ConfirmDialog
        prompt={confirmPrompt}
        close={() => setConfirmPrompt(null)}
      />
      <ShortcutsDialog
        open={shortcutsOpen}
        context={
          isStudioOpen
            ? "studio"
            : activeMemory
              ? "memoryDetail"
              : ["wall", "memories", "replay"].includes(route.page)
                ? route.page
                : "global"
        }
        onClose={() => setShortcutsOpen(false)}
      />
      <Toast
        toast={toast}
        dismiss={() => setToast(null)}
        onView={() => {
          const found = posts.find((p) => p.id === toast.memoryId);
          navigate({ page: "memories" });
          if (found) setMemory(found);
        }}
      />
    </AppShell>
  );
}
createRoot(document.getElementById("root")).render(<App />);
