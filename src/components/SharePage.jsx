import React, { useEffect, useState } from "react";
import { Copy, GuestInviteLink } from "./Menus";
import Colors from "./Colors";
import { accents, lettering } from "../lib/colors.mjs";
import { MEMORY_TYPES, normalizeTheme } from "../lib/themeSettings.mjs";

export default function SharePage({
  wall,
  tiles,
  publicLink,
  section,
  onSectionChange,
  saveTheme,
  commit,
  onDesignInvite,
  onOpenPublicMemories,
  onDirtyChange,
}) {
  const saved = normalizeTheme(wall.theme);
  const [form, setForm] = useState({
    title: saved.title,
    welcome: saved.welcome,
    prompt: saved.prompt,
    thanks: saved.thanks,
    accent: saved.accent,
    types: saved.types,
    guestBg: saved.guestBg,
    requireName: saved.requireName,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const next = normalizeTheme(wall.theme);
    setForm({
      title: next.title,
      welcome: next.welcome,
      prompt: next.prompt,
      thanks: next.thanks,
      accent: next.accent,
      types: next.types,
      guestBg: next.guestBg,
      requireName: next.requireName,
    });
  }, [
    wall.theme?.title,
    wall.theme?.welcome,
    wall.theme?.prompt,
    wall.theme?.thanks,
    wall.theme?.accent,
    JSON.stringify(wall.theme?.types || []),
    wall.theme?.guestBg,
    wall.theme?.requireName,
  ]);

  const isDirty =
    form.title !== saved.title ||
    form.welcome !== saved.welcome ||
    form.prompt !== saved.prompt ||
    form.thanks !== saved.thanks ||
    form.accent.toLowerCase() !== saved.accent.toLowerCase() ||
    form.types.join(",") !== saved.types.join(",") ||
    Boolean(form.guestBg) !== saved.guestBg ||
    Boolean(form.requireName) !== saved.requireName;

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const handleTab = (next) => {
    if (next === section) return;
    if (
      section === "guest" &&
      isDirty &&
      !window.confirm("You have unsaved guest form changes. Discard them?")
    ) {
      return;
    }
    if (section === "guest" && isDirty) revert();
    onSectionChange(next);
  };

  const toggleType = (t) => {
    const has = form.types.includes(t);
    if (has && form.types.length === 1) return;
    const next = has
      ? form.types.filter((x) => x !== t)
      : MEMORY_TYPES.filter((x) => x === t || form.types.includes(x));
    setForm({ ...form, types: next });
  };

  const revert = () => {
    setForm({
      title: saved.title,
      welcome: saved.welcome,
      prompt: saved.prompt,
      thanks: saved.thanks,
      accent: saved.accent,
      types: saved.types,
      guestBg: saved.guestBg,
      requireName: saved.requireName,
    });
    setError("");
  };

  const saveGuestForm = async () => {
    setBusy(true);
    setError("");
    try {
      await saveTheme(
        {
          title: form.title,
          welcome: form.welcome,
          prompt: form.prompt,
          thanks: form.thanks,
          accent: form.accent,
          types: form.types,
          guestBg: form.guestBg,
          requireName: form.requireName,
        },
        "Guest form saved.",
      );
    } catch (err) {
      setError(err.message || "Could not save guest form.");
    } finally {
      setBusy(false);
    }
  };

  const bg = saved.image || tiles[saved.name] || tiles.Rooftops;
  const accentInk = lettering(form.accent);

  return (
    <main className="owner-page">
      <div className="owner-page-inner">
        <header className="owner-page-head">
          <div>
            <h1 tabIndex={-1}>Share &amp; invite</h1>
            <p>Invite friends, customize the guest form, and manage public visibility.</p>
          </div>
        </header>

        <div className="page-tabs" role="tablist" aria-label="Share sections">
          {[
            ["invite", "Invite"],
            ["guest", "Guest form"],
            ["public", "Public gallery"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => handleTab(id)}
            >
              {label}
              {id === "guest" && isDirty ? " *" : ""}
            </button>
          ))}
        </div>

        <div key={section} className="page-tab-stage" role="tabpanel">
        {section === "invite" && (
          <section className="page-card">
            <h2>Guest invite link</h2>
            <GuestInviteLink
              publicLink={publicLink}
              wallTitle={saved.title}
              wallAccent={saved.accent}
              onDesignInvite={onDesignInvite}
            />
          </section>
        )}

        {section === "guest" && (
          <>
            <section className="page-card">
              <div className="page-actions-row" style={{ justifyContent: "space-between" }}>
                <div>
                  <h2>Guest form access</h2>
                  <p>
                    {wall.locked
                      ? "Your guest form is closed. Friends cannot submit new memories."
                      : "Anyone with your guest link can leave a memory."}
                  </p>
                </div>
                <span
                  className={
                    "page-status-badge " + (wall.locked ? "is-closed" : "is-open")
                  }
                >
                  {wall.locked ? "Closed" : "Open"}
                </span>
              </div>
              <div className="page-actions-row">
                <button
                  type="button"
                  className={wall.locked ? "hot" : ""}
                  onClick={() =>
                    commit(
                      "lock",
                      {},
                      wall.locked ? "Guest form reopened." : "Guest form closed.",
                    )
                  }
                >
                  {wall.locked ? "Reopen guest form" : "Close guest form"}
                </button>
              </div>
            </section>

            <section className="page-card">
              <h2>Guest page copy &amp; rules</h2>
              <div
                className="guest-preview-card"
                style={{
                  "--g-accent": form.accent,
                  "--g-accent-ink": accentInk,
                  ...(form.guestBg
                    ? {
                        backgroundImage:
                          "linear-gradient(rgb(5 7 17 / " +
                          saved.dim +
                          "%),rgb(5 7 17 / " +
                          saved.dim +
                          "%)),url(" +
                          bg +
                          ")",
                      }
                    : {}),
                }}
              >
                <div className="gp-inner">
                  <span className="gp-tag">For guest link · 1 / 3</span>
                  <strong>{form.title?.trim() || "Pick a memory"}</strong>
                  {form.welcome?.trim() && <small>{form.welcome.trim()}</small>}
                  <span className="gp-prompt">
                    {form.prompt?.trim() || "What still makes you laugh together?"}
                  </span>
                  <span className="gp-cta">
                    {form.types.length === 1
                      ? `Leave a ${form.types[0].toLowerCase()}`
                      : `${form.types.length} types enabled`}{" "}
                    →
                  </span>
                </div>
              </div>

              <label className="menu-check">
                <input
                  type="checkbox"
                  checked={Boolean(form.guestBg)}
                  onChange={(e) =>
                    setForm({ ...form, guestBg: e.target.checked })
                  }
                />
                <span>Match wall wallpaper on guest page</span>
              </label>

              <div className="g-color-row menu-accent-row">
                <span>Accent</span>
                <Colors
                  label="Guest accent"
                  colors={accents}
                  value={form.accent}
                  onChange={(value) => setForm({ ...form, accent: value })}
                />
              </div>

              <label>
                <span className="menu-field-head">
                  <small>Wall title</small>
                  <small className="menu-count">{form.title.length}/60</small>
                </span>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Maya's 22nd birthday"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label>
                <span className="menu-field-head">
                  <small>Welcome note</small>
                  <small className="menu-count">{form.welcome.length}/160</small>
                </span>
                <textarea
                  rows={2}
                  maxLength={160}
                  placeholder="e.g. Drop a note before Sunday night!"
                  value={form.welcome}
                  onChange={(e) => setForm({ ...form, welcome: e.target.value })}
                />
              </label>

              <label>
                <span className="menu-field-head">
                  <small>Custom guest prompt</small>
                  <small className="menu-count">{form.prompt.length}/140</small>
                </span>
                <input
                  type="text"
                  maxLength={140}
                  placeholder="e.g. Drop your favorite memory from this year"
                  value={form.prompt}
                  onChange={(e) => setForm({ ...form, prompt: e.target.value })}
                />
              </label>

              <label>
                <span className="menu-field-head">
                  <small>Thank-you message after sending</small>
                  <small className="menu-count">{form.thanks.length}/160</small>
                </span>
                <input
                  type="text"
                  maxLength={160}
                  placeholder="e.g. Thanks for signing — see you at the party!"
                  value={form.thanks}
                  onChange={(e) => setForm({ ...form, thanks: e.target.value })}
                />
              </label>

              <div>
                <small>Allowed memory types</small>
                <div
                  className="menu-type-toggles"
                  role="group"
                  aria-label="Allowed memory types"
                >
                  {MEMORY_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={form.types.includes(t)}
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
                  checked={Boolean(form.requireName)}
                  onChange={(e) =>
                    setForm({ ...form, requireName: e.target.checked })
                  }
                />
                <span>Require guest name</span>
              </label>
            </section>

            <div className="page-sticky-footer">
              <div>
                {error ? (
                  <small role="alert">{error}</small>
                ) : isDirty ? (
                  <small className="menu-dirty-note">Unsaved changes</small>
                ) : (
                  <small>All guest form changes saved</small>
                )}
              </div>
              <div className="page-actions-row">
                {isDirty && (
                  <button type="button" disabled={busy} onClick={revert}>
                    Revert
                  </button>
                )}
                <button
                  type="button"
                  className="hot"
                  disabled={busy || !isDirty}
                  onClick={saveGuestForm}
                >
                  {busy ? "Saving…" : "Save guest form"}
                </button>
              </div>
            </div>
          </>
        )}

        {section === "public" && (
          <section className="page-card">
            <div className="page-actions-row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2>Public gallery</h2>
                <p>
                  {wall.visible
                    ? "Your public gallery is enabled. Choose individual memories to show publicly from Memories or the Wall."
                    : "Memories are private. Enable a separate public gallery link to showcase selected memories."}
                </p>
              </div>
              <span
                className={
                  "page-status-badge " + (wall.visible ? "is-open" : "")
                }
              >
                {wall.visible ? "Enabled" : "Private"}
              </span>
            </div>

            {wall.visible && (
              <div className="page-actions-row">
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
                <button type="button" onClick={onOpenPublicMemories}>
                  Manage published memories →
                </button>
              </div>
            )}

            <div className="page-actions-row">
              <button
                type="button"
                onClick={() =>
                  commit(
                    "visibility",
                    { visible: !wall.visible },
                    wall.visible
                      ? "Public gallery disabled."
                      : "Public gallery enabled.",
                  )
                }
              >
                {wall.visible ? "Disable public gallery" : "Enable public gallery"}
              </button>
            </div>
          </section>
        )}
        </div>
      </div>
    </main>
  );
}
