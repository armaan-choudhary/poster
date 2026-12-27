import React, { useState, useEffect, useRef } from "react";
import "../styles/menus.css";
import keys from "../../assets/key.webp";
import { inviteLink } from "../lib/links.mjs";
import { compressImage, formatBytes } from "../lib/compress.mjs";
import { getQrDataUrl } from "../lib/qr.js";
import Colors from "./Colors";
import { accents, lettering } from "../lib/colors.mjs";
const MEMORY_TYPES = ["Note", "Photo", "Voice", "Doodle"];

export function Modal({ title, children, close, back }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="menu"
      ref={ref}
      aria-labelledby="menu-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="menu-bar">
        {back && (
          <button aria-label="Back" onClick={back}>
            ←
          </button>
        )}
        <h2 id="menu-title">{title}</h2>
        <button aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      <div className="menu-body">{children}</div>
    </dialog>
  );
}
export function Toast({ toast, dismiss, onView }) {
  if (!toast) return null;
  return (
    <div className="toast-wrap">
      <div
        className={"toast" + (toast.error ? " is-error" : "")}
        role={toast.error ? "alert" : "status"}
        aria-live="polite"
      >
        <span>{toast.message}</span>
        {toast.memoryId && (
          <button onClick={() => { dismiss(); onView(); }}>View</button>
        )}
        <button aria-label="Dismiss message" onClick={dismiss}>
          ×
        </button>
      </div>
    </div>
  );
}
export function ConfirmDialog({ prompt, close }) {
  if (!prompt) return null;
  return (
    <Modal title={prompt.title || "Confirm"} close={close}>
      <p>{prompt.message}</p>
      <div className="confirm-actions">
        <button onClick={close}>Cancel</button>
        <button
          className={prompt.danger ? "danger" : "hot"}
          onClick={() => {
            close();
            prompt.onConfirm();
          }}
        >
          {prompt.confirmLabel || "Confirm"}
        </button>
      </div>
    </Modal>
  );
}
export function Copy({ value, children, primary = false }) {
  const [status, set] = useState("");
  return (
    <>
      <button
        className={primary ? "hot" : ""}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Copied");
          } catch {
            set("Select and copy below");
          }
        }}
      >
        {status || children}
      </button>
      {status.startsWith("Select") && (
        <input
          aria-label="Copy manually"
          value={value}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
export function LinkBox({ secret, open, publicLink, token, wallTitle, wallAccent }) {
  const [show, toggle] = useState(false);
  const [qr, setQr] = useState("");
  const link = secret ? publicLink + "#" + token : inviteLink(publicLink);
  useEffect(() => {
    if (secret) return;
    let alive = true;
    getQrDataUrl(link, { size: 320 })
      .then((src) => {
        if (alive) setQr(src);
      })
      .catch(() => { });
    return () => {
      alive = false;
    };
  }, [secret, link]);
  return (
    <>
      {secret ? (
        <>
          <img className="keys" src={keys} alt="" />
          <p>
            Anyone with this link can manage your wall. Save it privately and
            keep a separate recovery code.
          </p>
        </>
      ) : (
        <>
          {wallTitle && (
            <span
              className="invite-wall-title"
              style={wallAccent ? { "--g-accent": wallAccent } : undefined}
            >
              {wallTitle}
            </span>
          )}
          <p>
            Share this link or scan the QR code to leave a memory.
          </p>
          {qr && (
            <div className="invite-top">
              <img
                className="invite-qr"
                src={qr}
                alt="QR code for guest link"
              />
              <div className="invite-side-actions">
                <a
                  className="menu-link"
                  href={qr}
                  download={(publicLink.split("/").pop() || "poster") + "-qr.png"}
                >
                  Save QR ↓
                </a>
                <button onClick={() => open("invitation")}>
                  Design invite
                </button>
              </div>
            </div>
          )}
        </>
      )}
      <div className="link-field">
        <input
          type={secret && !show ? "password" : "text"}
          aria-label={secret ? "Owner link" : "Guest link"}
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
        {secret && (
          <button onClick={() => toggle(!show)}>
            {show ? "Hide" : "Show"}
          </button>
        )}
      </div>
      <Copy primary value={link}>
        {secret ? "Copy owner link" : "Copy guest link"}
      </Copy>
      {secret ? (
        <button onClick={() => open("backup")}>Set up recovery</button>
      ) : (
        ["127.0.0.1", "localhost"].includes(location.hostname) && (
          <small>Local links work on this device only.</small>
        )
      )}
    </>
  );
}
export function Style({ wall, commit, tiles }) {
  const [theme, change] = useState({
    name: "Rooftops",
    dim: 20,
    title: "",
    welcome: "",
    prompt: "",
    thanks: "",
    accent: "#f17b45",
    types: MEMORY_TYPES,
    guestBg: false,
    requireName: false,
    ...wall.theme,
  });
  const allowedTypes =
    Array.isArray(theme.types) && theme.types.length
      ? MEMORY_TYPES.filter((t) => theme.types.includes(t))
      : MEMORY_TYPES;
  const accent = theme.accent || "#f17b45";
  const accentInk = lettering(accent);
  const toggleType = (t) => {
    const has = allowedTypes.includes(t);
    if (has && allowedTypes.length === 1) return;
    const next = has
      ? allowedTypes.filter((x) => x !== t)
      : MEMORY_TYPES.filter((x) => x === t || allowedTypes.includes(x));
    change({ ...theme, types: next });
  };
  const [custom, setCustom] = useState(wall.theme?.image);
  const [sizeNote, setSizeNote] = useState("");
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const input = useRef();
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    wait(true);
    warn("");
    setSizeNote("");
    try {
      const out = await compressImage(file, {
        maxDim: 900,
        maxChars: 780000,
        startQuality: 0.78,
        minQuality: 0.36,
      });
      setCustom(out.src);
      change((t) => ({ ...t, name: "Custom", image: out.src }));
      if (out.originalBytes > out.bytes * 1.15)
        setSizeNote(
          `Compressed ${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes)}`,
        );
    } catch (err) {
      warn(err.message || "Choose a valid photo.");
    } finally {
      wait(false);
    }
  }
  const initialRef = useRef({
    name: wall.theme?.name || "Rooftops",
    dim: wall.theme?.dim ?? 20,
    image: wall.theme?.image || null,
    title: wall.theme?.title || "",
    welcome: wall.theme?.welcome || "",
    prompt: wall.theme?.prompt || "",
    thanks: wall.theme?.thanks || "",
    accent: wall.theme?.accent || "#f17b45",
    types:
      Array.isArray(wall.theme?.types) && wall.theme.types.length
        ? MEMORY_TYPES.filter((t) => wall.theme.types.includes(t))
        : MEMORY_TYPES,
    guestBg: Boolean(wall.theme?.guestBg),
    requireName: Boolean(wall.theme?.requireName),
  });
  const init = initialRef.current;
  const isDirty =
    theme.name !== init.name ||
    theme.dim !== init.dim ||
    (theme.name === "Custom" ? theme.image : null) !== init.image ||
    (theme.title || "") !== init.title ||
    (theme.welcome || "") !== init.welcome ||
    (theme.prompt || "") !== init.prompt ||
    (theme.thanks || "") !== init.thanks ||
    accent.toLowerCase() !== init.accent.toLowerCase() ||
    allowedTypes.join(",") !== init.types.join(",") ||
    Boolean(theme.guestBg) !== init.guestBg ||
    Boolean(theme.requireName) !== init.requireName;
  const bg = theme.image || tiles[theme.name] || tiles.Rooftops;
  return (
    <>
      <div
        className="wall-sample"
        style={{
          backgroundImage:
            "linear-gradient(rgb(5 7 17 / " +
            theme.dim +
            "%),rgb(5 7 17 / " +
            theme.dim +
            "%)),url(" +
            bg +
            ")",
        }}
      >
        <span>{theme.name}</span>
      </div>
      <div className="menu-group">
        <h3>Wallpaper</h3>
        <div className="tile-options">
          {Object.entries(tiles).map(([name, url]) => (
            <button
              key={name}
              aria-pressed={theme.name === name}
              onClick={() => change({ ...theme, name, image: null })}
            >
              <span style={{ backgroundImage: "url(" + url + ")" }} />
              {name}
            </button>
          ))}
        </div>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/*"
          onChange={upload}
        />
        <div className="upload-row">
          {custom && (
            <button
              aria-pressed={theme.name === "Custom"}
              onClick={() =>
                change({ ...theme, name: "Custom", image: custom })
              }
            >
              Custom
            </button>
          )}
          <button disabled={busy} onClick={() => input.current.click()}>
            {busy ? "Compressing…" : custom ? "Replace image" : "↑ Upload wallpaper"}
          </button>
        </div>
        {sizeNote && <small>{sizeNote}</small>}
      </div>
      <label className="dimmer">
        <span>
          Dim background <output>{theme.dim}%</output>
        </span>
        <input
          type="range"
          value={theme.dim}
          aria-label="Dim background"
          min="0"
          max="100"
          onChange={(e) => change({ ...theme, dim: +e.target.value })}
        />
      </label>
      <div className="menu-group">
        <h3>Guest page</h3>
        <div
          className="guest-preview-card"
          style={{
            "--g-accent": accent,
            "--g-accent-ink": accentInk,
            ...(theme.guestBg
              ? {
                  backgroundImage:
                    "linear-gradient(rgb(5 7 17 / " +
                    theme.dim +
                    "%),rgb(5 7 17 / " +
                    theme.dim +
                    "%)),url(" +
                    bg +
                    ")",
                }
              : {}),
          }}
        >
          <div className="gp-inner">
            <span className="gp-tag">For guest link · 1 / 3</span>
            <strong>{theme.title?.trim() || "Pick a memory"}</strong>
            {theme.welcome?.trim() && <small>{theme.welcome.trim()}</small>}
            <span className="gp-prompt">
              {theme.prompt?.trim() || "What still makes you laugh together?"}
            </span>
            <span className="gp-cta">
              {allowedTypes.length === 1
                ? `Leave a ${allowedTypes[0].toLowerCase()}`
                : `${allowedTypes.length} types enabled`}{" "}
              →
            </span>
          </div>
        </div>
        <label className="menu-check">
          <input
            type="checkbox"
            checked={Boolean(theme.guestBg)}
            onChange={(e) => change({ ...theme, guestBg: e.target.checked })}
          />
          <span>Match wall wallpaper on guest page</span>
        </label>
        <div className="g-color-row menu-accent-row">
          <span>Accent</span>
          <Colors
            label="Guest accent"
            colors={accents}
            value={accent}
            onChange={(value) => change({ ...theme, accent: value })}
          />
        </div>
        <label>
          <span className="menu-field-head">
            <small>Wall title</small>
            <small className="menu-count">{(theme.title || "").length}/60</small>
          </span>
          <input
            type="text"
            maxLength={60}
            placeholder="e.g. Maya's 22nd birthday"
            value={theme.title || ""}
            onChange={(e) => change({ ...theme, title: e.target.value })}
          />
        </label>
        <label>
          <span className="menu-field-head">
            <small>Welcome note</small>
            <small className="menu-count">{(theme.welcome || "").length}/160</small>
          </span>
          <textarea
            rows={2}
            maxLength={160}
            placeholder="e.g. Drop a note before Sunday night!"
            value={theme.welcome || ""}
            onChange={(e) => change({ ...theme, welcome: e.target.value })}
          />
        </label>
        <label>
          <span className="menu-field-head">
            <small>Custom guest prompt</small>
            <small className="menu-count">{(theme.prompt || "").length}/140</small>
          </span>
          <input
            type="text"
            maxLength={140}
            placeholder="e.g. Drop your favorite memory from this year"
            value={theme.prompt || ""}
            onChange={(e) => change({ ...theme, prompt: e.target.value })}
          />
        </label>
        <label>
          <span className="menu-field-head">
            <small>Thank-you message after sending</small>
            <small className="menu-count">{(theme.thanks || "").length}/160</small>
          </span>
          <input
            type="text"
            maxLength={160}
            placeholder="e.g. Thanks for signing — see you at the party!"
            value={theme.thanks || ""}
            onChange={(e) => change({ ...theme, thanks: e.target.value })}
          />
        </label>
        <div>
          <small>Allowed memory types</small>
          <div className="menu-type-toggles" role="group" aria-label="Allowed memory types">
            {MEMORY_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={allowedTypes.includes(t)}
                onClick={() => toggleType(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <label className="menu-check">
          <input
            type="checkbox"
            checked={Boolean(theme.requireName)}
            onChange={(e) => change({ ...theme, requireName: e.target.checked })}
          />
          <span>Require guest name</span>
        </label>
      </div>
      <div className="menu-sticky-footer">
        {isDirty && !error && (
          <small className="menu-dirty-note">Unsaved changes</small>
        )}
        {error && <small role="alert">{error}</small>}
        <button
          className="hot"
          disabled={busy}
          onClick={async () => {
            wait(true);
            try {
              const payload = {
                name: theme.name,
                dim: theme.dim,
                image: theme.name === "Custom" ? theme.image : null,
              };
              if (theme.title?.trim()) payload.title = theme.title.trim();
              if (theme.welcome?.trim()) payload.welcome = theme.welcome.trim();
              if (theme.prompt?.trim()) payload.prompt = theme.prompt.trim();
              if (theme.thanks?.trim()) payload.thanks = theme.thanks.trim();
              if (accent && accent.toLowerCase() !== "#f17b45")
                payload.accent = accent;
              if (allowedTypes.length < MEMORY_TYPES.length)
                payload.types = allowedTypes;
              if (theme.guestBg) payload.guestBg = true;
              if (theme.requireName) payload.requireName = true;
              await commit("theme", { theme: payload });
            } catch (e) {
              warn(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save style"}
        </button>
      </div>
    </>
  );
}

export function Recovery({ api, wall }) {
  const [code, set] = useState(""),
    [error, warn] = useState("");
  return (
    <>
      <p>
        {code
          ? "Save this code somewhere private. It will only appear here once."
          : "A one-time recovery code lets you replace a lost owner link. Keep it separate from the link."}
      </p>
      {code ? (
        <>
          <code className="recovery-code">{code}</code>
          <Copy primary value={code}>
            Copy recovery code
          </Copy>
        </>
      ) : (
        <>
          {wall.hasRecovery && (
            <small>Generating a replacement disables your current code.</small>
          )}
          <button
            className="hot"
            onClick={async () => {
              try {
                set((await api("backup")).code);
              } catch (e) {
                warn(e.message);
              }
            }}
          >
            {wall.hasRecovery
              ? "Replace recovery code"
              : "Generate recovery code"}
          </button>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );
}
export function Verify({ wall, api, handle, reload, close }) {
  const [code, set] = useState(""),
    [status, message] = useState("");
  if (wall.verified) return <p>@{handle} is verified.</p>;
  if (!wall.instagram)
    return (
      <p>
        Instagram verification is unavailable on this server. Your handle is
        unverified.
      </p>
    );
  return (
    <>
      <p>
        Send the code from @{handle} to @{wall.instagram} on Instagram. It
        expires in 10 minutes.
      </p>
      {code ? (
        <>
          <code className="recovery-code">{code}</code>
          <Copy primary value={code}>
            Copy message
          </Copy>
          <a
            className="menu-link"
            href={"https://ig.me/m/" + wall.instagram}
            target="_blank"
            rel="noreferrer"
          >
            Open Instagram ↗
          </a>
          <button
            onClick={async () => {
              const result = await reload();
              if (result?.verified) close();
              else
                message(
                  "No matching message yet. Check your sending account and try again.",
                );
            }}
          >
            Check verification
          </button>
        </>
      ) : (
        <button
          className="hot"
          onClick={async () => {
            try {
              set((await api("challenge")).code);
            } catch (e) {
              message(e.message);
            }
          }}
        >
          Get verification code
        </button>
      )}
      {status && <small role="status">{status}</small>}
    </>
  );
}
