import React from "react";
import { readPhoto, uid } from "./studioHelpers";
import { splitPanorama } from "../../lib/postExtras";
import { parseProject } from "../../lib/postStudioExtras.mjs";

export default function StudioFileInputs({
  fileRef,
  cameraInputRef,
  backdropFileRef,
  panoFileRef,
  importFileRef,
  upload,
  uploadBackdrop,
  run,
  handleFiles,
  panoSlices,
  height,
  edit,
  count,
  layers,
  navigate,
  note,
  openProject,
  persist,
  refreshDrafts,
}) {
  return (
    <>
      <input type="file" ref={fileRef} hidden accept="image/*" onChange={upload} />
      <input
        type="file"
        ref={cameraInputRef}
        hidden
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length) run(() => handleFiles(files, "photos"));
        }}
      />
      <input
        type="file"
        ref={backdropFileRef}
        hidden
        accept="image/*"
        onChange={uploadBackdrop}
      />
      <input
        type="file"
        ref={panoFileRef}
        hidden
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          run(async () => {
            const src = await readPhoto(f);
            const sliced = await splitPanorama(src, panoSlices, height, uid);
            edit({
              count: Math.max(count, panoSlices),
              independent: false,
              layers: [...sliced, ...layers],
            });
            navigate(0);
            note(`Split panorama across ${panoSlices} seamless slides!`);
          });
        }}
      />
      <input
        type="file"
        ref={importFileRef}
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          run(async () => {
            const txt = await f.text();
            const imported = parseProject(txt);
            await openProject(imported);
            await persist(imported);
            await refreshDrafts();
            note(`Imported "${imported.name}".`);
          });
        }}
      />
    </>
  );
}
