import React, { useState, useRef, useEffect, useMemo } from "react";
import { reduceMotion } from "../lib/motion.mjs";
import { exportVideo, totals, estimateDuration } from "../lib/recapVideo.js";
import {
  hasOpenDialog,
  isEditableTarget,
  isInteractiveTarget,
  matchesKey,
} from "../lib/shortcuts.mjs";
import Cassette from "./Cassette";
import "../styles/replay.css";

const ORDERS = ["Oldest", "Newest", "Shuffle"];

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function Replay({
  musicSrc,
  track,
  onSelectPreset,
  posts: sourcePosts,
  favorites,
  handle,
  Card,
  onMediaError,
  recap,
}) {
  const [order, setOrder] = useState("Oldest");
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seed, setSeed] = useState(0);

  const posts = useMemo(() => {
    const base =
      onlyStarred && favorites?.size
        ? sourcePosts.filter((p) => favorites.has(p.id))
        : sourcePosts;
    if (order === "Newest") return [...base].reverse();
    if (order === "Shuffle") return shuffle(base);
    return base;
  }, [sourcePosts, onlyStarred, favorites, order, seed]);

  const [{ index, previous, direction }, go] = useState({
      index: 0,
      previous: null,
      direction: 1,
    }),
    [paused, pause] = useState(false),
    [voiceError, setVoiceError] = useState(""),
    audio = useRef(),
    touch = useRef(0);
  const post = posts[index - 1],
    end = index > posts.length;

  useEffect(() => {
    go({ index: 0, previous: null, direction: 1 });
    setVoiceError("");
  }, [order, onlyStarred, seed]);

  function jumpTo(target) {
    const animate = !reduceMotion();
    go((current) => {
      const next = Math.min(posts.length + 1, Math.max(0, target));
      if (next === current.index) return current;
      setVoiceError("");
      return {
        index: next,
        previous: animate ? current.index : null,
        direction: next >= current.index ? 1 : -1,
      };
    });
  }
  function move(d) {
    jumpTo(index + d);
  }

  useEffect(() => {
    if (previous === null) return;
    const timer = setTimeout(
      () => go((current) => ({ ...current, previous: null })),
      380,
    );
    return () => clearTimeout(timer);
  }, [index, previous]);

  useEffect(() => {
    if (end || paused) {
      audio.current?.pause();
      return;
    }
    const a = audio.current;
    if (a) {
      a.muted = muted;
      a.play().catch((e) => {
        if (e.name !== "AbortError") {
          setVoiceError("Could not play voice clip. Tap play or skip ahead.");
          pause(true);
        }
      });
      return;
    }
    const timer = setTimeout(
      () => move(1),
      post ? Math.max(5000, post.text.length * 65) : 4200,
    );
    return () => clearTimeout(timer);
  }, [index, paused, posts.length, muted]);

  const { counts, words, seconds } = totals(posts);
  const estSeconds = estimateDuration(posts);
  const [progress, report] = useState(""),
    [video, save] = useState(null),
    [error, warn] = useState(""),
    job = useRef(),
    music = useRef();

  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || progress || hasOpenDialog()) return;
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        move(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        move(-1);
      } else if (e.key === "Home") {
        e.preventDefault();
        jumpTo(posts.length ? 1 : 0);
      } else if (e.key === "End") {
        e.preventDefault();
        jumpTo(posts.length);
      } else if (matchesKey(e, { key: "m", ignoreRepeat: true })) {
        e.preventDefault();
        setMuted((v) => !v);
      } else if (matchesKey(e, { key: "o", ignoreRepeat: true })) {
        e.preventDefault();
        const nextOrder = ORDERS[(ORDERS.indexOf(order) + 1) % ORDERS.length];
        setOrder(nextOrder);
        if (nextOrder === "Shuffle") setSeed((n) => n + 1);
      } else if (e.key === " " && !isInteractiveTarget(e.target)) {
        if (e.repeat) return;
        e.preventDefault();
        if (end) {
          jumpTo(0);
          pause(false);
        } else pause((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, end, progress, posts.length, order]);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(
    () => () => {
      if (video) URL.revokeObjectURL(video.url);
    },
    [video],
  );
  useEffect(() => {
    const player = music.current;
    if (!player) return;
    player.muted = muted;
    player.volume = post?.type === "Voice" ? 0.07 : 0.29;
    if (paused || end || muted) player.pause();
    else player.play().catch(() => {});
  }, [musicSrc, paused, end, index, muted]);

  function pickTrack(name) {
    if (!onSelectPreset) return;
    onSelectPreset(name);
  }

  async function record() {
    pause(true);
    warn("");
    save(null);
    report("Preparing audio…");
    const controller = (job.current = new AbortController());
    try {
      const file = await exportVideo({
        posts,
        handle,
        musicSrc: muted ? "" : musicSrc,
        signal: controller.signal,
        report,
      });
      save(file);
      const a = document.createElement("a");
      a.href = file.url;
      a.download = file.name;
      a.click();
    } catch (e) {
      if (!controller.signal.aborted)
        warn(e.message || "Export failed. Try again.");
    } finally {
      if (job.current === controller) report("");
    }
  }
  async function shareVideo() {
    if (!video) return;
    try {
      const blob = await fetch(video.url).then((r) => r.blob());
      const file = new File([blob], video.name, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const a = document.createElement("a");
      a.href = video.url;
      a.download = video.name;
      a.click();
    } catch (e) {
      if (e.name !== "AbortError") warn("Sharing unavailable. Use Download.");
    }
  }
  function cancel() {
    job.current?.abort();
    job.current = null;
    report("");
  }
  function scrub(e) {
    if (progress) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    jumpTo(Math.round(ratio * (posts.length + 1)));
  }

  return (
    <section
      className="replay"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const d = touch.current - e.changedTouches[0].clientX;
        if (!progress && Math.abs(d) > 65) move(Math.sign(d));
      }}
    >
      {musicSrc && <audio ref={music} src={musicSrc} loop hidden />}
      <div className="row">
        <b>Replay / @{handle}</b>
        <button
          className="rp-mute"
          aria-label={muted ? "Unmute" : "Mute"}
          aria-keyshortcuts="m"
          aria-pressed={muted}
          title={muted ? "Unmute (M)" : "Mute (M)"}
          onClick={() => setMuted(!muted)}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
      <progress
        className="rp-progress"
        aria-label="Replay position — click to jump"
        max={posts.length + 2}
        value={index + 1}
        onClick={scrub}
      />
      {!progress && (
        <div className="rp-controls-top">
          <div className="rp-pills" role="group" aria-label="Soundtrack">
            {["Off", "Rain", "Lo-fi", "Chiptune"].map((name) => (
              <button
                key={name}
                aria-pressed={track?.name === name}
                onClick={() => pickTrack(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="rp-pills" role="group" aria-label="Order">
            {ORDERS.map((m) => (
              <button
                key={m}
                aria-pressed={order === m}
                aria-keyshortcuts="o"
                title={`${m} (O to cycle)`}
                onClick={() => {
                  setOrder(m);
                  if (m === "Shuffle") setSeed((n) => n + 1);
                }}
              >
                {m}
              </button>
            ))}
            {favorites?.size > 0 && (
              <button
                aria-pressed={onlyStarred}
                onClick={() => setOnlyStarred(!onlyStarred)}
              >
                ★ {favorites.size}
              </button>
            )}
          </div>
        </div>
      )}
      <div
        className="replay-track"
        style={{ "--slide": direction }}
        onClick={(e) => {
          if (progress || e.target.closest("button,audio,a")) return;
          const r = e.currentTarget.getBoundingClientRect();
          move(e.clientX < r.left + r.width * 0.35 ? -1 : 1);
        }}
      >
        {[previous, index]
          .filter((i) => i !== null)
          .map((i) => {
            const post = posts[i - 1],
              end = i > posts.length,
              leaving = i !== index;
            return (
              <div
                className={
                  "frame " +
                  (leaving ? "leaving" : previous !== null ? "arriving" : "")
                }
                key={i}
                inert={leaving}
              >
                {post ? (
                  <>
                    <small className="track-no">
                      {post.type} / {i} of {posts.length}
                    </small>
                    <Card
                      p={post}
                      onError={onMediaError}
                      className={
                        "focusCard" +
                        (post.type === "Voice" && !paused && !leaving
                          ? " is-playing"
                          : "")
                      }
                    />
                    {!leaving && post.type === "Voice" && !progress && (
                      <div className="rp-cassette">
                        <Cassette
                          ref={audio}
                          src={post.src}
                          tape={post.style?.tape}
                          seconds={post.seconds}
                          muted={muted}
                          onEnded={() => move(1)}
                          onError={() => {
                            setVoiceError("Voice clip failed to load.");
                            pause(true);
                          }}
                          onPause={(e) => {
                            if (!e?.target?.ended) pause(true);
                          }}
                          onPlay={() => {
                            setVoiceError("");
                            pause(false);
                          }}
                        />
                      </div>
                    )}
                    {!leaving && voiceError && (
                      <small role="alert">{voiceError}</small>
                    )}
                  </>
                ) : (
                  <>
                    <div
                      aria-hidden="true"
                      className="reel"
                      style={{
                        animationPlayState:
                          paused || end ? "paused" : "running",
                      }}
                    />
                    <h2>{end ? "That's a wrap." : "Your wall in rewind"}</h2>
                    <strong>{posts.length}</strong>
                    <h2>{posts.length === 1 ? "memory" : "memories"}</h2>
                    {end ? (
                      <div className="track-no">
                        {words} written words · {seconds}s of voice
                      </div>
                    ) : (
                      <div className="counts">
                        {counts.map(([t, n]) => (
                          <span key={t}>
                            {t} × {n}
                          </span>
                        ))}
                      </div>
                    )}
                    {end && !progress && (
                      <button className="hot" onClick={recap}>
                        Make recap in Studio ↗
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
      </div>
      {progress ? (
        <div className="video-status">
          <span role="status">{progress}</span>
          <small>Keep this tab open and visible.</small>
          <button onClick={cancel}>Cancel</button>
        </div>
      ) : (
        <>
          <div className="transport">
            <button
              aria-label="Previous memory"
              aria-keyshortcuts="ArrowLeft"
              title="Previous (←)"
              onClick={() => move(-1)}
              disabled={!index}
            >
              ◀
            </button>
            <button
              className="hot"
              aria-keyshortcuts="Space"
              title={
                end ? "Play again (Space)" : paused ? "Play (Space)" : "Pause (Space)"
              }
              onClick={() => {
                if (end) {
                  jumpTo(0);
                  pause(false);
                } else pause(!paused);
              }}
            >
              {end ? "Again" : paused ? "Play" : "Pause"}
            </button>
            <button
              aria-label="Next memory"
              aria-keyshortcuts="ArrowRight"
              title="Next (→)"
              disabled={end}
              onClick={() => move(1)}
            >
              ▶
            </button>
          </div>
          <div className="video-actions">
            {video ? (
              <>
                <a href={video.url} download={video.name}>
                  Download {video.name.split(".").pop().toUpperCase()} ↓
                </a>
                {navigator.canShare && (
                  <button onClick={shareVideo}>Share ↗</button>
                )}
              </>
            ) : (
              <button onClick={record} disabled={track?.seed != null}>
                {track?.seed != null ? "Preparing audio…" : "Export video ↓"}
              </button>
            )}
            <small>
              9:16 · ~{estSeconds}s · {musicSrc && !muted ? track?.name || "Music" : "Wall replay"}
            </small>
          </div>
          {error && <div role="alert">{error}</div>}
        </>
      )}
    </section>
  );
}
