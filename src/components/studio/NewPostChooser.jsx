import React from "react";
import { blank, uid } from "./studioHelpers";
import { inviteLink } from "../../lib/links.mjs";
import { buildRecapCarousel } from "../../lib/postStudioExtras.mjs";
import { STORY_PRESETS, buildStoryPreset } from "../../lib/storyPresets.mjs";

export default function NewPostChooser({
  posts,
  handle,
  initialPost,
  height,
  persist,
  openProject,
  refreshDrafts,
  note,
  onClose,
  onOpenYearly,
}) {
  return (
    <div
      className="ps-chooser-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="New post chooser"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ps-chooser">
        <div className="ps-row">
          <strong>New post</strong>
          <div className="ps-space" />
          <button
            type="button"
            aria-label="Close new post chooser"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="ps-chooser-grid">
          <button
            type="button"
            onClick={async () => {
              onClose();
              if (await persist()) {
                await openProject(blank());
                await refreshDrafts();
                note("Started a new blank post.");
              }
            }}
          >
            <strong>Blank canvas</strong>
            <small>Start fresh on an empty slide</small>
          </button>
          {handle && posts.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                onClose();
                if (await persist()) {
                  const url = inviteLink(location.origin + "/w/" + handle);
                  const recap = buildRecapCarousel(posts, handle, url, height, uid);
                  await openProject({ ...blank(), ...recap });
                  await refreshDrafts();
                  note(`Built ${recap.count}-slide wall recap!`);
                }
              }}
            >
              <strong>Wall recap</strong>
              <small>Multi-slide carousel from your wall</small>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenYearly();
            }}
          >
            <strong>Yearly dump</strong>
            <small>12-month timeline or grid collage</small>
          </button>
          {handle && (
            <button
              type="button"
              onClick={async () => {
                onClose();
                if (await persist()) {
                  const url = inviteLink(location.origin + "/w/" + handle);
                  await openProject({
                    ...blank(),
                    ...buildStoryPreset("Invite", {
                      posts,
                      initialPost,
                      handle,
                      inviteUrl: url,
                      makeId: uid,
                    }),
                  });
                  await refreshDrafts();
                  note("Loaded Invite Story.");
                }
              }}
            >
              <strong>Invite Story</strong>
              <small>9:16 QR card for your guest link</small>
            </button>
          )}
          {STORY_PRESETS.filter((p) => {
            if (p === "Invite") return false;
            if (p === "Recap") return Boolean(handle && posts.length > 0);
            if (p === "Reply") return Boolean(initialPost);
            return true;
          }).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={async () => {
                onClose();
                if (await persist()) {
                  const url = handle ? inviteLink(location.origin + "/w/" + handle) : "";
                  await openProject({
                    ...blank(),
                    ...buildStoryPreset(preset, {
                      posts,
                      initialPost,
                      handle: handle || "poster",
                      inviteUrl: url,
                      makeId: uid,
                    }),
                  });
                  await refreshDrafts();
                  note(`Loaded ${preset} Story.`);
                }
              }}
            >
              <strong>{preset} Story</strong>
              <small>9:16 ready-made layout</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
