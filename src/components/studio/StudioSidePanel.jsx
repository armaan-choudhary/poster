import React from "react";
import SheetGrip from "../SheetGrip";
import StudioThreads from "../StudioThreads";
import TextPanel from "./TextPanel";
import LayersPanel from "./LayersPanel";
import DraftsPanel from "./DraftsPanel";
import DrawPanel from "./DrawPanel";
import StickersPanel from "./StickersPanel";
import PhotosPanel from "./PhotosPanel";
import DesignPanel from "./DesignPanel";
import EditPanel from "./EditPanel";
import { CopiedStyleBar, MultiSelectBar } from "./StudioPanelBars";
import { uid } from "./studioHelpers";
import {
  deleteDraft,
  duplicateDraft,
  removeStickerFromLibrary,
} from "../../lib/postDrafts";
import {
  applyTextStyle,
  deleteTextStyle,
  saveTextStyle,
} from "../../lib/studioText.mjs";
import {
  reorderLayers,
  setLayersHidden,
  setLayersLocked,
} from "../../lib/studioLayers.mjs";
import { copyLayerStyle } from "../../lib/studioStyles.mjs";
import { autoLayoutSlidePhotos, distributeAllPhotosIntoSlides, scatterRandomStickers } from "../../lib/studioPhoto.mjs";
import { restoreSnapshot } from "../../lib/postStudioExtras.mjs";
import { clamp, pageOf } from "../../lib/postProject.mjs";

export default function StudioSidePanel({
  tab,
  panel,
  resizePanel,
  count,
  height,
  multiIds,
  layers,
  selected,
  alignRef,
  safeZone,
  edit,
  show,
  setEditTab,
  setMultiIds,
  select,
  copiedStyle,
  styleScope,
  setStyleScope,
  page,
  note,
  setCopiedStyle,
  project,
  filteredDrafts,
  draftSearch,
  setDraftSearch,
  setChooserOpen,
  saveSnapshot,
  go,
  openProject,
  importFileRef,
  scope,
  refreshDrafts,
  setProject,
  blankProject,
  effectiveBg,
  paperOverrideCount,
  hasPerSlideBg,
  previewPhotos,
  designTab,
  setDesignTab,
  pack,
  variant,
  vary,
  templatePrefs,
  setTemplatePrefs,
  vibes,
  setVibes,
  extractedPalette,
  setExtractedPalette,
  stack,
  backdropFileRef,
  openFile,
  tryTemplate,
  saveStack,
  toggleBackdrop,
  patchBackdrop,
  shiftBackdrop,
  photos,
  handle,
  posts,
  filteredPosts,
  inboxFilter,
  setInboxFilter,
  panoSlices,
  setPanoSlices,
  cameraInputRef,
  arrange,
  panoFileRef,
  insert,
  run,
  addImage,
  inbox,
  inboxPhotoOnly,
  fontList,
  active,
  savedTextStyles,
  setSavedTextStyles,
  allCustomStickers,
  setSharedStickers,
  drawing,
  setDrawing,
  threads,
  choose,
  navigate,
  deleteLayer,
  independent,
  activeEditTab,
  activeIdx,
  setSafeZone,
  setAlignRef,
  snapSettings,
  updateSnapSettings,
  textAreaRef,
  patch,
  cutout,
  duplicateActive,
  sendTo,
  reorder,
  enterCropMode,
  fitTextLayerNow,
  measureLayerText,
  paletteTarget,
  setPaletteTarget,
  paletteCacheRef,
  setSnapGuide,
  flashHud,
}) {
  return (
    <aside className="ps-panel" key={tab}>
      <SheetGrip
        expanded={panel === "large"}
        expand={(v) => resizePanel(v ? "large" : "normal")}
        collapse={() => resizePanel("closed")}
      />
      <div className="ps-heading">
        <strong>{tab}</strong>
        <small>
          {count} × 1080 × {height}
        </small>
      </div>
      {multiIds.length > 1 && (
        <MultiSelectBar
          multiIds={multiIds}
          layers={layers}
          selected={selected}
          alignRef={alignRef}
          safeZone={safeZone}
          height={height}
          count={count}
          edit={edit}
          show={show}
          setEditTab={setEditTab}
          setMultiIds={setMultiIds}
          select={select}
        />
      )}

      {copiedStyle && (
        <CopiedStyleBar
          copiedStyle={copiedStyle}
          styleScope={styleScope}
          setStyleScope={setStyleScope}
          multiIds={multiIds}
          selected={selected}
          layers={layers}
          page={page}
          count={count}
          edit={edit}
          note={note}
          setCopiedStyle={setCopiedStyle}
        />
      )}

      {tab === "Drafts" && (
        <DraftsPanel
          project={project}
          filteredDrafts={filteredDrafts}
          draftSearch={draftSearch}
          onDraftSearch={setDraftSearch}
          onTitleChange={(value) => edit({ name: value }, "draftName")}
          onNewPost={() => setChooserOpen(true)}
          onSaveSnapshot={saveSnapshot}
          onRestoreSnapshot={(s) => {
            edit(restoreSnapshot(project, s));
            go(0);
            select(null);
            note(`Restored "${s.name}".`);
          }}
          onDeleteSnapshot={(id) =>
            edit({
              snapshots: (project.snapshots || []).filter((x) => x.id !== id),
            })
          }
          onImportJson={() => importFileRef.current.click()}
          onOpenProject={openProject}
          onDuplicateDraft={async (d) => {
            const copy = await duplicateDraft(scope, d.id === project.id ? project : d);
            await refreshDrafts();
            note(`Duplicated as "${copy.name}".`);
          }}
          onDeleteDraft={async (d) => {
            if (!window.confirm(`Delete draft "${d.name || "Untitled"}"?`)) return;
            await deleteDraft(d.id);
            const remaining = await refreshDrafts();
            if (d.id === project.id) {
              setProject(remaining[0] || blankProject());
              go(0);
              select(null);
            }
            note("Draft deleted.");
          }}
        />
      )}

      {tab === "Design" && (
        <DesignPanel
          project={project}
          page={page}
          effectiveBg={effectiveBg}
          paperOverrideCount={paperOverrideCount}
          hasPerSlideBg={hasPerSlideBg}
          previewPhotos={previewPhotos}
          designTab={designTab}
          onDesignTabChange={setDesignTab}
          pack={pack}
          variant={variant}
          vary={vary}
          templatePrefs={templatePrefs}
          setTemplatePrefs={setTemplatePrefs}
          vibes={vibes}
          setVibes={setVibes}
          extractedPalette={extractedPalette}
          stack={stack}
          backdropFileRef={backdropFileRef}
          edit={edit}
          note={note}
          select={select}
          openFile={openFile}
          tryTemplate={tryTemplate}
          saveStack={saveStack}
          toggleBackdrop={toggleBackdrop}
          patchBackdrop={patchBackdrop}
          shiftBackdrop={shiftBackdrop}
        />
      )}

      {tab === "Photos" && (
        <PhotosPanel
          photos={photos}
          layers={layers}
          height={height}
          page={page}
          count={count}
          handle={handle}
          posts={posts}
          filteredPosts={filteredPosts}
          inboxFilter={inboxFilter}
          onSetInboxFilter={setInboxFilter}
          pack={pack}
          variant={variant}
          panoSlices={panoSlices}
          onSetPanoSlices={setPanoSlices}
          onUpload={() => openFile("photos")}
          onCamera={() => cameraInputRef.current.click()}
          onAutoLayout={() => {
            const res = autoLayoutSlidePhotos(layers, {
              slideIndex: page,
              count,
              height,
              seed: Date.now() ^ Math.floor(Math.random() * 0xffffffff),
            });
            if (res.moved > 0) {
              edit({ layers: res.layers });
              note(`Randomised ${res.moved} photo${res.moved === 1 ? "" : "s"} on slide ${page + 1}.`);
            }
          }}
          onRandomStickers={() => {
            const res = scatterRandomStickers(layers, {
              slideIndex: page,
              count,
              height,
              independent,
              amount: 4,
              seed: Date.now() ^ Math.floor(Math.random() * 0xffffffff),
              makeId: uid,
            });
            edit({ layers: res.layers });
            note(`Added ${res.added.length} random tapes & stickers.`);
          }}
          onShuffleGrid={(perSlide) => {
            const res = distributeAllPhotosIntoSlides(layers, {
              perSlide,
              height,
              independent,
              seed: Date.now() ^ Math.floor(Math.random() * 0xffffffff),
            });
            if (res.moved > 0) {
              edit({ layers: res.layers, count: res.count });
              navigate(0);
              note(`Arranged ${res.moved} photo${res.moved === 1 ? "" : "s"} across ${res.slidesUsed} slide${res.slidesUsed === 1 ? "" : "s"} (${perSlide}/slide).`);
            }
          }}
          onPhotoDump={(res, meta) => {
            const normalizedAdded = independent
              ? res.layers.map((l) => ({ ...l, page: pageOf(l.x, res.count) }))
              : res.layers;
            edit({
              layers: [...layers, ...normalizedAdded],
              count: Math.max(count, res.count),
            });
            note(
              meta.mode === "grid"
                ? `Dumped ${meta.total} photo${meta.total === 1 ? "" : "s"} across ${res.slidesUsed} slide${res.slidesUsed === 1 ? "" : "s"}!`
                : `Dumped ${meta.total} photo${meta.total === 1 ? "" : "s"} onto slide ${page + 1}!`,
            );
          }}
          onOpenPano={() => panoFileRef.current.click()}
          onInsert={insert}
          onRun={run}
          onAddImage={addImage}
          onInbox={inbox}
          onInboxPhotoOnly={inboxPhotoOnly}
          onNote={note}
        />
      )}

      {tab === "Text" && (
        <TextPanel
          fontList={fontList}
          effectiveBg={effectiveBg}
          activeTextLayer={active?.type === "text" && !active.locked ? active : null}
          savedStyles={savedTextStyles}
          onSaveStyle={(captured) => {
            setSavedTextStyles((prev) => saveTextStyle(prev, captured));
            note(`Saved style "${captured.name}".`);
          }}
          onDeleteStyle={(id) => {
            setSavedTextStyles((prev) => deleteTextStyle(prev, id));
            note("Deleted saved style.");
          }}
          onApplyPreset={(preset) => {
            if (!active || active.type !== "text") return;
            edit({
              layers: layers.map((l) =>
                l.id === active.id ? applyTextStyle(l, preset) : l,
              ),
            });
            note(`Applied "${preset.name}".`);
          }}
          onInsertPreset={(preset) =>
            insert({
              type: "text",
              ...preset,
              text: preset.sample || "Your words",
            })
          }
          onInsertFont={(font, extra) =>
            insert({
              type: "text",
              font,
              text: "Your words",
              w: 740,
              h: 140,
              ...extra,
            })
          }
        />
      )}

      {tab === "Stickers" && (
        <StickersPanel
          customStickers={allCustomStickers}
          onMakeSticker={() => openFile("cut")}
          onUploadPng={() => openFile("sticker")}
          onRandomStickers={() => {
            const res = scatterRandomStickers(layers, {
              slideIndex: page,
              count,
              height,
              independent,
              amount: 4,
              seed: Date.now() ^ Math.floor(Math.random() * 0xffffffff),
              makeId: uid,
            });
            edit({ layers: res.layers });
            note(`Added ${res.added.length} random tapes & stickers.`);
          }}
          onAddStickerImage={(src) => run(() => addImage(src, "sticker"))}
          onRemoveCustom={async (item) => {
            if (item.id) await removeStickerFromLibrary(item.id);
            setSharedStickers((prev) => prev.filter((s) => s.src !== item.src));
            edit({
              custom: (project.custom || []).filter((x) => x !== item.src),
            });
          }}
          onInsert={insert}
        />
      )}

      {tab === "Draw" && (
        <DrawPanel
          project={project}
          drawing={drawing}
          setDrawing={setDrawing}
          effectiveBg={effectiveBg}
          onAddDrawing={() =>
            run(async () => {
              await addImage(drawing.src, "sticker", true);
              setDrawing({});
            })
          }
          onAddVectorDrawing={(strokes) => {
            insert({
              type: "drawing",
              w: 680,
              h: 680,
              strokes,
              name: "Drawing",
            });
            note("Added editable drawing layer.");
          }}
        />
      )}

      {tab === "Threads" && <StudioThreads model={threads} />}

      {tab === "Layers" && (
        <LayersPanel
          layers={layers}
          count={count}
          page={page}
          selected={selected}
          multiIds={multiIds}
          onSelect={choose}
          onSetMultiIds={setMultiIds}
          onNavigate={navigate}
          onToggleHidden={(l) => edit({ layers: setLayersHidden(layers, [l.id], !l.hidden) })}
          onToggleLocked={(l) => edit({ layers: setLayersLocked(layers, [l.id], !l.locked) })}
          onBatchHidden={(ids, hidden) => edit({ layers: setLayersHidden(layers, ids, hidden) })}
          onBatchLocked={(ids, locked) => edit({ layers: setLayersLocked(layers, ids, locked) })}
          onDelete={(l) => deleteLayer(l)}
          onDuplicate={(l) => {
            const copyPage = l.page ?? pageOf(l.x, count);
            const left = copyPage * 1080;
            insert({
              ...l,
              id: uid(),
              locked: false,
              x: clamp(l.x + 40, left + 1, independent ? left + 1079 : count * 1080 - 1),
              y: clamp(l.y + 40, 0, height),
              page: independent ? copyPage : undefined,
            });
          }}
          onRename={(id, name) =>
            edit({
              layers: layers.map((o) => (o.id === id ? { ...o, name } : o)),
            })
          }
          onReorder={(fromIdx, toIdx) =>
            edit({ layers: reorderLayers(layers, fromIdx, toIdx) })
          }
        />
      )}

      {tab === "Edit" && active && (
        <EditPanel
          active={active}
          activeEditTab={activeEditTab}
          activeIdx={activeIdx}
          layers={layers}
          count={count}
          height={height}
          page={page}
          independent={independent}
          project={project}
          multiIds={multiIds}
          safeZone={safeZone}
          setSafeZone={setSafeZone}
          alignRef={alignRef}
          setAlignRef={setAlignRef}
          snapSettings={snapSettings}
          updateSnapSettings={updateSnapSettings}
          fontList={fontList}
          textAreaRef={textAreaRef}
          show={show}
          setEditTab={setEditTab}
          edit={edit}
          set={setProject}
          patch={patch}
          note={note}
          openFile={openFile}
          cutout={cutout}
          run={run}
          duplicateActive={duplicateActive}
          deleteLayer={deleteLayer}
          reorder={reorder}
          sendTo={sendTo}
          navigate={navigate}
          select={select}
          enterCropMode={enterCropMode}
          fitTextLayerNow={fitTextLayerNow}
          measureLayerText={measureLayerText}
          extractedPalette={extractedPalette}
          setExtractedPalette={setExtractedPalette}
          paletteTarget={paletteTarget}
          setPaletteTarget={setPaletteTarget}
          paletteCacheRef={paletteCacheRef}
          setSnapGuide={setSnapGuide}
          flashHud={flashHud}
          onCopyStyle={() => {
            const clip = copyLayerStyle(active);
            setCopiedStyle(clip);
            note(`Copied ${active.type} style.`);
          }}
        />
      )}
    </aside>
  );
}
