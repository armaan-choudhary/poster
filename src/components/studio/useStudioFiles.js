import { clamp, hit, pageOf } from "../../lib/postProject.mjs";
import { replacePhotoLayer } from "../../lib/studioPhoto.mjs";
import { saveStickerToLibrary } from "../../lib/postDrafts";
import { loadImage, paint } from "../../lib/art";
import { readPhoto, uid } from "./studioHelpers";

export default function useStudioFiles({
  project,
  height,
  count,
  independent,
  page,
  active,
  layers,
  photos,
  pack,
  stack,
  scope,
  actionRef,
  setSharedStickers,
  edit,
  insert,
  saveStack,
  arrange,
  run,
  cutout,
  select,
  show,
  note,
}) {
  async function addImage(src, type = "photo", custom = false, pos = null) {
    const img = await loadImage(src);
    const s = Math.min(
      820 / img.width,
      (height * 0.75) / img.height,
      type === "sticker" ? 480 / Math.max(img.width, img.height) : Infinity,
    );
    let nextCustom = project.custom || [];
    if (custom) {
      const item = await saveStickerToLibrary(scope, src);
      setSharedStickers((prev) => [item, ...prev.filter((x) => x.src !== src)]);
      nextCustom = [src, ...nextCustom.filter((x) => x !== src)].slice(0, 24);
    }
    const extraPos = pos
      ? {
          x: clamp(pos.x, 1, count * 1080 - 1),
          y: clamp(pos.y, 0, height),
          page: independent ? pageOf(pos.x, count) : undefined,
        }
      : {};
    insert(
      { type, src, w: img.width * s, h: img.height * s, ...extraPos },
      custom ? { custom: nextCustom } : {},
    );
  }

  async function handleFiles(rawFiles, kind = "photos", dropPos = null) {
    const files = Array.from(rawFiles || []).filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name));
    if (!files.length) return;
    if (files.length > 40) throw Error("Choose up to 40 photos at once.");
    const images = [];
    let skipped = 0;
    for (const f of files) {
      try {
        images.push(await readPhoto(f));
      } catch (err) {
        skipped++;
        if (files.length === 1) throw err;
      }
    }
    if (!images.length) throw Error("Could not read those images. Try JPEG or PNG.");
    if (kind === "backdrop") {
      const id = "Custom:" + uid().slice(0, 6);
      saveStack([...stack, { id, src: images[0], opacity: 100, blur: 0, brightness: 100 }]);
      return note("Custom backdrop added.");
    }
    if (kind === "cut") return cutout(images[0]);
    if (kind === "sticker") return addImage(images[0], "sticker", true, dropPos);
    if (kind === "replace") {
      if (!active || active.type !== "photo") return;
      edit({
        layers: layers.map((l) =>
          l.id === active.id ? replacePhotoLayer(l, images[0]) : l,
        ),
      });
      note("Photo replaced · crop reset");
      return;
    }
    if (
      !dropPos &&
      (project.demo ||
        (layers.some((l) => l.example) && !photos.length) ||
        (!layers.length && images.length > 1))
    ) {
      arrange(pack, images);
      if (skipped) note(`Added ${images.length} photos (${skipped} skipped).`);
      return;
    }
    if (images.length === 1) {
      // If dropped directly over an empty photo slot (e.g. Yearly Dump), fill it in place.
      if (dropPos) {
        const emptySlot = [...layers]
          .reverse()
          .find(
            (o) =>
              o.type === "photo" &&
              !o.src &&
              !o.hidden &&
              !o.locked &&
              (o.page == null || o.page === pageOf(dropPos.x, count)) &&
              hit(o, dropPos.x, dropPos.y),
          );
        if (emptySlot) {
          edit({
            layers: layers.map((o) =>
              o.id === emptySlot.id
                ? { ...o, src: images[0], example: false, zoom: 1, panX: 0, panY: 0, cropRotate: 0 }
                : o,
            ),
          });
          select(emptySlot.id);
          note("Photo placed in frame!");
          return;
        }
      }
      await addImage(images[0], "photo", false, dropPos);
      return;
    }
    const basePage = dropPos ? pageOf(dropPos.x, count) : page;
    const added = images.map((src, i) => {
      const k = (basePage + i) % count;
      const dx = (Math.floor(i / count) % 5) * 44;
      const dy = ((Math.floor(i / count) % 5) - 2) * 36;
      return {
        id: uid(),
        type: "photo",
        src,
        w: 640,
        h: Math.min(720, height * 0.8),
        angle: 0,
        x: dropPos && i === 0 ? clamp(dropPos.x, 1, count * 1080 - 1) : k * 1080 + 440 + dx,
        y: dropPos && i === 0 ? clamp(dropPos.y, 0, height) : height / 2 + dy,
        page: independent ? k : undefined,
      };
    });
    edit({ layers: [...layers, ...added] });
    select(null);
    show("Photos");
    note(
      skipped
        ? `Added ${images.length} photos (${skipped} skipped). Use Auto layout to arrange.`
        : "Use Auto layout to arrange all photos.",
    );
  }

  function upload(e) {
    const files = Array.from(e.target.files || []);
    const kind = actionRef.current;
    e.target.value = "";
    if (!files.length) return;
    run(() => handleFiles(files, kind));
  }

  function uploadBackdrop(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    run(() => handleFiles(files, "backdrop"));
  }

  async function inbox(p) {
    const c = document.createElement("canvas");
    await paint(c, p);
    await addImage(c.toDataURL("image/png"));
  }

  async function inboxPhotoOnly(p) {
    const img = await loadImage(p.src);
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d").drawImage(img, 0, 0);
    const isPng = /^data:image\/png/i.test(p.src) || /\.png(\?|$)/i.test(p.src);
    try {
      await addImage(c.toDataURL(isPng ? "image/png" : "image/jpeg", 0.94));
    } catch {
      // Cross-origin fallback: insert original src directly.
      await addImage(p.src);
    }
  }

  return { addImage, handleFiles, upload, uploadBackdrop, inbox, inboxPhotoOnly };
}
