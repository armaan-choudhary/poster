import React from "react";
import { serializeProject } from "../../lib/postStudioExtras.mjs";
import { Fold } from "./StudioControls";
import Preview from "./StudioPreview";
import { relativeTime } from "./studioHelpers";

export default function DraftsPanel({
  project,
  filteredDrafts,
  draftSearch,
  onDraftSearch,
  onTitleChange,
  onNewPost,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportJson,
  onOpenProject,
  onDuplicateDraft,
  onDeleteDraft,
}) {
  function exportJson() {
    const blob = new Blob([serializeProject(project)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${(project.name || "poster").toLowerCase().replace(/[^a-z0-9]+/g, "-") || "poster"}.poster.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  }

  return (
    <>
      <input
        aria-label="Draft name"
        placeholder="Post title…"
        value={project.name}
        onChange={(e) => onTitleChange(e.target.value)}
        maxLength={60}
      />
      <button className="ps-cta" onClick={onNewPost}>
        + New post
      </button>
      <Fold title="Snapshots" badge={project.snapshots?.length || ""}>
        <div className="ps-snapshots">
          <div className="ps-row">
            <small>Save a checkpoint before big edits.</small>
            <div className="ps-space" />
            <button onClick={onSaveSnapshot}>+ Save</button>
          </div>
          {(project.snapshots || []).map((s) => (
            <div className="ps-snap-row" key={s.id}>
              <button onClick={() => onRestoreSnapshot(s)}>
                {s.name} · {relativeTime(s.at)}
              </button>
              <button
                className="ps-mini-btn is-danger"
                aria-label="Delete snapshot"
                onClick={() => onDeleteSnapshot(s.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </Fold>
      <Fold title="Backup (.poster.json)">
        <div className="ps-row">
          <button
            onClick={() => {
              exportJson();
            }}
          >
            Export JSON
          </button>
          <button onClick={onImportJson}>Import JSON</button>
        </div>
      </Fold>
      <input
        aria-label="Search drafts"
        placeholder="Search drafts…"
        value={draftSearch}
        onChange={(e) => onDraftSearch(e.target.value)}
      />
      <small>Autosaved in this browser. Clearing site data removes drafts.</small>
      {!filteredDrafts.length && (
        <small>{draftSearch ? "No matching drafts." : "No saved drafts yet."}</small>
      )}
      {filteredDrafts.map((d) => (
        <div className="ps-draft-row" key={d.id}>
          <button
            className="ps-draft"
            aria-current={d.id === project.id ? "true" : undefined}
            onClick={() => onOpenProject(d.id === project.id ? project : d)}
          >
            <Preview project={d} width={100} />
            <span className="ps-draft-meta">
              <strong>{d.name || "Untitled"}</strong>
              <small>
                {d.count} slide{d.count === 1 ? "" : "s"}
                {d.modified ? " · " + relativeTime(d.modified) : ""}
              </small>
            </span>
          </button>
          <button
            className="ps-mini-btn"
            aria-label={"Duplicate " + (d.name || "draft")}
            title="Duplicate draft"
            onClick={() => onDuplicateDraft(d)}
          >
            ⧉
          </button>
          <button
            className="ps-mini-btn is-danger"
            aria-label={"Delete " + (d.name || "draft")}
            title="Delete draft"
            onClick={() => onDeleteDraft(d)}
          >
            ×
          </button>
        </div>
      ))}
    </>
  );
}
