import React from "react";

const steps = [
  {
    num: "01",
    title: "Claim your wall",
    body: "Enter a handle to create a wall instantly. You get a private owner link and a one-time recovery code — no signup or password needed.",
  },
  {
    num: "02",
    title: "Send one link",
    body: "Share your guest link or print its scannable QR code. Friends leave notes, photos, voice clips, or doodles right from their browser.",
  },
  {
    num: "03",
    title: "Arrange & share",
    body: "Pin memories on an infinite board, link them with yarn threads, and turn favorites into Story posters or a replay slideshow.",
  },
];

const memoryTypes = [
  {
    kind: "Note",
    className: "lp-mem-note",
    tape: "#f17b45",
    tagline: "Ruled paper cards for birthday wishes, inside jokes, and late-night thoughts.",
  },
  {
    kind: "Photo",
    className: "lp-mem-photo",
    tape: "#7ca6c9",
    tagline: "Polaroid snapshots with quick crop & 90° rotate, compressed right before upload.",
  },
  {
    kind: "Voice",
    className: "lp-mem-voice",
    tape: "#f17b45",
    tagline: "Cassette recordings with animated twin reels and automatic audio compression.",
  },
  {
    kind: "Doodle",
    className: "lp-mem-doodle",
    tape: "#7ca87c",
    tagline: "Graph-paper sketches drawn with finger or mouse, complete with colors and undo.",
  },
];

const features = [
  {
    tag: "BOARD",
    title: "Infinite scrapbook canvas",
    body: "Pan and zoom across a spacious board with Move, Edit, Draw, Thread, and Sticker modes, section labels, and a live minimap.",
  },
  {
    tag: "STUDIO",
    title: "Poster & Story editor",
    body: "Compose PNG exports with drag, pinch-resize, and 45° snap guides. Pick from 8 pixel-art scenes, custom text, or QR invite layouts.",
  },
  {
    tag: "REPLAY",
    title: "Keepsake slideshow",
    body: "Step through your memories one card at a time with gentle transitions and an optional synthesized ambient soundtrack.",
  },
  {
    tag: "INBOX",
    title: "Organize & star favorites",
    body: "Browse every submission chronologically, filter by type, star favorites, copy text, or jump straight into a reply card.",
  },
  {
    tag: "STYLE",
    title: "Cozy pixel themes",
    body: "Swap between 4 seamless pixel wallpapers — Rooftops, Garden, Cafe, and Studio — set a custom wall title and guest prompt, and dial in backdrop dimming.",
  },
  {
    tag: "INVITES",
    title: "QR codes & public gallery",
    body: "Download a ready-to-share QR code or design a matching invite poster. Keep the wall private or publish selected cards to a public view.",
  },
];

const trust = [
  {
    title: "No accounts or passwords",
    body: "Access stays in your secret owner link. Save a single-use recovery code whenever you want a backup.",
  },
  {
    title: "Optional Instagram verification",
    body: "Verify ownership of your handle with a signed message if you want — or skip it completely.",
  },
  {
    title: "Guest links stay write-only",
    body: "Anyone with your invite link can send a memory, never read other submissions or touch your layout.",
  },
  {
    title: "Private by default",
    body: "Every card stays off the public wall unless you switch on public gallery mode and choose it yourself.",
  },
];

export default function LandingSections({ onStart, demoWall }) {
  return (
    <div className="lp-wrap">
      <section className="lp-section" id="how-it-works">
        <div className="lp-head">
          <span className="lp-eyebrow">HOW IT WORKS</span>
          <h2>Three steps to a shared wall.</h2>
          <p>
            Built to feel like passing a notebook around a table — without asking
            your friends to download an app or make an account.
          </p>
        </div>
        <div className="lp-steps">
          {steps.map((step) => (
            <article className="lp-step" key={step.num}>
              <span className="lp-step-num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section" id="memories">
        <div className="lp-head">
          <span className="lp-eyebrow">FOUR MEMORY TYPES</span>
          <h2>Not just a guestbook.</h2>
          <p>
            Every card arrives styled like a tactile scrap of paper ready to pin,
            stack, annotate, or turn into a Story poster.
          </p>
        </div>
        <div className="lp-mem-grid">
          {memoryTypes.map((m) => (
            <article className={`lp-mem ${m.className}`} key={m.kind}>
              <span className="lp-tape" style={{ background: m.tape }} />
              <h3>{m.kind}</h3>
              <p>{m.tagline}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section" id="features">
        <div className="lp-head">
          <span className="lp-eyebrow">INSIDE POSTER</span>
          <h2>Made for collecting, not scrolling.</h2>
          <p>
            Everything you need to curate a keepsake wall and turn moments into
            something worth sending back.
          </p>
        </div>
        <div className="lp-feat-grid">
          {features.map((f) => (
            <article className="lp-feat" key={f.tag}>
              <span className="lp-tag">{f.tag}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section" id="privacy">
        <div className="lp-privacy">
          <div className="lp-head lp-head-left">
            <span className="lp-eyebrow">PRIVACY & OWNERSHIP</span>
            <h2>Yours to keep. Yours to share.</h2>
            <p>
              No feeds, no follower counts, no algorithms deciding which friend
              shows up first.
            </p>
          </div>
          <div className="lp-trust-grid">
            {trust.map((item) => (
              <div className="lp-trust-item" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-cta">
        <div className="lp-cta-card">
          <h2>Start your wall in seconds.</h2>
          <p>
            Pick a handle, send the link, and watch the notes, photos, voices,
            and doodles roll in.
          </p>
          <div className="lp-cta-actions">
            <button type="button" className="hot" onClick={onStart}>
              Create your wall ↑
            </button>
            {demoWall && (
              <a className="menu-link" href={`/w/${demoWall}`}>
                Open @{demoWall} ↗
              </a>
            )}
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <span className="lp-footer-brand">
          <img className="brand-icon" src="/mark.png" alt="" />
          Poster
        </span>
        <span className="lp-footer-note">
          Cozy pixel-art memory walls for friends.
        </span>
      </footer>
    </div>
  );
}
