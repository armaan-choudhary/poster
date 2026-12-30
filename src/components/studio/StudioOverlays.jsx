import React from "react";
import NewPostChooser from "./NewPostChooser";
import IgPreviewModal from "../IgPreviewModal";
import YearlyDumpModal from "../YearlyDumpModal";
import LayerActionSheet from "./LayerActionSheet";
import Cutout from "../Cutout";
import { uid } from "./studioHelpers";
import { buildCaption } from "../../lib/postStudioExtras.mjs";
import { inviteLink } from "../../lib/links.mjs";
import { clamp, pageOf } from "../../lib/postProject.mjs";
import { setLayersHidden, setLayersLocked } from "../../lib/studioLayers.mjs";

export default function StudioOverlays({
  chooserOpen,
  setChooserOpen,
  setYearlyOpen,
  igPreview,
  setIgPreview,
  yearlyOpen,
  posts,
  handle,
  initialPost,
  height,
  persist,
  openProject,
  refreshDrafts,
  note,
  project,
  captionDraft,
  layers,
  edit,
  navigate,
  status,
  busy,
  progress,
  saved,
  sheetLayer,
  sheetTriggerRef,
  setSheetLayerId,
  choose,
  show,
  insert,
  count,
  independent,
  reorder,
  deleteLayer,
  cut,
  cutout,
  run,
  addImage,
}) {
  return (
    <>
      {chooserOpen && (
        <NewPostChooser
          posts={posts}
          handle={handle}
          initialPost={initialPost}
          height={height}
          persist={persist}
          openProject={openProject}
          refreshDrafts={refreshDrafts}
          note={note}
          onClose={() => setChooserOpen(false)}
          onOpenYearly={() => setYearlyOpen(true)}
        />
      )}
      {igPreview && (
        <IgPreviewModal
          project={project}
          handle={handle}
          caption={captionDraft || buildCaption(project, posts, handle).caption}
          onClose={() => setIgPreview(false)}
        />
      )}
      {yearlyOpen && (
        <YearlyDumpModal
          posts={posts}
          handle={handle || ""}
          inviteUrl={handle ? inviteLink(location.origin + "/w/" + handle) : ""}
          height={height}
          onClose={() => setYearlyOpen(false)}
          onCreate={(draft) => {
            setYearlyOpen(false);
            if (
              layers.length > 0 &&
              !project.demo &&
              !window.confirm(
                "Replace your current draft with this yearly dump timeline? (You can Undo afterward.)",
              )
            )
              return;
            edit(draft);
            navigate(0);
            note(`Created ${draft.count}-slide ${draft.name}! Drop photos onto any month.`);
          }}
        />
      )}
      {(status || busy || saved.startsWith("Save failed")) && (
        <div role="status" className="ps-notice">
          {busy ? progress || "Working…" : status || saved}
        </div>
      )}
      {sheetLayer && (
        <LayerActionSheet
          layer={sheetLayer}
          canBringForward={layers.indexOf(sheetLayer) < layers.length - 1}
          canSendBackward={layers.indexOf(sheetLayer) > 0}
          returnFocusRef={sheetTriggerRef}
          onClose={() => setSheetLayerId(null)}
          onEdit={() => {
            choose(sheetLayer.id);
            show("Edit");
          }}
          onDuplicate={() => {
            const copyPage = sheetLayer.page ?? pageOf(sheetLayer.x, count);
            const left = copyPage * 1080;
            insert({
              ...sheetLayer,
              id: uid(),
              locked: false,
              x: clamp(
                sheetLayer.x + 40,
                left + 1,
                independent ? left + 1079 : count * 1080 - 1,
              ),
              y: clamp(sheetLayer.y + 40, 0, height),
              page: independent ? copyPage : undefined,
            });
          }}
          onBringForward={() => reorder(1, sheetLayer)}
          onSendBackward={() => reorder(-1, sheetLayer)}
          onToggleLock={() =>
            edit({
              layers: setLayersLocked(layers, [sheetLayer.id], !sheetLayer.locked),
            })
          }
          onToggleHide={() =>
            edit({
              layers: setLayersHidden(layers, [sheetLayer.id], !sheetLayer.hidden),
            })
          }
          onDelete={() => deleteLayer(sheetLayer)}
        />
      )}
      {cut && (
        <Cutout
          src={cut}
          onClose={() => cutout(null)}
          onAdd={(src) => {
            cutout(null);
            run(() => addImage(src, "sticker", true));
          }}
        />
      )}
    </>
  );
}
