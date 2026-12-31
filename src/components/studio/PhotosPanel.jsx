import React, { useState } from "react";
import { sceneUrls } from "../../lib/city";
import { formatDateStamp } from "../../lib/postPhase3.mjs";
import { inviteLink } from "../../lib/links.mjs";
import { Fold } from "./StudioControls";
import PhotoDumpDialog from "./PhotoDumpDialog";
import { pageOf } from "../../lib/postProject.mjs";

export default function PhotosPanel({
  photos,
  layers,
  height,
  page = 0,
  count = 1,
  handle,
  posts,
  filteredPosts,
  inboxFilter,
  onSetInboxFilter,
  pack,
  variant,
  panoSlices,
  onSetPanoSlices,
  onUpload,
  onCamera,
  onAutoLayout,
  onRandomStickers,
  onShuffleGrid,
  onPhotoDump,
  onOpenPano,
  onInsert,
  onRun,
  onAddImage,
  onInbox,
  onInboxPhotoOnly,
  onNote,
}) {
  const [perSlide, setPerSlide] = useState(4);
  const [dumpOpen, setDumpOpen] = useState(false);
  const slidePhotoCount = layers.filter(
    (l) =>
      l.type === "photo" &&
      !l.hidden &&
      !l.locked &&
      (l.page ?? pageOf(l.x, count)) === page,
  ).length;
  const allPhotoCount = layers.filter(
    (l) => l.type === "photo" && !l.hidden && !l.locked,
  ).length;

  return (
    <>
      <div className="ps-row ps-wrap">
        <button className="ps-cta" onClick={onUpload}>
          + Upload
        </button>
        <button onClick={onCamera}>Camera</button>
        {onPhotoDump && (
          <button type="button" onClick={() => setDumpOpen(true)}>
            Group dump
          </button>
        )}
      </div>
      <div className="ps-row ps-wrap">
        <button
          type="button"
          style={{ flex: 1 }}
          disabled={!slidePhotoCount}
          title="Randomise only this slide's unlocked photos"
          onClick={() => onAutoLayout()}
        >
          Auto layout · {slidePhotoCount} photo{slidePhotoCount === 1 ? "" : "s"}
        </button>
        {onRandomStickers && (
          <button
            type="button"
            title="Add random tapes, scraps, and stickers to this slide"
            onClick={onRandomStickers}
          >
            + Random stickers
          </button>
        )}
      </div>
      {onShuffleGrid && (
        <div className="ps-row">
          <select
            aria-label="Photos per slide"
            value={perSlide}
            onChange={(e) => setPerSlide(+e.target.value)}
          >
            {[1, 2, 3, 4, 5, 6, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}/slide
              </option>
            ))}
          </select>
          <button
            type="button"
            style={{ flex: 1 }}
            disabled={!allPhotoCount}
            title="Randomly shuffle all unlocked photos into fixed grid slides"
            onClick={() => onShuffleGrid(perSlide)}
          >
            Shuffle grid · {allPhotoCount}
          </button>
        </div>
      )}
      <Fold title="Panorama & invite QR">
        <div className="ps-row">
          <button onClick={onOpenPano}>Split panorama</button>
          <select
            aria-label="Panorama slices"
            value={panoSlices}
            onChange={(e) => onSetPanoSlices(+e.target.value)}
          >
            {[2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} slides
              </option>
            ))}
          </select>
        </div>
        {handle && (
          <button
            onClick={() => {
              const url = inviteLink(location.origin + "/w/" + handle);
              onInsert({
                type: "qr",
                url,
                w: 420,
                h: 420,
                bg: "#ffe9cb",
                fg: "#101421",
                shadow: true,
              });
              onNote("Added guest invite QR card.");
            }}
          >
            + Invite QR code
          </button>
        )}
        <small>You can also drag & drop files or paste with Ctrl+V.</small>
      </Fold>
      <b>Memories</b>
      {posts.length > 0 && (
        <div className="ps-filter-row" role="group" aria-label="Filter memories">
          {["All", "Note", "Photo", "Voice", "Doodle"].map((t) => (
            <button
              key={t}
              aria-pressed={inboxFilter === t}
              onClick={() => onSetInboxFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {!filteredPosts.length && (
        <small>
          {handle
            ? posts.length
              ? `No ${inboxFilter.toLowerCase()} memories.`
              : "Your wall has no memories yet."
            : "Open Studio from your wall to add your saved memories."}
        </small>
      )}
      <div className="ps-mem-grid">
        {filteredPosts.map((p) => (
          <div key={p.id} className="ps-mem-wrap">
            <button
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  "application/x-poster-asset",
                  JSON.stringify({ kind: "inbox", id: p.id }),
                );
                e.dataTransfer.effectAllowed = "copy";
              }}
              className="ps-mem-tile"
              style={{
                background: p.style?.paper || "#ffe9cb",
                color: p.style?.ink || "#252033",
              }}
              onClick={() => onRun(() => onInbox(p))}
            >
              {["Photo", "Doodle"].includes(p.type) && p.src ? (
                <img src={p.src} alt="" />
              ) : (
                <span>{(p.text || p.type).slice(0, 48)}</span>
              )}
              <small>{p.author || p.type}</small>
            </button>
            {["Photo", "Doodle"].includes(p.type) && p.src && (
              <button
                className="ps-mem-sub"
                onClick={() => onRun(() => onInboxPhotoOnly(p))}
              >
                Image only
              </button>
            )}
            {p.type === "Voice" && (
              <button
                className="ps-mem-sub"
                onClick={() =>
                  onInsert({
                    type: "cassette",
                    w: 760,
                    h: 380,
                    title: (p.text || "Voice memo").slice(0, 42),
                    author: p.author || "Anonymous",
                    seconds: Number(p.seconds) || 0,
                    accent: "#f68449",
                    shadow: true,
                  })
                }
              >
                Cassette card
              </button>
            )}
            {p.created && (
              <button
                className="ps-mem-sub"
                onClick={() =>
                  onInsert({
                    type: "text",
                    text: formatDateStamp(p.created),
                    font: "monospace",
                    bold: true,
                    color: "#ff8c42",
                    shadow: true,
                    w: 360,
                    h: 72,
                    letterSpacing: 4,
                    y: height - 90,
                  })
                }
              >
                Date stamp
              </button>
            )}
          </div>
        ))}
      </div>
      <b>Pixel scenes</b>
      <div className="ps-scenes ps-backdrops">
        {Object.entries(sceneUrls).map(([name, src]) => (
          <button
            key={name}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(
                "application/x-poster-asset",
                JSON.stringify({ kind: "photo", src }),
              );
              e.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => onRun(() => onAddImage(src))}
          >
            <img alt={name} src={src} loading="lazy" />
            {name}
          </button>
        ))}
      </div>
      {dumpOpen && onPhotoDump && (
        <PhotoDumpDialog
          posts={posts}
          page={page}
          count={count}
          height={height}
          independent={false}
          onDump={(res, meta) => {
            onPhotoDump(res, meta);
            setDumpOpen(false);
          }}
          onClose={() => setDumpOpen(false)}
        />
      )}
    </>
  );
}
