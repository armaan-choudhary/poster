import ColorButton from "./ColorButton";
import { tiles } from "../lib/wallpaper";
import StudioThreads, { useThreads } from "./StudioThreads";
import { pruneThreads } from "../lib/studioThreads.mjs";
import SheetGrip from "./SheetGrip";
import { pair, transformLayer } from "../lib/studioGestures.mjs";
import StudioBar from "./StudioBar";
import PaperPicker from "./PaperPicker";
import Icon from "./Icon";
import {
  STUDIO_TOOL_SHORTCUTS,
  formatShortcutText,
  getDigitFromEvent,
  isEditableTarget,
  isHelpShortcut,
  isInteractiveTarget,
  isMacPlatform,
  isShortcutsDialogOpen,
  matchesKey,
  toAriaKeyShortcuts,
} from "../lib/shortcuts.mjs";
import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import {
  applyThemeStyle,
  compose,
  gradientPresets,
  loadTemplatePrefs,
  recordRecentTemplate,
  toggleFavoriteTemplate,
} from "../lib/postTemplates.mjs";
import {
  drawScrapPreview,
  exportSlides,
  measureTextBounds,
  photoFilters,
  renderSlide,
} from "../lib/postRender";
import {
  distributeLayers,
  formatDateStamp,
  groupLayers,
  moveLayerIndex,
  shuffleLook,
  ungroupLayers,
} from "../lib/postPhase3.mjs";
import {
  alignLayers,
  boundsOf,
  clampLayerDelta,
  distributeLayersAdvanced,
  loadSnapSettings,
  saveSnapSettings,
  snapMove,
  unionBounds,
} from "../lib/studioAlign.mjs";
import {
  applyStyleToScope,
  applyThemeStyleScoped,
  clearSlidePaperOverrides,
  copyLayerStyle,
  countSlidePaperOverrides,
  usePaperOnAllSlides,
} from "../lib/studioStyles.mjs";
import {
  deleteLayersById,
  reorderLayers,
  setLayersHidden,
  setLayersLocked,
} from "../lib/studioLayers.mjs";
import {
  applyTextStyle,
  computeAutoFitSize,
  deleteTextStyle,
  loadSavedTextStyles,
  saveTextStyle,
} from "../lib/studioText.mjs";
import {
  CORNER_PRESETS,
  applyPaletteTarget,
  clampCornerRadius,
  maxCornerRadius,
  paletteRoles,
  replacePhotoLayer,
  resolveCornerPreset,
} from "../lib/studioPhoto.mjs";
import {
  LONG_PRESS_MS,
  computeCanvasPinchZoom,
  dismissGestureHint,
  isGestureHintDismissed,
  shouldCancelLongPress,
} from "../lib/studioTouch.mjs";
import {
  Choice,
  Fold,
  ScrapIcon,
  Slider,
  SwatchRow,
} from "./studio/StudioControls";
import TextPanel from "./studio/TextPanel";
import TemplateBrowser from "./studio/TemplateBrowser";
import LayersPanel from "./studio/LayersPanel";
import LayerActionSheet from "./studio/LayerActionSheet";
import CropOverlay from "./studio/CropOverlay";
import AlignSnapControls from "./studio/AlignSnapControls";
import PostExportPopover from "./PostExportPopover";
import {
  applyVibePreset,
  autoSeamAccents,
  buildCaption,
  buildRecapCarousel,
  createVibePreset,
  findSpacingGuides,
  parseProject,
  serializeProject,
} from "../lib/postStudioExtras.mjs";
import { extractImagePalette, loadVibes, saveVibes, splitPanorama } from "../lib/postExtras";
import { inviteLink } from "../lib/links.mjs";
import IgPreviewModal from "./IgPreviewModal";
import YearlyDumpModal from "./YearlyDumpModal";
import { randomizeYearlyDump } from "../lib/yearlyDump.mjs";
import { STORY_PRESETS, buildStoryPreset } from "../lib/storyPresets.mjs";
import {
  MAX_SLIDES,
  alignLayer,
  backdropStack,
  changeMode,
  clamp,
  contrastInk,
  duplicateSlide,
  hit,
  isDarkColor,
  moveSlide,
  pageOf,
  ratios,
  removeSlide,
  resizePost,
  safeInsets,
  samePreview,
  slideBgOf,
  snapAngle,
  toSingleMode,
} from "../lib/postProject.mjs";
import {
  deleteDraft,
  drafts,
  duplicateDraft,
  loadStickerLibrary,
  removeStickerFromLibrary,
  saveStickerToLibrary,
} from "../lib/postDrafts";
import { sceneUrls } from "../lib/city";
import { paint, loadImage } from "../lib/art";
import { StickerPicker } from "./Sticker";
import Cutout from "./Cutout";
import Doodle from "./Doodle";
import "../styles/postStudio.css";

const uid = () => crypto.randomUUID();
const sample = [sceneUrls.Rain, sceneUrls.Sunset, sceneUrls.Train];
const fontList = [
  "Pixelify Sans",
  "Georgia",
  "Arial",
  "monospace",
  "cursive",
  "Impact",
];
const blank = () => ({
  id: uid(),
  name: "Untitled post",
  bg: "#f6ead6",
  height: 1080,
  count: 1,
  layers: [],
  independent: false,
  custom: [],
});
function starter() {
  const initial = compose("Scrapbook", sample, 1080, 1, false);
  return {
    ...blank(),
    ...initial,
    layers: initial.layers.map((l) => ({ ...l, example: l.type === "photo" })),
    demo: true,
  };
}
const pages = (n) => Array.from({ length: n }, (_, i) => i);
const tools = [
  "Design",
  "Photos",
  "Text",
  "Stickers",
  "Draw",
  "Threads",
  "Layers",
];
const scrapSizes = {
  Tape: [390, 110],
  Ticket: [440, 208],
  Stamp: [230, 270],
  Paper: [490, 375],
  Arrow: [360, 155],
  Star: [240, 240],
};

function relativeTime(ts) {
  if (!ts) return "";
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

async function readPhoto(file) {
  if (/heic|heif/i.test(file.type || file.name)) {
    throw new Error("HEIC photos aren't supported here. Export as JPEG or PNG first.");
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      s = Math.min(1, 2160 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    if (file.type === "image/png") return c.toDataURL("image/png");
    const webp = c.toDataURL("image/webp", 0.92);
    // Avoid huge uncompressed PNG fallback on browsers lacking WebP encoding.
    if (webp.startsWith("data:image/webp")) return webp;
    return c.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const Preview = React.memo(function Preview({ project, index = 0, width = 200 }) {
  const ref = useRef();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current;
      if (!canvas) return;
      renderSlide(canvas, project, index, width, signal)
        .then(() => {
          if (!signal.aborted) {
            canvas.setAttribute("aria-label", `Slide ${index + 1} preview`);
          }
        })
        .catch(() => {
          if (!signal.aborted) canvas.setAttribute("aria-label", "Preview unavailable");
        });
    });
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, [project, index, width]);
  return <canvas ref={ref} style={{ aspectRatio: 1080 / project.height }} />;
}, samePreview);

export default function PostStudio({
  posts = [],
  handle,
  close,
  ref,
  visible,
  onPinToWall,
  initialStoryPreset = null,
  initialPost = null,
  globalTrack = null,
  onOpenAudio = null,
  onOpenShortcuts = null,
}) {
  const mac = isMacPlatform();
  const scope = handle ? "wall:" + handle : "standalone";
  const area = useRef(),
    track = useRef(),
    file = useRef(),
    cameraInput = useRef(),
    backdropFile = useRef(),
    panoFile = useRef(),
    importFile = useRef(),
    action = useRef(),
    drag = useRef(),
    trashRef = useRef(),
    textAreaRef = useRef(),
    pageStripRef = useRef(),
    hudTimer = useRef(null),
    lastTap = useRef({ time: 0, id: null }),
    history = useRef({ past: [], future: [], key: null, time: 0 }),
    projectRef = useRef(null),
    saveTimer = useRef(null);
  const fingers = useRef(new Map());
  const canvasPinchRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const longPressStartRef = useRef(null);
  const suppressNextTapRef = useRef(false);
  const sheetTriggerRef = useRef(null);
  const paletteCacheRef = useRef(new Map());
  const wheelEdit = useRef(null);
  const projectMenuRef = useRef(null);
  const railTabRefs = useRef({});

  const [snapSettings, setSnapSettings] = useState(loadSnapSettings);
  const [alignRef, setAlignRef] = useState("bounds");
  const [savedTextStyles, setSavedTextStyles] = useState(loadSavedTextStyles);
  const [templatePrefs, setTemplatePrefs] = useState(loadTemplatePrefs);
  const [copiedStyle, setCopiedStyle] = useState(null);
  const [styleScope, setStyleScope] = useState("selected");
  const [paletteTarget, setPaletteTarget] = useState("paper");
  const [cropState, setCropState] = useState(null); // { layerId, before }
  const [sheetLayerId, setSheetLayerId] = useState(null);
  const [showGestureHint, setShowGestureHint] = useState(() => !isGestureHintDismissed());

  const [designTab, setDesignTab] = useState("Paper");
  const [panel, resizePanel] = useState("normal");
  const [pan, panning] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [project, set] = useState(() => {
    if (initialStoryPreset) {
      const url = handle ? inviteLink(location.origin + "/w/" + handle) : "";
      return {
        ...blank(),
        ...buildStoryPreset(initialStoryPreset, {
          posts,
          initialPost,
          handle: handle || "poster",
          inviteUrl: url,
          makeId: uid,
        }),
      };
    }
    return starter();
  }),
    [selected, select] = useState(null),
    [tool, setTool] = useState("Design"),
    [index, go] = useState(0),
    [pack, style] = useState("Scrapbook"),
    [variant, vary] = useState(0),
    [cut, cutout] = useState(null),
    [drawing, draw] = useState({}),
    [size, measure] = useState([640, 520]),
    [zoom, magnify] = useState(1),
    [status, note] = useState(""),
    [list, listing] = useState([]),
    [draftSearch, setDraftSearch] = useState(""),
    [inboxFilter, setInboxFilter] = useState("All"),
    [sharedStickers, setSharedStickers] = useState([]),
    [exportOpen, setExportOpen] = useState(false),
    [exportFmt, setExportFmt] = useState("png"),
    [exportScale, setExportScale] = useState(1),
    [exportCurrentOnly, setExportCurrentOnly] = useState(false),
    [safeZone, setSafeZone] = useState(false),
    [snapGuide, setSnapGuide] = useState({ lines: [], spacing: [], angle: null }),
    [hud, setHud] = useState(""),
    [overTrash, setOverTrash] = useState(false),
    [dropActive, setDropActive] = useState(false),
    [igPreview, setIgPreview] = useState(false),
    [yearlyOpen, setYearlyOpen] = useState(false),
    [inlineEdit, setInlineEdit] = useState(false),
    [vibes, setVibes] = useState(loadVibes),
    [extractedPalette, setExtractedPalette] = useState([]),
    [captionDraft, setCaptionDraft] = useState(""),
    [projectMenuOpen, setProjectMenuOpen] = useState(false),
    [chooserOpen, setChooserOpen] = useState(false),
    [focusCanvas, setFocusCanvas] = useState(false),
    [railCollapsed, setRailCollapsed] = useState(() => {
      try {
        return localStorage.getItem("poster:studio-rail") === "collapsed";
      } catch {
        return false;
      }
    }),
    [editTab, setEditTab] = useState("Style"),
    [multiIds, setMultiIds] = useState([]),
    [dragSlideIdx, setDragSlideIdx] = useState(null),
    [panoSlices, setPanoSlices] = useState(3),
    [busy, wait] = useState(false),
    [progress, setProgress] = useState(""),
    [loaded, ready] = useState(false),
    [saved, saving] = useState(""),
    [moving, move] = useState(false);

  projectRef.current = project;
  const { height, count, layers, bg, independent } = project;
  const active = layers.find((l) => l.id === selected);
  const page = clamp(index, 0, count - 1);
  const effectiveBg = slideBgOf(project, page);
  const width = Math.max(
    100,
    Math.floor(Math.min(size[0] - 36, ((size[1] - 32) * 1080) / height) * zoom),
  );
  const factor = width / 1080;
  const isPanning = pan || spacePan;

  const photos = useMemo(
    () =>
      layers
        .filter((l) => l.type === "photo" && l.src && !l.example)
        .map((l) => l.src),
    [layers],
  );
  const previewPhotos = photos.length ? photos : sample;

  const isCoarsePointer = useMemo(() => {
    try {
      return window.matchMedia?.("(pointer: coarse)").matches ?? false;
    } catch {
      return false;
    }
  }, []);

  const paperOverrideCount = countSlidePaperOverrides(project);
  const sheetLayer = sheetLayerId ? layers.find((l) => l.id === sheetLayerId) : null;
  const cropLayer = cropState ? layers.find((l) => l.id === cropState.layerId) : null;

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  }

  function clearGuides() {
    setSnapGuide({ lines: [], spacing: [], angle: null });
  }

  function updateSnapSettings(delta) {
    setSnapSettings((prev) => saveSnapSettings({ ...prev, ...delta }));
  }

  function measureLayerText(layer) {
    try {
      const c = document.createElement("canvas");
      const g = c.getContext("2d");
      return measureTextBounds(g, layer);
    } catch {
      return null;
    }
  }

  function fitTextLayerNow(target = active) {
    if (!target || target.type !== "text") return;
    const fitted = computeAutoFitSize(target, measureLayerText);
    if (!fitted) return;
    patch(fitted);
    flashHud(`${fitted.w} × ${fitted.h}`);
  }

  function enterCropMode() {
    if (!active || active.type !== "photo" || active.locked) return;
    clearGuides();
    clearLongPress();
    setInlineEdit(false);
    setCropState({ layerId: active.id, before: project });
    if (active.fit === "contain") {
      set({
        ...project,
        layers: layers.map((l) => (l.id === active.id ? { ...l, fit: "cover" } : l)),
      });
    }
  }

  function doneCropMode() {
    if (!cropState) return;
    remember(cropState.before);
    setCropState(null);
    note("Crop applied.");
  }

  function cancelCropMode() {
    if (!cropState) return;
    set(cropState.before);
    setCropState(null);
    note("Crop cancelled.");
  }

  function flashHud(text) {
    setHud(text);
    clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => {
      setHud("");
      setSnapGuide((g) => (g.angle != null ? { ...g, angle: null } : g));
    }, 700);
  }

  async function refreshDrafts() {
    try {
      const all = await drafts(scope);
      listing(all);
      return all;
    } catch {
      return [];
    }
  }

  useLayoutEffect(() => {
    const obs = new ResizeObserver(
      ([e]) =>
        e.contentRect.width &&
        measure([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(area.current);
    let live = true;
    Promise.all([
      drafts(scope).catch(() => null),
      loadStickerLibrary(scope).catch(() => []),
    ])
      .then(([all, lib]) => {
        if (!live) return;
        if (all === null) saving("Local storage unavailable");
        else {
          listing(all);
          if (all.length && !initialStoryPreset) set(all[0]);
        }
        setSharedStickers(lib);
      })
      .finally(() => {
        if (live) ready(true);
      });
    return () => {
      live = false;
      obs.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!loaded || moving || project.demo) return;
    saving("Saving…");
    let live = true;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(
      () =>
        drafts(scope, project)
          .then(() => {
            if (live) {
              saving("Saved locally");
              listing((prev) => {
                const entry = { ...project, scope, modified: Date.now() };
                const rest = prev.filter((d) => d.id !== project.id);
                return [entry, ...rest];
              });
            }
          })
          .catch(() => {
            if (live) saving("Save failed · export a copy");
          }),
      350,
    );
    return () => {
      live = false;
      clearTimeout(saveTimer.current);
    };
  }, [project, loaded, moving]);

  useEffect(() => {
    function onBeforeUnload() {
      const current = projectRef.current;
      if (loaded && current && !current.demo) {
        drafts(scope, current).catch(() => {});
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [loaded, scope]);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => note(""), 3800);
    return () => clearTimeout(t);
  }, [status]);

  useLayoutEffect(() => {
    if (area.current) area.current.scrollLeft = page * width;
  }, [width, count, visible]);

  // Keep active slide thumbnail scrolled into view.
  useEffect(() => {
    const strip = pageStripRef.current;
    const activeBtn = strip?.querySelector('[aria-current="true"]');
    activeBtn?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page, count]);

  // Paste image directly from clipboard.
  useEffect(() => {
    if (!visible) return;
    function onPaste(e) {
      if (
        isEditableTarget(e.target) ||
        cut ||
        busy ||
        igPreview ||
        yearlyOpen ||
        chooserOpen ||
        isShortcutsDialogOpen()
      )
        return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith("image/"));
      if (!imgItem) return;
      const f = imgItem.getAsFile();
      if (!f) return;
      e.preventDefault();
      run(async () => {
        const src = await readPhoto(f);
        await addImage(src);
        note("Pasted image onto slide.");
      });
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  // Track Space key for quick hand-pan on desktop.
  useEffect(() => {
    if (!visible) return;
    function keyDown(e) {
      if (e.defaultPrevented || e.repeat) return;
      if (
        e.code === "Space" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !inlineEdit &&
        !cut &&
        !igPreview &&
        !yearlyOpen &&
        !chooserOpen &&
        !isShortcutsDialogOpen() &&
        !isEditableTarget(e.target) &&
        !isInteractiveTarget(e.target)
      ) {
        e.preventDefault();
        setSpacePan(true);
      }
    }
    function keyUp(e) {
      if (e.code === "Space") setSpacePan(false);
    }
    function blur() {
      setSpacePan(false);
    }
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [visible, inlineEdit, cut, igPreview, yearlyOpen, chooserOpen]);

  async function persist(target = projectRef.current) {
    clearTimeout(saveTimer.current);
    if (!target || target.demo || !loaded) return true;
    try {
      await drafts(scope, target);
      saving("Saved locally");
      return true;
    } catch {
      saving("Save failed · export a copy");
      note("Could not save. Export before leaving.");
      return false;
    }
  }

  useEffect(() => {
    if (!projectMenuOpen && !chooserOpen) return;
    function onDocDown(e) {
      if (projectMenuOpen && !projectMenuRef.current?.contains(e.target)) {
        setProjectMenuOpen(false);
      }
    }
    function onKey(e) {
      if (e.key !== "Escape") return;
      if (chooserOpen) {
        e.preventDefault();
        e.stopPropagation();
        setChooserOpen(false);
      } else if (projectMenuOpen) {
        e.preventDefault();
        e.stopPropagation();
        setProjectMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", onDocDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDocDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [projectMenuOpen, chooserOpen]);

  async function leave() {
    if (busy) return;
    if (exportOpen) return setExportOpen(false);
    if (
      (await persist()) ||
      window.confirm("Leave without saving your latest changes?")
    )
      close();
  }

  function remember(before, mergeKey = null) {
    const h = history.current;
    const now = performance.now();
    if (mergeKey && mergeKey === h.key && now - h.time < 650) {
      h.time = now;
      return;
    }
    h.past.push(before);
    if (h.past.length > 35) h.past.shift();
    h.future = [];
    h.key = mergeKey;
    h.time = now;
  }

  function edit(changes, mergeKey = null) {
    remember(project, mergeKey);
    set(pruneThreads({ ...project, ...changes, demo: false }));
  }

  const stack = backdropStack(project);
  function saveStack(backdrops) {
    edit({ backdrops, backdrop: null });
  }
  function toggleBackdrop(id) {
    if (stack.some((b) => b.id === id)) saveStack(stack.filter((b) => b.id !== id));
    else saveStack([...stack, { id, opacity: stack.length ? 50 : 100, blur: 0, brightness: 100 }]);
  }
  function patchBackdrop(id, changes, mergeKey = null) {
    edit(
      {
        backdrops: stack.map((b) => (b.id === id ? { ...b, ...changes } : b)),
        backdrop: null,
      },
      mergeKey,
    );
  }
  function shiftBackdrop(i, step) {
    const next = [...stack];
    next.splice(i + step, 0, ...next.splice(i, 1));
    saveStack(next);
  }

  function undo(redo) {
    const h = history.current,
      from = redo ? h.future : h.past;
    if (!from.length) return;
    (redo ? h.past : h.future).push(project);
    h.key = null;
    const next = from.pop();
    set({ ...next, demo: false });
    go(Math.min(page, next.count - 1));
    if (selected && !next.layers.some((l) => l.id === selected)) select(null);
  }

  useEffect(() => {
    const onBlur = () => {
      clearLongPress();
      clearGuides();
    };
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("blur", onBlur);
      clearLongPress();
    };
  }, []);

  function patch(changes, mergeKey = null) {
    if (!active) return;
    const key = mergeKey ? `${active.id}:${mergeKey}` : null;
    let nextLayer = { ...active, ...changes };
    if (
      nextLayer.type === "text" &&
      nextLayer.autoFit &&
      ["text", "font", "lineHeight", "letterSpacing", "curve", "uppercase", "bold", "italic", "box"].some(
        (k) => k in changes,
      ) &&
      !("w" in changes) &&
      !("h" in changes)
    ) {
      const fitted = computeAutoFitSize(nextLayer, measureLayerText);
      if (fitted) {
        nextLayer = { ...nextLayer, ...fitted };
      }
    }
    edit(
      {
        layers: layers.map((l) => (l === active ? nextLayer : l)),
      },
      key,
    );
  }

  function insert(layer, extra = {}) {
    const targetPage = layer.page != null ? layer.page : page;
    const item = {
      id: uid(),
      x: 540 + targetPage * 1080,
      y: height / 2,
      w: 360,
      h: 360,
      angle: 0,
      opacity: 100,
      ...layer,
      page: independent ? targetPage : undefined,
    };
    edit({ ...extra, layers: [...layers, item] });
    select(item.id);
    show("Edit");
  }

  function choose(id) {
    panning(false);
    select(id);
    show("Edit");
  }

  function openFile(kind) {
    action.current = kind;
    file.current.multiple = kind === "photos";
    file.current.click();
  }

  async function run(fn) {
    wait(true);
    try {
      await fn();
    } catch (err) {
      note(err.message || "Could not finish that action.");
    } finally {
      wait(false);
      setProgress("");
    }
  }

  function arrange(name, images = photos, v = variant) {
    style(name);
    vary(v);
    setTemplatePrefs((prev) => recordRecentTemplate(prev, name));
    const design = compose(name, images, height, count, independent, v);
    if (images === sample)
      design.layers = design.layers.map((l) => ({
        ...l,
        example: l.type === "photo",
      }));
    edit({ ...design, threads: [], slideBg: undefined });
    navigate(0);
  }

  function tryTemplate(name, v = variant) {
    const isDemo = project.demo || !layers.length || (layers.every((l) => l.type !== "text" && l.type !== "sticker" && !l.example) && !project.threads?.length);
    if (!isDemo && layers.length > 0) {
      const ok = window.confirm(
        `Replace your current layout with the ${name} template? (You can Undo afterward, or use "Style only" to keep your text & stickers.)`,
      );
      if (!ok) return;
    }
    arrange(name, photos.length ? photos : sample, v);
  }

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
                ? { ...o, src: images[0], example: false, zoom: 1, panX: 0, panY: 0 }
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
    const kind = action.current;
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

  function isOverTrash(clientX, clientY) {
    const el = trashRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      clientX >= r.left - 18 &&
      clientX <= r.right + 18 &&
      clientY >= r.top - 18 &&
      clientY <= r.bottom + 18
    );
  }

  function start(e) {
    if (cropState) return;
    if (e.button !== 0 || fingers.current.size >= 2) return;
    const r = track.current.getBoundingClientRect();
    const point = { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
    const points = fingers.current;
    points.set(e.pointerId, point);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (points.size === 2) {
      clearLongPress();
      clearGuides();
      const d = drag.current;
      if (d?.layer) {
        d.base = d.layer;
        d.pinch = pair([...points.values()]);
        d.mode = "pinch";
        canvasPinchRef.current = null;
      } else {
        // Two-finger pinch on empty stage zooms canvas around midpoint.
        const clientPts = [...points.values()].map((pt) => ({
          x: r.left + pt.x * factor,
          y: r.top + pt.y * factor,
        }));
        const pInfo = pair(clientPts);
        const areaRect = area.current.getBoundingClientRect();
        canvasPinchRef.current = {
          startZoom: zoom,
          startDistance: pInfo.distance,
          midClientX: pInfo.x,
          midClientY: pInfo.y,
          containerLeft: areaRect.left,
          containerTop: areaRect.top,
          startScrollLeft: area.current.scrollLeft,
          startScrollTop: area.current.scrollTop,
        };
      }
      return;
    }
    const handleMode = e.target.dataset.handle || null;
    const { x, y } = point;
    const layer = isPanning
      ? null
      : handleMode && active && !active.locked && !active.hidden
        ? active
        : [...layers].reverse().find(
            (o) =>
              !o.hidden &&
              !o.locked &&
              (o.page == null || o.page === pageOf(x, count)) &&
              hit(o, x, y),
          );
    drag.current = {
      before: project,
      layer,
      base: layer,
      point,
      mode: handleMode || "move",
      changed: false,
      clientX: e.clientX,
      clientY: e.clientY,
      left: area.current.scrollLeft,
      top: area.current.scrollTop,
      page,
    };
    if (layer && tool === "Threads" && !closed) {
      clearLongPress();
      threads.tap(layer);
      drag.current = null;
      points.clear();
      return;
    }
    if (layer) {
      if (e.shiftKey) {
        setMultiIds((prev) => {
          const base = prev.length ? prev : selected ? [selected] : [];
          return base.includes(layer.id)
            ? base.filter((id) => id !== layer.id)
            : [...base, layer.id];
        });
      } else if (layer.groupId) {
        const grouped = layers.filter((o) => o.groupId === layer.groupId).map((o) => o.id);
        setMultiIds(grouped.length > 1 ? grouped : []);
      } else {
        setMultiIds([]);
      }
      select(layer.id);
      move(true);
      if (!handleMode && !closed && tool !== "Threads" && points.size === 1) {
        clearLongPress();
        longPressStartRef.current = { x: e.clientX, y: e.clientY, id: layer.id };
        longPressTimerRef.current = setTimeout(() => {
          longPressTimerRef.current = null;
          suppressNextTapRef.current = true;
          clearGuides();
          try {
            navigator.vibrate?.(8);
          } catch {
            /* ignore */
          }
          setSheetLayerId(layer.id);
        }, LONG_PRESS_MS);
      }
    }
  }

  function motion(e) {
    if (cropState) return;
    const d = drag.current;
    const points = fingers.current;
    if (!d || !points.has(e.pointerId)) return;
    const dx = e.clientX - d.clientX,
      dy = e.clientY - d.clientY;
    if (
      longPressStartRef.current &&
      shouldCancelLongPress(longPressStartRef.current.x, longPressStartRef.current.y, e.clientX, e.clientY)
    ) {
      clearLongPress();
    }
    const r = track.current.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
    points.set(e.pointerId, p);

    if (canvasPinchRef.current && points.size >= 2) {
      const clientPts = [...points.values()].map((pt) => ({
        x: r.left + pt.x * factor,
        y: r.top + pt.y * factor,
      }));
      const nextDist = pair(clientPts).distance;
      const res = computeCanvasPinchZoom({
        ...canvasPinchRef.current,
        nextDistance: nextDist,
        minZoom: 0.4,
        maxZoom: 2.5,
      });
      magnify(res.zoom);
      requestAnimationFrame(() => {
        if (area.current) {
          area.current.scrollLeft = res.scrollLeft;
          area.current.scrollTop = res.scrollTop;
        }
      });
      return;
    }

    if (!d.layer) {
      if (points.size > 1 || points.keys().next().value !== e.pointerId) return;
      if (Math.hypot(dx, dy) > 4) d.changed = true;
      area.current.scrollLeft = d.left - dx;
      area.current.scrollTop = d.top - dy;
      return;
    }
    const l = d.base;
    if (d.mode === "pinch" && d.pinch) {
      const next = transformLayer(l, d.pinch, pair([...points.values()]), count, height);
      const { angle, snapped } = snapAngle(next.angle, 45, 3);
      d.layer = { ...next, angle };
      setSnapGuide({ lines: [], spacing: [], angle: snapped ? angle : null });
      flashHud(`${Math.round(d.layer.w)}px · ${Math.round(d.layer.angle)}°`);
    } else {
      if (Math.hypot(p.x - d.point.x, p.y - d.point.y) * factor < 3 && !d.changed) return;
      if (d.mode === "rotate") {
        const ang0 = (Math.atan2(d.point.y - l.y, d.point.x - l.x) * 180) / Math.PI;
        const ang1 = (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI;
        const { angle, snapped } = snapAngle((l.angle || 0) + (ang1 - ang0), 45, 4.5);
        d.layer = { ...l, angle };
        setSnapGuide({ lines: [], spacing: [], angle: snapped ? angle : null });
        flashHud(`${angle}°`);
      } else if (d.mode === "resizeW" || d.mode === "resizeH") {
        const rad = (-(l.angle || 0) * Math.PI) / 180;
        const localDx = (p.x - d.point.x) * Math.cos(rad) - (p.y - d.point.y) * Math.sin(rad);
        const localDy = (p.x - d.point.x) * Math.sin(rad) + (p.y - d.point.y) * Math.cos(rad);
        const w = d.mode === "resizeW" ? clamp(l.w + localDx * 2, 40, 2400) : l.w;
        const h = d.mode === "resizeH" ? clamp(l.h + localDy * 2, 30, 2400) : l.h;
        d.layer = { ...l, w, h };
        flashHud(`${Math.round(w)} × ${Math.round(h)}`);
      } else if (d.mode === "resize") {
        const polar = (q) => ({ ...pair([l, q]), x: l.x, y: l.y });
        const next = transformLayer(l, polar(d.point), polar(p), count, height);
        const { angle, snapped } = snapAngle(next.angle, 45, 3);
        d.layer = { ...next, angle };
        setSnapGuide({ lines: [], spacing: [], angle: snapped ? angle : null });
        flashHud(`${Math.round(d.layer.w)} × ${Math.round(d.layer.h)} · ${Math.round(angle)}°`);
      } else {
        const companionsList =
          multiIds.includes(l.id) && multiIds.length > 1
            ? d.before.layers.filter((o) => multiIds.includes(o.id) && !o.locked)
            : [l];
        const rawDx = p.x - d.point.x;
        const rawDy = p.y - d.point.y;
        const movedGroup = companionsList.map((o) => ({
          ...o,
          ...clampLayerDelta(o, rawDx, rawDy, count, height),
        }));
        const movingBox =
          movedGroup.length > 1 ? unionBounds(movedGroup) : boundsOf(movedGroup[0]);
        const snapped = snapMove(movingBox, d.before.layers, {
          count,
          height,
          safeZone,
          smartGuides: snapSettings.smartGuides,
          gridSnap: snapSettings.gridSnap,
          gridSize: snapSettings.gridSize,
          strength: snapSettings.strength,
          factor,
          bypass: e.metaKey || e.ctrlKey,
          excludeIds: companionsList.map((o) => o.id),
        });
        const finalDx = rawDx + snapped.dx;
        const finalDy = rawDy + snapped.dy;
        setSnapGuide({
          lines: snapped.lines,
          spacing: snapped.spacing,
          angle: null,
        });
        setOverTrash(isOverTrash(e.clientX, e.clientY));
        d.layer = { ...l, ...clampLayerDelta(l, finalDx, finalDy, count, height) };
        d.deltaMove = { dx: finalDx, dy: finalDy };
      }
    }
    d.changed = true;
    const dxMove = d.deltaMove ? d.deltaMove.dx : d.layer.x - l.x;
    const dyMove = d.deltaMove ? d.deltaMove.dy : d.layer.y - l.y;
    const companions =
      d.mode === "move" && multiIds.includes(l.id) && multiIds.length > 1
        ? new Set(multiIds)
        : null;
    set({
      ...d.before,
      demo: false,
      layers: d.before.layers.map((o) => {
        if (o.id === l.id) return d.layer;
        if (companions?.has(o.id) && !o.locked) {
          return {
            ...o,
            ...clampLayerDelta(o, dxMove, dyMove, count, height),
          };
        }
        return o;
      }),
    });
  }

  function finish(e) {
    clearLongPress();
    canvasPinchRef.current = null;
    const d = drag.current;
    const points = fingers.current;
    if (!d || !points.has(e.pointerId)) return;
    if (
      e.type === "pointerup" &&
      d.mode !== "pinch" &&
      !d.changed &&
      Math.hypot(e.clientX - d.clientX, e.clientY - d.clientY) > 4
    )
      motion(e);
    points.delete(e.pointerId);
    if (suppressNextTapRef.current && !d.changed) {
      suppressNextTapRef.current = false;
      clearGuides();
      drag.current = null;
      move(false);
      return;
    }
    suppressNextTapRef.current = false;
    if (e.type === "pointercancel") {
      points.clear();
      if (d.changed && d.layer) set(d.before);
    } else if (points.size) {
      d.pinch = null;
      d.mode = "move";
      d.point = points.values().next().value;
      const r = track.current.getBoundingClientRect();
      d.clientX = r.left + d.point.x * factor;
      d.clientY = r.top + d.point.y * factor;
      d.left = area.current.scrollLeft;
      d.top = area.current.scrollTop;
      d.base = d.layer;
      return;
    } else if (!d.layer) {
      if (!d.changed && !isPanning) select(null);
      if (d.changed && count > 1 && zoom === 1) {
        const delta = area.current.scrollLeft - d.left;
        const target = clamp(
          d.page +
            (Math.abs(delta) > Math.min(60, width * 0.2)
              ? Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta) / width))
              : 0),
          0,
          count - 1,
        );
        area.current.scrollTo({
          left: target * width,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      }
    } else if (d.changed) {
      if (d.mode === "move" && e.type === "pointerup" && isOverTrash(e.clientX, e.clientY)) {
        edit({ layers: d.before.layers.filter((o) => o.id !== d.layer.id) });
        select(null);
        show("Layers");
        note("Layer removed.");
      } else {
        remember(d.before);
      }
    } else if (d.mode === "move") {
      const now = performance.now();
      const isDouble = lastTap.current.id === d.layer.id && now - lastTap.current.time < 340;
      lastTap.current = { time: isDouble ? 0 : now, id: isDouble ? null : d.layer.id };
      show("Edit");
      if (isDouble && d.layer.type === "text") {
        setInlineEdit(true);
      } else if (isDouble && d.layer.type === "photo") {
        openFile("replace");
      }
    }
    clearGuides();
    setOverTrash(false);
    drag.current = null;
    move(false);
  }

  useEffect(() => {
    const el = track.current;
    if (!visible || !el || !active || active.locked || isPanning) return;
    function wheel(e) {
      if (drag.current || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (!e.ctrlKey && !e.shiftKey && (zoom > 1 || e.target.closest(".ps-slide") == null)) return;
      e.preventDefault();
      const prev = wheelEdit.current;
      const time = performance.now();
      const continuing = prev?.next === project && prev.id === active.id && time - prev.time < 400;
      if (!continuing) remember(project);
      const from = { x: 0, y: 0, angle: 0, distance: 1 };
      const to = {
        ...from,
        angle: e.shiftKey ? Math.sign(e.deltaY) * 5 : 0,
        distance: e.shiftKey ? 1 : Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0018)),
      };
      const layer = transformLayer(active, from, to, count, height);
      const next = {
        ...project,
        demo: false,
        layers: layers.map((o) => (o === active ? layer : o)),
      };
      wheelEdit.current = { time, next, id: active.id };
      set(next);
      flashHud(`${Math.round(layer.w)} × ${Math.round(layer.h)} · ${Math.round(layer.angle || 0)}°`);
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [visible, project, active, isPanning, zoom]);

  async function openProject(p) {
    await persist();
    panning(false);
    clearLongPress();
    clearGuides();
    setCropState(null);
    setSheetLayerId(null);
    setMultiIds([]);
    setInlineEdit(false);
    history.current = { past: [], future: [], key: null, time: 0 };
    set(p);
    go(0);
    select(null);
    show("Design");
    magnify(1);
    draw({});
  }

  function show(name) {
    resizePanel("normal");
    setTool(name);
  }

  function menus(name) {
    panning(false);
    if (name === "Threads") select(null);
    const compact = window.matchMedia(
      "(max-width: 859px) and (min-height: 501px), (max-width: 579px)",
    ).matches;
    resizePanel(compact && name === tab && !closed ? "closed" : "normal");
    setTool(name);
    if (area.current)
      go(clamp(Math.round(area.current.scrollLeft / width), 0, count - 1));
  }

  function navigate(i) {
    const target = clamp(i, 0, count - 1);
    go(target);
    if (area.current) area.current.scrollLeft = target * width;
    select(null);
  }

  function reorder(dir, target = active) {
    if (!target) return;
    const a = layers.indexOf(target);
    const b = clamp(a + dir, 0, layers.length - 1);
    if (a === b) return;
    const copy = layers.slice();
    copy.splice(a, 1);
    copy.splice(b, 0, target);
    edit({ layers: copy });
  }

  function sendTo(edge, target = active) {
    if (!target) return;
    const rest = layers.filter((l) => l !== target);
    edit({ layers: edge === "front" ? [...rest, target] : [target, ...rest] });
  }

  function duplicateActive() {
    if (!active) return;
    const copyPage = active.page ?? pageOf(active.x, count);
    const left = copyPage * 1080;
    insert({
      ...active,
      id: uid(),
      locked: false,
      x: clamp(active.x + 40, left + 1, independent ? left + 1079 : count * 1080 - 1),
      y: clamp(active.y + 40, 0, height),
      page: independent ? copyPage : undefined,
    });
  }

  function deleteLayer(target = active) {
    if (!target) return;
    edit({ layers: layers.filter((l) => l !== target) });
    if (target.id === selected) {
      select(null);
      show("Layers");
    }
  }

  function saveSnapshot() {
    const label = window.prompt(
      "Snapshot name:",
      `Checkpoint ${(project.snapshots?.length || 0) + 1}`,
    );
    if (!label) return;
    const snap = {
      id: uid(),
      name: label.slice(0, 36),
      at: Date.now(),
      layers: project.layers,
      bg: project.bg,
      slideBg: project.slideBg,
      texture: project.texture,
      strength: project.strength,
      overlays: project.overlays,
      count: project.count,
      height: project.height,
      independent: project.independent,
      threads: project.threads,
    };
    edit({
      snapshots: [snap, ...(project.snapshots || [])].slice(0, 12),
    });
    note(`Saved "${snap.name}".`);
  }

  function slider(label, key, def, min, max, step = 1, unit = "") {
    return (
      <Slider
        label={label}
        value={active[key] ?? def}
        min={min}
        max={max}
        step={step}
        unit={unit}
        change={(val) => patch({ [key]: val }, key)}
      />
    );
  }
  function choice(label, key, values) {
    return (
      <Choice
        label={label}
        value={active[key] ?? values[0]}
        values={values}
        change={(val) => patch({ [key]: val })}
      />
    );
  }
  function color(label, key) {
    return (
      <div className="ps-choice">
        <span>{label}</span>
        <ColorButton
          label={label}
          value={active[key] || "#ffffff"}
          onChange={(value) => patch({ [key]: value })}
        />
      </div>
    );
  }

  function performExport(share = false) {
    run(async () => {
      if (layers.some((l) => l.type === "photo" && !l.src && !l.hidden))
        throw Error("Replace empty photo slots before exporting.");
      if (layers.some((l) => l.example && !l.hidden)) {
        const ok = window.confirm(
          "This post still contains sample scenes. Export anyway?",
        );
        if (!ok) return;
      }
      const res = await exportSlides(project, {
        format: exportFmt,
        scale: exportScale,
        slideIndex: exportCurrentOnly && count > 1 ? page : null,
        share,
        onProgress: (done, total) => setProgress(`Exporting ${done}/${total}…`),
      });
      setExportOpen(false);
      if (res.cancelled) return;
      note(
        res.shared
          ? "Shared!"
          : res.count === 1
            ? `${res.filename} ready`
            : `${res.count} slides ready in ${res.filename}`,
      );
    });
  }

  React.useImperativeHandle(ref, () => ({ leave, flush: () => persist() }));

  useEffect(() => {
    const mq = window.matchMedia(
      "(max-width: 859px) and (min-height: 501px), (max-width: 579px)",
    );
    const reset = () => resizePanel("normal");
    mq.addEventListener("change", reset);
    return () => mq.removeEventListener("change", reset);
  }, []);

  const closed = panel === "closed";
  const threads = useThreads(project, edit, tool === "Threads" && !closed);
  const tab = tool === "Edit" && !active ? "Layers" : tool;
  const activeIdx = active ? layers.indexOf(active) : -1;
  const activeEditTab =
    active?.type !== "photo" && editTab === "Adjust" ? "Style" : editTab;
  const hasPerSlideBg = Boolean(project.slideBg?.[page]);

  const filteredDrafts = useMemo(() => {
    const q = draftSearch.trim().toLowerCase();
    return q ? list.filter((d) => (d.name || "Untitled post").toLowerCase().includes(q)) : list;
  }, [list, draftSearch]);

  const filteredPosts = useMemo(
    () => (inboxFilter === "All" ? posts : posts.filter((p) => p.type === inboxFilter)),
    [posts, inboxFilter],
  );

  // Merge shared sticker library with any draft-only custom stickers.
  const allCustomStickers = useMemo(() => {
    const seen = new Set();
    const merged = [];
    for (const item of sharedStickers) {
      if (!seen.has(item.src)) {
        seen.add(item.src);
        merged.push(item);
      }
    }
    for (const src of project.custom || []) {
      if (!seen.has(src)) {
        seen.add(src);
        merged.push({ id: null, src });
      }
    }
    return merged;
  }, [sharedStickers, project.custom]);

  const threadStartLayer = threads.first;

  function dropPoint(e) {
    const el = track.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      return null;
    }
    return { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
  }

  return (
    <div
      className={"ps" + (dropActive ? " is-drop" : "")}
      hidden={!visible}
      onDragOver={(e) => {
        if (dragSlideIdx != null) return;
        const types = Array.from(e.dataTransfer?.types || []);
        if (
          types.includes("Files") ||
          types.includes("application/x-poster-asset") ||
          types.includes("text/uri-list")
        ) {
          e.preventDefault();
          if (!dropActive) setDropActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false);
      }}
      onDrop={(e) => {
        if (dragSlideIdx != null) return;
        const types = Array.from(e.dataTransfer?.types || []);
        const rawAsset = e.dataTransfer?.getData("application/x-poster-asset");
        const uri = e.dataTransfer?.getData("text/uri-list");
        const files = Array.from(e.dataTransfer?.files || []);
        if (!files.length && !rawAsset && !types.includes("text/uri-list")) return;
        e.preventDefault();
        setDropActive(false);
        const pos = dropPoint(e);
        if (rawAsset) {
          try {
            const payload = JSON.parse(rawAsset);
            if (payload.kind === "inbox") {
              const found = posts.find((p) => p.id === payload.id);
              if (found) run(() => inbox(found));
            } else if (payload.src) {
              run(() => addImage(payload.src, payload.kind === "sticker" ? "sticker" : "photo", false, pos));
            }
          } catch {}
          return;
        }
        if (files.length) {
          run(() => handleFiles(files, "photos", pos));
          return;
        }
        const firstUrl = uri
          ?.split("\n")
          .map((s) => s.trim())
          .find((s) => s && !s.startsWith("#"));
        if (firstUrl && /^https?:|^data:image\//i.test(firstUrl)) {
          run(() => addImage(firstUrl, "photo", false, pos));
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (isShortcutsDialogOpen()) return;
        const inField = isEditableTarget(e.target);
        if (isHelpShortcut(e)) {
          if (inField || !onOpenShortcuts) return;
          e.preventDefault();
          onOpenShortcuts();
          return;
        }
        if (cut || busy || igPreview || yearlyOpen || chooserOpen || inlineEdit) return;
        if (matchesKey(e, { key: "z", mod: true })) {
          if (inField) return;
          e.preventDefault();
          return undo(false);
        }
        if (
          matchesKey(e, { key: "z", mod: true, shift: true }) ||
          matchesKey(e, { key: "y", mod: true })
        ) {
          if (inField) return;
          e.preventDefault();
          return undo(true);
        }
        if (inField) return;
        if (matchesKey(e, { key: "s", mod: true, ignoreRepeat: true })) {
          e.preventDefault();
          return saveSnapshot();
        }
        if (matchesKey(e, { key: "e", mod: true, ignoreRepeat: true })) {
          e.preventDefault();
          if (layers.length) setExportOpen((v) => !v);
          return;
        }
        if (matchesKey(e, { key: "d", mod: true }) && active) {
          e.preventDefault();
          return duplicateActive();
        }
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat) {
          const digit = getDigitFromEvent(e);
          const match = digit
            ? STUDIO_TOOL_SHORTCUTS.find((entry) => entry.key === digit)
            : null;
          if (match) {
            e.preventDefault();
            menus(match.id);
            railTabRefs.current[match.id]?.scrollIntoView({
              block: "nearest",
              inline: "nearest",
              behavior: "smooth",
            });
            return;
          }
        }
        if (e.key === "Escape") {
          if (cropState) {
            e.preventDefault();
            return cancelCropMode();
          }
          if (sheetLayerId) {
            e.preventDefault();
            return setSheetLayerId(null);
          }
          if (projectMenuOpen) {
            e.preventDefault();
            return setProjectMenuOpen(false);
          }
          if (exportOpen) {
            e.preventDefault();
            return setExportOpen(false);
          }
          if (threadStartLayer) {
            e.preventDefault();
            return threads.tap(null);
          }
          if (selected) {
            e.preventDefault();
            return select(null);
          }
        }
        if (matchesKey(e, { key: "f", ignoreRepeat: true })) {
          e.preventDefault();
          return setFocusCanvas((v) => !v);
        }
        if (
          count > 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.shiftKey &&
          (e.key === "PageUp" || e.key === "PageDown")
        ) {
          e.preventDefault();
          return navigate(page + (e.key === "PageDown" ? 1 : -1));
        }
        if (!active || active.locked) return;
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          return deleteLayer(active);
        }
        if (
          matchesKey(e, { code: "BracketLeft", key: "[" }) ||
          matchesKey(e, { code: "BracketLeft", key: "{", shift: true }) ||
          e.key === "[" ||
          e.key === "{"
        ) {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          return e.shiftKey || e.key === "{" ? sendTo("back") : reorder(-1);
        }
        if (
          matchesKey(e, { code: "BracketRight", key: "]" }) ||
          matchesKey(e, { code: "BracketRight", key: "}", shift: true }) ||
          e.key === "]" ||
          e.key === "}"
        ) {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          return e.shiftKey || e.key === "}" ? sendTo("front") : reorder(1);
        }
        const step = e.shiftKey ? 24 : 5;
        const delta = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        }[e.key];
        if (delta) {
          e.preventDefault();
          const left = (active.page ?? 0) * 1080;
          const right = active.page == null ? count * 1080 - 1 : left + 1079;
          const nx = clamp(active.x + delta[0], left + 1, right);
          const ny = clamp(active.y + delta[1], 0, height);
          patch({ x: nx, y: ny }, "nudge");
          flashHud(`${Math.round(nx - (active.page ?? pageOf(nx, count)) * 1080)}, ${Math.round(ny)}`);
        }
      }}
    >
      <StudioBar
        close={leave}
        undo={history.current.past.length ? () => undo(false) : null}
        redo={history.current.future.length ? () => undo(true) : null}
        focus={focusCanvas}
        onToggleFocus={() => setFocusCanvas((v) => !v)}
        onSetFocus={setFocusCanvas}
        projectMenu={
          <div className="ps-project-menu-wrap" ref={projectMenuRef}>
            <button
              type="button"
              className="ps-project-btn ui-btn-ghost"
              aria-expanded={projectMenuOpen}
              aria-haspopup="menu"
              title="Project menu"
              onClick={() => setProjectMenuOpen((v) => !v)}
            >
              <span className="ps-project-title">
                {project.name || (height === 1920 ? "Untitled story" : "Untitled post")}
              </span>
              <Icon name="chevronDown" size={14} className="ps-project-caret" />
            </button>
            {projectMenuOpen && (
              <div
                className="ps-project-pop"
                role="menu"
                aria-label="Project menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    setChooserOpen(true);
                  }}
                >
                  + New post…
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setProjectMenuOpen(false);
                    if (await persist()) {
                      await refreshDrafts();
                      show("Drafts");
                    }
                  }}
                >
                  Drafts &amp; snapshots
                </button>
                <button
                  type="button"
                  role="menuitem"
                  aria-keyshortcuts={toAriaKeyShortcuts("Mod+S")}
                  title={`Save snapshot (${formatShortcutText("Mod+S", mac)})`}
                  onClick={() => {
                    setProjectMenuOpen(false);
                    saveSnapshot();
                  }}
                >
                  Save snapshot
                </button>
                {onOpenShortcuts && (
                  <button
                    type="button"
                    role="menuitem"
                    aria-keyshortcuts="?"
                    title="Keyboard shortcuts (?)"
                    onClick={() => {
                      setProjectMenuOpen(false);
                      onOpenShortcuts();
                    }}
                  >
                    Keyboard shortcuts
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    importFile.current?.click();
                  }}
                >
                  Import .poster.json
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="is-danger"
                  disabled={
                    busy ||
                    (!layers.length &&
                      count === 1 &&
                      !stack.length &&
                      !project.slideBg &&
                      !project.overlays?.leak &&
                      !project.overlays?.dust &&
                      !project.overlays?.halftone &&
                      (!project.texture || project.texture === "Plain"))
                  }
                  onClick={() => {
                    setProjectMenuOpen(false);
                    if (
                      layers.length > 0 &&
                      !project.demo &&
                      !window.confirm(
                        "Reset this post to a blank single slide? (You can Undo afterward.)",
                      )
                    )
                      return;
                    edit({
                      bg: "#f6ead6",
                      slideBg: undefined,
                      height: 1080,
                      count: 1,
                      independent: false,
                      layers: [],
                      threads: [],
                      threadsFront: false,
                      texture: "Plain",
                      strength: 55,
                      backdrop: null,
                      backdrops: [],
                      overlays: {},
                    });
                    setMultiIds([]);
                    setCropState(null);
                    setSheetLayerId(null);
                    setInlineEdit(false);
                    setExtractedPalette([]);
                    navigate(0);
                    show("Design");
                    magnify(1);
                    note("Post reset. Undo restores it.");
                  }}
                >
                  Reset canvas
                </button>
              </div>
            )}
          </div>
        }
      >
        <small className={saved.startsWith("Save failed") ? "ps-save-error" : ""}>
          {project.demo ? "Sample post" : saved || "On this device"}
        </small>
        <span
          className={
            "ps-save-dot" +
            (saved.startsWith("Save failed")
              ? " is-error"
              : saved.startsWith("Saving")
                ? " is-saving"
                : "")
          }
          title={project.demo ? "Sample post" : saved || "Saved locally"}
          aria-hidden="true"
        />
        <button
          className="ps-cta ui-btn-primary"
          disabled={busy || !layers.length}
          aria-expanded={exportOpen}
          aria-keyshortcuts={toAriaKeyShortcuts("Mod+E")}
          title={`Export (${formatShortcutText("Mod+E", mac)})`}
          onClick={() => setExportOpen((v) => !v)}
        >
          {busy ? progress || "Working…" : "Export ▾"}
        </button>
      </StudioBar>

      {exportOpen && (
        <PostExportPopover
          project={project}
          posts={posts}
          handle={handle}
          page={page}
          count={count}
          busy={busy}
          exportFmt={exportFmt}
          setExportFmt={setExportFmt}
          exportScale={exportScale}
          setExportScale={setExportScale}
          exportCurrentOnly={exportCurrentOnly}
          setExportCurrentOnly={setExportCurrentOnly}
          globalTrack={globalTrack}
          onOpenAudio={onOpenAudio}
          captionDraft={captionDraft}
          setCaptionDraft={setCaptionDraft}
          onClose={() => setExportOpen(false)}
          onExport={performExport}
          onOpenPreview={() => setIgPreview(true)}
          onPinToWall={
            onPinToWall
              ? () =>
                  run(async () => {
                    const c = document.createElement("canvas");
                    await renderSlide(c, project, page, 1080);
                    const src = c.toDataURL("image/jpeg", 0.92);
                    await onPinToWall({ src, text: project.name || "" });
                    note(`Pinned slide ${page + 1} to your wall!`);
                  })
              : null
          }
          run={run}
          setProgress={setProgress}
          note={note}
        />
      )}

      <div
        className="ps-main"
        data-panel={panel}
        data-rail-collapsed={railCollapsed ? "true" : "false"}
        inert={!loaded || busy || !!cut}
      >
        <section className={"ps-work" + (dropActive ? " is-drop" : "")}>
          <div className="ps-row ps-format">
            <div className="ps-ctrl-group" role="group" aria-label="Format and aspect ratio">
              <div className="ps-ratio-quick" role="group" aria-label="Quick format">
                {[
                  ["Story", 1920],
                  ["Post", 1350],
                ].map(([lbl, hVal]) => (
                  <button
                    key={lbl}
                    type="button"
                    aria-pressed={height === hVal}
                    onClick={() => {
                      if (busy || height === hVal) return;
                      edit(resizePost(project, hVal));
                      magnify(1);
                      note(lbl === "Story" ? "Switched to 9:16 Story" : "Switched to 4:5 Post");
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <select
                aria-label="Post aspect ratio"
                value={height}
                onChange={(e) => {
                  edit(resizePost(project, +e.target.value));
                  magnify(1);
                }}
              >
                {Object.entries(ratios).map(([name, h]) => (
                  <option key={h} value={h}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="ps-ctrl-group" role="group" aria-label="Layout and guides">
              <select
                aria-label="Post mode"
                value={
                  count === 1
                    ? "Single"
                    : independent
                      ? "Independent"
                      : "Seamless"
                }
                onChange={(e) => {
                  const mode = e.target.value;
                  if (mode === "Single" && count > 1) {
                    const otherCount = layers.filter(
                      (l) => (independent && l.page != null ? l.page : pageOf(l.x, count)) !== page,
                    ).length;
                    if (
                      otherCount > 0 &&
                      !window.confirm(
                        `Switch to Single slide and remove ${otherCount} layer${otherCount === 1 ? "" : "s"} from other slides?`,
                      )
                    )
                      return;
                    edit(toSingleMode(project, page));
                    go(0);
                  } else {
                    edit(
                      changeMode(
                        { ...project, count: Math.max(2, count) },
                        mode === "Independent",
                      ),
                    );
                  }
                  select(null);
                }}
              >
                <option>Single</option>
                <option>Seamless</option>
                <option>Independent</option>
              </select>
              <button
                type="button"
                className="ps-grid-toggle"
                aria-pressed={safeZone}
                aria-label="Toggle Instagram safe zone guides"
                title={safeZone ? "Hide safe-zone grid" : "Show safe-zone grid"}
                onClick={() => setSafeZone((v) => !v)}
              >
                <Icon name="grid" size={16} />
              </button>
            </div>
            {project.yearlyDump && (
              <button
                type="button"
                className="ps-cta ps-randomise-btn"
                aria-label="Randomise yearly dump layouts"
                onClick={() => {
                  const url = handle ? inviteLink(location.origin + "/w/" + handle) : "";
                  edit(randomizeYearlyDump(project, { posts, inviteUrl: url, makeId: uid }));
                  note("Randomised timeline layouts!");
                }}
              >
                <Icon name="shuffle" size={14} />
                <span>Randomise</span>
              </button>
            )}
            <div className="ps-zoom-stepper" role="group" aria-label="Zoom">
              <button
                type="button"
                aria-label="Zoom out post"
                title="Zoom out"
                disabled={zoom <= 0.4}
                onClick={() => magnify(Math.max(0.4, +(zoom - 0.2).toFixed(1)))}
              >
                <Icon name="minus" size={15} />
              </button>
              <button
                type="button"
                className="ps-zoom-value"
                aria-label="Fit post"
                title="Reset zoom to 100%"
                onClick={() => magnify(1)}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in post"
                title="Zoom in"
                disabled={zoom >= 2}
                onClick={() => magnify(Math.min(2, +(zoom + 0.2).toFixed(1)))}
              >
                <Icon name="plus" size={15} />
              </button>
            </div>
          </div>
          <div className="ps-stage-wrap">
          <div
            className="ps-area"
            ref={area}
            onScroll={(e) => {
              if (!moving) {
                const i = clamp(
                  Math.round(e.currentTarget.scrollLeft / width),
                  0,
                  count - 1,
                );
                if (i !== page) go(i);
              }
            }}
          >
            <div
              className="ps-track"
              ref={track}
              style={{
                cursor: isPanning ? "grab" : undefined,
                width: width * count,
                height: (width * height) / 1080,
                marginInline: Math.max(18, (size[0] - width) / 2),
              }}
              onPointerDown={start}
              onPointerMove={motion}
              onPointerUp={finish}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
              onContextMenu={(e) => {
                if (active && !active.hidden && !cropState) {
                  e.preventDefault();
                  sheetTriggerRef.current = e.currentTarget;
                  setSheetLayerId(active.id);
                }
              }}
            >
              {pages(count).map((i) => (
                <div
                  className="ps-slide"
                  key={i}
                  style={{ width, background: slideBgOf(project, i) }}
                >
                  <Preview
                    project={project}
                    index={i}
                    width={Math.min(1080, Math.ceil(width * 1.5))}
                  />
                  {safeZone && (
                    <div className="ps-safe-overlay" aria-hidden="true">
                      {height === 1920 ? (
                        <>
                          <div className="ps-safe-story-top"><span>IG Story header</span></div>
                          <div className="ps-safe-story-bot"><span>Reply &amp; stickers</span></div>
                        </>
                      ) : (
                        <>
                          <div className="ps-safe-margin" />
                          {height > 1080 && (
                            <div
                              className="ps-safe-square"
                              style={{
                                height: `${(1080 / height) * 100}%`,
                              }}
                            />
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {snapGuide.lines?.map((ln, idx) =>
                ln.axis === "x" ? (
                  <div
                    key={`gx-${idx}`}
                    className={`ps-guide-x is-${ln.kind || "peer"}`}
                    style={{ left: ln.value * factor }}
                    aria-hidden="true"
                  />
                ) : (
                  <div
                    key={`gy-${idx}`}
                    className={`ps-guide-y is-${ln.kind || "peer"}`}
                    style={{ top: ln.value * factor }}
                    aria-hidden="true"
                  />
                ),
              )}
              {snapGuide.spacing?.map((sp, idx) =>
                sp.axis === "x" ? (
                  <div
                    key={`sx-${idx}`}
                    className="ps-spacing-bracket is-x"
                    style={{
                      left: sp.from * factor,
                      top: sp.pos * factor,
                      width: Math.max(2, (sp.to - sp.from) * factor),
                    }}
                    aria-hidden="true"
                  >
                    <span>{sp.gap}</span>
                  </div>
                ) : (
                  <div
                    key={`sy-${idx}`}
                    className="ps-spacing-bracket is-y"
                    style={{
                      left: sp.pos * factor,
                      top: sp.from * factor,
                      height: Math.max(2, (sp.to - sp.from) * factor),
                    }}
                    aria-hidden="true"
                  >
                    <span>{sp.gap}</span>
                  </div>
                ),
              )}

              {snapGuide.angle != null && active && (
                <div
                  className="ps-guide-angle"
                  style={{
                    left: active.x * factor,
                    top: active.y * factor,
                    transform: `translate(-50%, -50%) rotate(${snapGuide.angle}deg)`,
                  }}
                  aria-hidden="true"
                >
                  <i className="ps-guide-angle-perp" />
                </div>
              )}

              {inlineEdit && active && active.type === "text" && (
                <textarea
                  autoFocus
                  className="ps-inline-editor"
                  aria-label="Edit text directly on slide"
                  value={active.text}
                  onChange={(e) => patch({ text: e.target.value }, "text")}
                  onBlur={() => setInlineEdit(false)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setInlineEdit(false);
                    }
                  }}
                  style={{
                    left: active.x * factor,
                    top: active.y * factor,
                    width: Math.max(120, active.w * factor),
                    minHeight: Math.max(44, active.h * factor),
                    transform:
                      "translate(-50%,-50%) rotate(" + (active.angle || 0) + "deg)",
                    fontFamily: active.font || "sans-serif",
                    textAlign: active.align || "center",
                    fontWeight: active.bold ? 700 : 500,
                    fontStyle: active.italic ? "italic" : "normal",
                    color: active.color || "#faf3df",
                  }}
                />
              )}

              {threadStartLayer && tool === "Threads" && !closed && (
                <div
                  className="ps-thread-start"
                  style={{
                    left: threadStartLayer.x * factor,
                    top: threadStartLayer.y * factor,
                    width: threadStartLayer.w * factor,
                    height: threadStartLayer.h * factor,
                    transform:
                      "translate(-50%,-50%) rotate(" +
                      (threadStartLayer.angle || 0) +
                      "deg)",
                  }}
                  aria-hidden="true"
                />
              )}

              {active && !active.hidden && !cropLayer && (
                <div
                  className={"ps-selection" + (active.locked ? " is-locked" : "")}
                  style={{
                    left: active.x * factor,
                    top: active.y * factor,
                    width: active.w * factor,
                    height: active.h * factor,
                    transform:
                      "translate(-50%,-50%) rotate(" +
                      (active.angle || 0) +
                      "deg)",
                  }}
                >
                  {!active.locked && (
                    <>
                      <span className="ps-h-rotate" data-handle="rotate" title="Drag to rotate">↻</span>
                      <span className="ps-h-resize" data-handle="resize" title="Drag to resize & rotate">↘</span>
                      <span className="ps-h-edge-r" data-handle="resizeW" title="Drag to adjust width" />
                      <span className="ps-h-edge-b" data-handle="resizeH" title="Drag to adjust height" />
                    </>
                  )}
                </div>
              )}

              {cropLayer && (
                <CropOverlay
                  layer={cropLayer}
                  factor={factor}
                  onChange={(changes) => {
                    set({
                      ...project,
                      layers: layers.map((l) =>
                        l.id === cropLayer.id ? { ...l, ...changes } : l,
                      ),
                    });
                  }}
                  onDone={doneCropMode}
                  onCancel={cancelCropMode}
                />
              )}
            </div>
          </div>

            {hud && (
              <div className="ps-hud" aria-live="polite">
                {hud}
              </div>
            )}
            {tool === "Threads" && !closed && (
              <div className="ps-mode-banner" aria-live="polite">
                {threadStartLayer
                  ? "Now tap another layer to connect"
                  : "Thread mode: tap two layers to link"}
              </div>
            )}
            {project.demo && (
              <div className="ps-demo-badge">Sample template · add your photos</div>
            )}
            {dropActive && (
              <div className="ps-drop-overlay">Drop photos to add them</div>
            )}
            {moving && drag.current?.mode === "move" && (
              <div
                ref={trashRef}
                className={"ps-trash" + (overTrash ? " is-over" : "")}
                aria-hidden="true"
              >
                {overTrash ? "Release to delete" : "Drop here to delete"}
              </div>
            )}
            {active && !moving && !inlineEdit && !cropLayer && isCoarsePointer && showGestureHint && (
              <div className="ps-gesture-hint" role="status">
                <span>Drag to move · Pinch with two fingers to resize and rotate · Long-press for actions.</span>
                <button
                  type="button"
                  aria-label="Dismiss gesture hint"
                  onClick={() => {
                    dismissGestureHint();
                    setShowGestureHint(false);
                  }}
                >
                  Got it
                </button>
              </div>
            )}
            {active && !moving && !inlineEdit && !cropLayer && (
              <div className="ps-mobile-pill" role="group" aria-label="Quick layer actions">
                <button
                  type="button"
                  onClick={duplicateActive}
                  aria-label="Duplicate layer"
                >
                  <Icon name="duplicate" size={16} />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => deleteLayer(active)}
                  aria-label="Delete layer"
                >
                  <Icon name="trash" size={16} />
                  <span>Delete</span>
                </button>
                <button
                  ref={sheetTriggerRef}
                  type="button"
                  onClick={() => setSheetLayerId(active.id)}
                  aria-label="More layer actions"
                >
                  <Icon name="more" size={16} />
                  <span>More</span>
                </button>
              </div>
            )}
          </div>

          <div className="ps-pages" ref={pageStripRef}>
            {(count > 1 || zoom > 1 || pan) && (
              <button aria-pressed={pan} onClick={() => panning(!pan)}>
                {pan ? "Move layers" : "Pan"}
              </button>
            )}
            {count > 1 && (
              <>
                <button
                  aria-label="Move slide left"
                  disabled={page === 0}
                  onClick={() => {
                    edit(moveSlide(project, page, page - 1));
                    navigate(page - 1);
                  }}
                >
                  ◀
                </button>
                <button
                  aria-label="Move slide right"
                  disabled={page >= count - 1}
                  onClick={() => {
                    edit(moveSlide(project, page, page + 1));
                    navigate(page + 1);
                  }}
                >
                  ▶
                </button>
              </>
            )}
            <button
              aria-label="Duplicate current slide"
              disabled={count >= MAX_SLIDES}
              onClick={() => {
                edit(duplicateSlide(project, page, uid));
                navigate(page + 1);
              }}
            >
              ⧉
            </button>
            <button
              disabled={count >= MAX_SLIDES}
              onClick={() => {
                edit({ count: count + 1 });
                navigate(count);
              }}
            >
              + Slide
            </button>
            {pages(count).map((i) => (
              <button
                key={i}
                draggable={count > 1}
                className={dragSlideIdx === i ? "ps-drag-over" : undefined}
                onDragStart={() => setDragSlideIdx(i)}
                onDragOver={(e) => {
                  if (dragSlideIdx != null) e.preventDefault();
                }}
                onDrop={() => {
                  if (dragSlideIdx != null && dragSlideIdx !== i) {
                    edit(moveSlide(project, dragSlideIdx, i));
                    navigate(i);
                  }
                  setDragSlideIdx(null);
                }}
                onDragEnd={() => setDragSlideIdx(null)}
                aria-label={"Slide " + (i + 1)}
                aria-current={page === i ? "true" : undefined}
                aria-pressed={page === i}
                onClick={() => navigate(i)}
              >
                <Preview project={project} index={i} width={90} />
                {i + 1}
              </button>
            ))}
            {count > 1 && (
              <button
                aria-label="Remove current slide"
                onClick={() => {
                  const hasLayers = layers.some(
                    (l) => (l.page ?? pageOf(l.x, count)) === page,
                  );
                  if (
                    hasLayers &&
                    !window.confirm(`Remove slide ${page + 1} and its layers?`)
                  )
                    return;
                  edit(removeSlide(project, page));
                  navigate(Math.min(page, count - 2));
                }}
              >
                − Slide
              </button>
            )}
          </div>
          <small className="ps-kbd-hint">
            Drag to move · Space+drag pan · {formatShortcutText("Alt+1", mac)}–7 tools · F focus · {formatShortcutText("Mod+S", mac)} snapshot · {formatShortcutText("Mod+E", mac)} export · ? shortcuts
          </small>
        </section>

        <nav className="ps-tools" role="tablist" aria-label="Studio tools">
          {tools.map((t, i) => {
            const activeTab = !closed && (t === tab || (t === "Layers" && tab === "Edit"));
            const badge =
              t === "Layers" && layers.length > 0
                ? layers.length
                : t === "Threads" && (project.threads?.length || 0) > 0
                  ? project.threads.length
                  : 0;
            const iconName = ["design", "photos", "text", "stickers", "draw", "threads", "layers"][i];
            return (
              <React.Fragment key={t}>
                {t === "Design" && (
                  <div className="ps-rail-group-label" role="presentation">
                    Create
                  </div>
                )}
                {t === "Layers" && (
                  <div className="ps-rail-group-label" role="presentation">
                    Organize
                  </div>
                )}
                <button
                  ref={(el) => {
                    railTabRefs.current[t] = el;
                  }}
                  type="button"
                  role="tab"
                  title={`${t} (${formatShortcutText(`Alt+${i + 1}`, mac)})`}
                  aria-keyshortcuts={toAriaKeyShortcuts(`Alt+${i + 1}`)}
                  aria-label={railCollapsed ? (badge > 0 ? `${t} (${badge})` : t) : undefined}
                  aria-selected={activeTab}
                  aria-pressed={activeTab}
                  onClick={() => {
                    menus(t);
                    railTabRefs.current[t]?.scrollIntoView({
                      block: "nearest",
                      inline: "nearest",
                      behavior: "smooth",
                    });
                  }}
                >
                  <span className="ps-rail-icon" aria-hidden="true">
                    <Icon name={iconName} size={18} />
                  </span>
                  <span className="ps-rail-label">{t}</span>
                  {badge > 0 && (
                    <em className="ui-badge ps-rail-badge">{badge}</em>
                  )}
                </button>
              </React.Fragment>
            );
          })}
          <button
            type="button"
            className="ps-rail-collapse ui-btn-ghost"
            aria-label={railCollapsed ? "Expand tool rail" : "Collapse tool rail"}
            aria-expanded={!railCollapsed}
            title={railCollapsed ? "Expand tool rail" : "Collapse tool rail"}
            onClick={() => {
              setRailCollapsed((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem(
                    "poster:studio-rail",
                    next ? "collapsed" : "expanded",
                  );
                } catch {}
                return next;
              });
            }}
          >
            <span className="ps-rail-icon" aria-hidden="true">
              <Icon name={railCollapsed ? "expand" : "collapse"} size={18} />
            </span>
            <span className="ps-rail-label">Collapse</span>
          </button>
        </nav>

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
            <div className="ps-multi-bar" role="group" aria-label="Selected group actions">
              <small>{multiIds.length} selected</small>
              <button
                type="button"
                aria-label="Align selection left"
                title="Align left"
                onClick={() =>
                  edit({
                    layers: alignLayers(layers, multiIds, "left", {
                      height,
                      count,
                      safeZone,
                      reference: alignRef,
                      keyId: selected,
                    }),
                  })
                }
              >
                ⇤
              </button>
              <button
                type="button"
                aria-label="Center selection horizontally"
                title="Center horizontally"
                onClick={() =>
                  edit({
                    layers: alignLayers(layers, multiIds, "centerX", {
                      height,
                      count,
                      safeZone,
                      reference: alignRef,
                      keyId: selected,
                    }),
                  })
                }
              >
                ↔
              </button>
              <button
                type="button"
                aria-label="Align selection right"
                title="Align right"
                onClick={() =>
                  edit({
                    layers: alignLayers(layers, multiIds, "right", {
                      height,
                      count,
                      safeZone,
                      reference: alignRef,
                      keyId: selected,
                    }),
                  })
                }
              >
                ⇥
              </button>
              {multiIds.length >= 3 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      edit({ layers: distributeLayersAdvanced(layers, multiIds, "x", "gaps") })
                    }
                  >
                    Gap H
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      edit({ layers: distributeLayersAdvanced(layers, multiIds, "y", "gaps") })
                    }
                  >
                    Gap V
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  show("Edit");
                  setEditTab("Arrange");
                }}
              >
                Arrange…
              </button>
              <button
                type="button"
                onClick={() => {
                  const hasGroup = layers.some((l) => multiIds.includes(l.id) && l.groupId);
                  edit({
                    layers: hasGroup
                      ? ungroupLayers(layers, multiIds)
                      : groupLayers(layers, multiIds, uid()),
                  });
                }}
              >
                {layers.some((l) => multiIds.includes(l.id) && l.groupId) ? "Ungroup" : "Group"}
              </button>
              <button
                type="button"
                className="is-danger"
                onClick={() => {
                  edit({ layers: deleteLayersById(layers, multiIds) });
                  setMultiIds([]);
                  select(null);
                }}
              >
                Delete
              </button>
            </div>
          )}

          {copiedStyle && (
            <div className="ps-style-clip-bar" role="group" aria-label="Apply copied style">
              <small>Style copied ({copiedStyle.type})</small>
              <select
                aria-label="Paste style scope"
                value={styleScope}
                onChange={(e) => setStyleScope(e.target.value)}
              >
                <option value="selected">Selected</option>
                <option value="slide">This slide</option>
                <option value="all">All slides</option>
              </select>
              <button
                type="button"
                className="ps-cta"
                onClick={() => {
                  const ids = multiIds.length ? multiIds : selected ? [selected] : [];
                  const res = applyStyleToScope(layers, copiedStyle, {
                    scope: styleScope,
                    selectedIds: ids,
                    slideIndex: page,
                    count,
                  });
                  if (res.applied > 0) {
                    edit({ layers: res.layers });
                  }
                  note(
                    res.skipped > 0
                      ? `Styled ${res.applied} layer${res.applied === 1 ? "" : "s"} (${res.skipped} skipped).`
                      : `Styled ${res.applied} layer${res.applied === 1 ? "" : "s"}.`,
                  );
                }}
              >
                Paste style
              </button>
              <button
                type="button"
                className="ps-mini-btn"
                aria-label="Clear copied style"
                onClick={() => setCopiedStyle(null)}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
          )}

          {tab === "Drafts" && (
            <>
              <input
                aria-label="Draft name"
                placeholder="Post title…"
                value={project.name}
                onChange={(e) => edit({ name: e.target.value }, "draftName")}
                maxLength={60}
              />
              <button
                className="ps-cta"
                onClick={() => setChooserOpen(true)}
              >
                + New post
              </button>
              <Fold title="Snapshots" badge={project.snapshots?.length || ""}>
              <div className="ps-snapshots">
                <div className="ps-row">
                  <small>Save a checkpoint before big edits.</small>
                  <div className="ps-space" />
                  <button onClick={saveSnapshot}>
                    + Save
                  </button>
                </div>
                {(project.snapshots || []).map((s) => (
                  <div className="ps-snap-row" key={s.id}>
                    <button
                      onClick={() => {
                        edit({
                          layers: s.layers,
                          bg: s.bg,
                          slideBg: s.slideBg,
                          texture: s.texture,
                          strength: s.strength,
                          overlays: s.overlays,
                          count: s.count,
                          height: s.height,
                          independent: s.independent,
                          threads: s.threads,
                        });
                        go(0);
                        select(null);
                        note(`Restored "${s.name}".`);
                      }}
                    >
                      {s.name} · {relativeTime(s.at)}
                    </button>
                    <button
                      className="ps-mini-btn is-danger"
                      aria-label="Delete snapshot"
                      onClick={() =>
                        edit({
                          snapshots: (project.snapshots || []).filter((x) => x.id !== s.id),
                        })
                      }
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
                      const blob = new Blob([serializeProject(project)], {
                        type: "application/json",
                      });
                      const link = document.createElement("a");
                      link.href = URL.createObjectURL(blob);
                      link.download = `${(project.name || "poster").toLowerCase().replace(/[^a-z0-9]+/g, "-") || "poster"}.poster.json`;
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(link.href), 15000);
                      note("Backup downloaded.");
                    }}
                  >
                    Export JSON
                  </button>
                  <button onClick={() => importFile.current.click()}>
                    Import JSON
                  </button>
                </div>
              </Fold>
              <input
                aria-label="Search drafts"
                placeholder="Search drafts…"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
              />
              <small>
                Autosaved in this browser. Clearing site data removes drafts.
              </small>
              {!filteredDrafts.length && (
                <small>{draftSearch ? "No matching drafts." : "No saved drafts yet."}</small>
              )}
              {filteredDrafts.map((d) => (
                <div className="ps-draft-row" key={d.id}>
                  <button
                    className="ps-draft"
                    aria-current={d.id === project.id ? "true" : undefined}
                    onClick={() => openProject(d.id === project.id ? project : d)}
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
                    onClick={async () => {
                      const copy = await duplicateDraft(scope, d.id === project.id ? project : d);
                      await refreshDrafts();
                      note(`Duplicated as "${copy.name}".`);
                    }}
                  >
                    ⧉
                  </button>
                  <button
                    className="ps-mini-btn is-danger"
                    aria-label={"Delete " + (d.name || "draft")}
                    title="Delete draft"
                    onClick={async () => {
                      if (!window.confirm(`Delete draft "${d.name || "Untitled"}"?`)) return;
                      await deleteDraft(d.id);
                      const remaining = await refreshDrafts();
                      if (d.id === project.id) {
                        set(remaining[0] || blank());
                        go(0);
                        select(null);
                      }
                      note("Draft deleted.");
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </>
          )}

          {tab === "Design" && (
            <>
              <button className="ps-cta" onClick={() => openFile("photos")}>
                + Add photos
              </button>
              <div className="ps-row" role="group" aria-label="Design options">
                {["Paper", "Backdrops", "Templates"].map((name) => (
                  <button
                    key={name}
                    aria-pressed={designTab === name}
                    onClick={() => setDesignTab(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {designTab === "Paper" ? (
                <>
                  <div className="ps-row">
                    <div className="ps-choice" style={{ flex: 1 }}>
                      <span>Paper</span>
                      <ColorButton
                        label="Paper colour"
                        value={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"}
                        onChange={(colorVal) => edit({ bg: colorVal })}
                      />
                    </div>
                    <button
                      onClick={() => {
                        const seed = extractedPalette[0] || null;
                        const combo = shuffleLook(effectiveBg, seed);
                        edit(applyVibePreset(project, combo));
                        note("Shuffled look!");
                      }}
                    >
                      Shuffle look
                    </button>
                  </div>
                  <PaperPicker
                    swatches
                    bg={effectiveBg}
                    texture={project.texture}
                    strength={project.strength}
                    change={(patchVal) => {
                      if (patchVal.bg && hasPerSlideBg) {
                        edit({ slideBg: { ...(project.slideBg || {}), [page]: patchVal.bg } });
                      } else {
                        edit(patchVal, patchVal.strength != null ? "paperStrength" : null);
                      }
                    }}
                  />
                  <Fold title="Gradients & slide color">
                    {count > 1 && (
                      <div className="ps-row ps-wrap">
                        <button
                          type="button"
                          aria-pressed={hasPerSlideBg}
                          onClick={() => {
                            if (hasPerSlideBg) {
                              const next = { ...(project.slideBg || {}) };
                              delete next[page];
                              edit({ slideBg: Object.keys(next).length ? next : undefined });
                            } else {
                              edit({ slideBg: { ...(project.slideBg || {}), [page]: bg } });
                            }
                          }}
                        >
                          {hasPerSlideBg ? `Slide ${page + 1} custom bg` : `Override slide ${page + 1} bg`}
                        </button>
                        {hasPerSlideBg && (
                          <ColorButton
                            label={`Slide ${page + 1} colour`}
                            value={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"}
                            onChange={(c) =>
                              edit({ slideBg: { ...(project.slideBg || {}), [page]: c } })
                            }
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            edit(usePaperOnAllSlides(project, page));
                            note("Used this paper on all slides.");
                          }}
                        >
                          Use this paper on all slides
                        </button>
                        {paperOverrideCount > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              edit(clearSlidePaperOverrides(project));
                              note("Reset slide papers.");
                            }}
                          >
                            Reset slide papers
                          </button>
                        )}
                      </div>
                    )}
                    <div className="ps-gradients" role="group" aria-label="Gradient presets">
                      {gradientPresets.map((g) => (
                        <button
                          key={g.name}
                          type="button"
                          aria-pressed={effectiveBg === g.value}
                          style={{ background: g.value }}
                          onClick={() =>
                            hasPerSlideBg
                              ? edit({ slideBg: { ...(project.slideBg || {}), [page]: g.value } })
                              : edit({ bg: g.value })
                          }
                        >
                          {g.name}
                        </button>
                      ))}
                    </div>
                  </Fold>
                  <Fold
                    title="Film overlays"
                    badge={Object.values(project.overlays || {}).filter(Boolean).length || ""}
                  >
                    <div className="ps-row" role="group" aria-label="Film overlays">
                      {[
                        ["leak", "Light leak"],
                        ["dust", "Film dust"],
                        ["halftone", "Halftone"],
                      ].map(([key, lbl]) => (
                        <button
                          key={key}
                          aria-pressed={!!project.overlays?.[key]}
                          onClick={() =>
                            edit({
                              overlays: {
                                ...(project.overlays || {}),
                                [key]: !project.overlays?.[key],
                              },
                            })
                          }
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </Fold>
                  <Fold title="Saved vibes" badge={vibes.length || ""}>
                    <button
                      onClick={() => {
                        const name = window.prompt("Name this vibe preset:", pack);
                        if (!name) return;
                        const next = [createVibePreset(project, name), ...vibes].slice(0, 20);
                        setVibes(next);
                        saveVibes(next);
                        note(`Saved vibe "${name}".`);
                      }}
                    >
                      + Save current look
                    </button>
                    {vibes.length > 0 && (
                      <div className="ps-vibes">
                        {vibes.map((v) => (
                          <div className="ps-vibe-item" key={v.id}>
                            <button
                              onClick={() => {
                                edit(applyVibePreset(project, v));
                                note(`Applied "${v.name}".`);
                              }}
                            >
                              <i style={{ background: v.bg }} aria-hidden="true" />
                              <span>{v.name}</span>
                            </button>
                            <button
                              className="ps-mini-btn is-danger"
                              aria-label={"Delete vibe " + v.name}
                              onClick={() => {
                                const next = vibes.filter((x) => x.id !== v.id);
                                setVibes(next);
                                saveVibes(next);
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Fold>
                  <button
                    className="is-danger"
                    onClick={() => {
                      if (
                        layers.length > 0 &&
                        !window.confirm("Clear all layers, backdrops, and textures?")
                      )
                        return;
                      edit({
                        layers: [],
                        bg: "#fff8ed",
                        slideBg: undefined,
                        texture: "Plain",
                        backdrop: null,
                        backdrops: [],
                        threads: [],
                      });
                      select(null);
                    }}
                  >
                    Clear canvas
                  </button>
                </>
              ) : designTab === "Backdrops" ? (
                <>
                  <div className="ps-row">
                    <button aria-pressed={!stack.length} onClick={() => saveStack([])}>
                      Clear
                    </button>
                    <button onClick={() => backdropFile.current.click()}>
                      + Image
                    </button>
                    {["Film", "Scrapbook"].map((name) => (
                      <button
                        key={name}
                        aria-pressed={stack.some((b) => b.id === name)}
                        onClick={() => toggleBackdrop(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  <small>Tap to stack or remove. Top layer first. Film connects cleanly across seamless carousels.</small>
                  {[...stack]
                    .map(({ id, opacity, blur = 0, brightness = 100 }, i) => (
                      <div className="ps-backdrop-layer" key={id}>
                        <div className="ps-row">
                          <strong>{id.startsWith("Custom:") ? "Custom image" : id.replace(":", " · ")}</strong>
                          <button
                            aria-label={"Raise " + id}
                            disabled={i === stack.length - 1}
                            onClick={() => shiftBackdrop(i, 1)}
                          >
                            ↑
                          </button>
                          <button
                            aria-label={"Lower " + id}
                            disabled={!i}
                            onClick={() => shiftBackdrop(i, -1)}
                          >
                            ↓
                          </button>
                          <button
                            aria-label={"Remove " + id}
                            onClick={() => toggleBackdrop(id)}
                          >
                            ×
                          </button>
                        </div>
                        <Slider
                          label="Opacity"
                          value={opacity}
                          unit="%"
                          change={(value) => patchBackdrop(id, { opacity: value }, `bd-op-${id}`)}
                        />
                        <Slider
                          label="Blur"
                          min={0}
                          max={24}
                          unit="px"
                          value={blur}
                          change={(value) => patchBackdrop(id, { blur: value }, `bd-bl-${id}`)}
                        />
                        <Slider
                          label="Bright"
                          min={30}
                          max={170}
                          unit="%"
                          value={brightness}
                          change={(value) => patchBackdrop(id, { brightness: value }, `bd-br-${id}`)}
                        />
                      </div>
                    ))
                    .reverse()}
                  {[
                    ["Wall", tiles],
                    ["Scene", sceneUrls],
                  ].map(([group, images]) => (
                    <React.Fragment key={group}>
                      <b>{group === "Wall" ? "Wall tiles" : "Pixel scenes"}</b>
                      <div className="ps-scenes ps-backdrops">
                        {Object.entries(images).map(([name, src]) => {
                          const id = group + ":" + name;
                          return (
                            <button
                              key={id}
                              aria-label={group + " " + name}
                              aria-pressed={stack.some((b) => b.id === id)}
                              onClick={() => toggleBackdrop(id)}
                            >
                              <img alt="" src={src} loading="lazy" />
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </React.Fragment>
                  ))}
                </>
              ) : (
                <TemplateBrowser
                  pack={pack}
                  variant={variant}
                  count={count}
                  height={height}
                  independent={independent}
                  photos={previewPhotos}
                  layersLength={layers.length}
                  prefs={templatePrefs}
                  Preview={Preview}
                  onVary={(v) => {
                    vary(v);
                    if (layers.length) {
                      edit(applyThemeStyle(project, pack, v));
                    }
                  }}
                  onApplyTemplate={(name) => tryTemplate(name)}
                  onApplyStyleAll={() => {
                    edit(applyThemeStyleScoped(project, pack, variant, { scope: "all" }));
                    note(`Styled every slide with ${pack}.`);
                  }}
                  onApplyStyleSlide={() => {
                    edit(
                      applyThemeStyleScoped(project, pack, variant, {
                        scope: "slide",
                        slideIndex: page,
                      }),
                    );
                    note(`Styled slide ${page + 1} with ${pack}.`);
                  }}
                  onAddSeamAccents={() => {
                    edit(autoSeamAccents(project, "#f68449", uid));
                    note("Added accents across slide seams.");
                  }}
                  onToggleFavorite={(id) =>
                    setTemplatePrefs((prev) => toggleFavoriteTemplate(prev, id))
                  }
                />
              )}
            </>
          )}

          {tab === "Photos" && (
            <>
              <div className="ps-row">
                <button className="ps-cta" onClick={() => openFile("photos")}>
                  + Upload
                </button>
                <button onClick={() => cameraInput.current.click()}>
                  Camera
                </button>
              </div>
              <button
                disabled={!photos.length}
                onClick={() => {
                  const hasExtras = layers.some((l) => l.type === "text" || l.type === "sticker" || l.type === "scrap");
                  if (
                    hasExtras &&
                    !window.confirm("Auto layout rebuilds the collage from your photos. Continue?")
                  )
                    return;
                  arrange(pack, photos, (variant + 1) % 3);
                }}
              >
                Auto layout · {photos.length} photos
              </button>
              <Fold title="Panorama & invite QR">
                <div className="ps-row">
                  <button onClick={() => panoFile.current.click()}>
                    Split panorama
                  </button>
                  <select
                    aria-label="Panorama slices"
                    value={panoSlices}
                    onChange={(e) => setPanoSlices(+e.target.value)}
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
                      insert({
                        type: "qr",
                        url,
                        w: 420,
                        h: 420,
                        bg: "#ffe9cb",
                        fg: "#101421",
                        shadow: true,
                      });
                      note("Added guest invite QR card.");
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
                      onClick={() => setInboxFilter(t)}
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
                      onClick={() => run(() => inbox(p))}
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
                        onClick={() => run(() => inboxPhotoOnly(p))}
                      >
                        Image only
                      </button>
                    )}
                    {p.type === "Voice" && (
                      <button
                        className="ps-mem-sub"
                        onClick={() =>
                          insert({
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
                          insert({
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
                    onClick={() => run(() => addImage(src))}
                  >
                    <img alt={name} src={src} loading="lazy" />
                    {name}
                  </button>
                ))}
              </div>
            </>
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
            <>
              <div className="ps-row">
                <button className="ps-cta" onClick={() => openFile("cut")}>
                  Make sticker
                </button>
                <button onClick={() => openFile("sticker")}>+ PNG</button>
              </div>
              {allCustomStickers.length > 0 && (
                <>
                  <b>My stickers</b>
                  <div className="ps-scenes ps-custom-stickers">
                    {allCustomStickers.map((item, i) => (
                      <div className="ps-custom-item" key={item.id || item.src.slice(0, 48) + i}>
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/x-poster-asset",
                              JSON.stringify({ kind: "sticker", src: item.src }),
                            );
                            e.dataTransfer.effectAllowed = "copy";
                          }}
                          onClick={() => run(() => addImage(item.src, "sticker"))}
                        >
                          <img src={item.src} alt={"My sticker " + (i + 1)} />
                        </button>
                        <button
                          className="ps-custom-del"
                          aria-label="Remove custom sticker"
                          onClick={async () => {
                            if (item.id) await removeStickerFromLibrary(item.id);
                            setSharedStickers((prev) => prev.filter((s) => s.src !== item.src));
                            edit({
                              custom: (project.custom || []).filter((x) => x !== item.src),
                            });
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <StickerPicker
                className="ps-stickers"
                onPick={(symbol) =>
                  insert({ type: "sticker", symbol, w: 240, h: 240 })
                }
              />
              <b>Scrapbook</b>
              <div className="ps-scraps">
                {Object.entries(scrapSizes).map(([scrap, [w, h]]) => {
                  const col = scrap === "Tape" ? "#edd299" : "#ed7147";
                  return (
                    <button
                      key={scrap}
                      onClick={() =>
                        insert({
                          type: "scrap",
                          scrap,
                          w,
                          h,
                          color: col,
                          angle: -8,
                        })
                      }
                    >
                      <ScrapIcon kind={scrap} color={col} />
                      <span>{scrap}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === "Draw" && (
            <>
              <div className="guest ps-guest">
                <Doodle key={project.id} media={drawing} set={draw} paper={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"} />
              </div>
              <small>
                Background matches your current slide for contrast. Exported stickers stay transparent.
              </small>
              <button
                className="ps-cta"
                disabled={!drawing.src}
                onClick={() =>
                  run(async () => {
                    await addImage(drawing.src, "sticker", true);
                    draw({});
                  })
                }
              >
                Add drawing as sticker
              </button>
            </>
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
            <>
              <div className="ps-edit-bar">
                <button type="button" onClick={() => show("Layers")}>← Layers</button>
                <div className="ps-space" />
                <button
                  type="button"
                  title="Copy style"
                  aria-label="Copy layer style"
                  onClick={() => {
                    const clip = copyLayerStyle(active);
                    setCopiedStyle(clip);
                    note(`Copied ${active.type} style.`);
                  }}
                >
                  Style
                </button>
                <button type="button" title="Duplicate" aria-label="Copy layer" onClick={duplicateActive}>
                  <Icon name="duplicate" size={14} />
                </button>
                <button
                  type="button"
                  title={active.locked ? "Unlock" : "Lock"}
                  aria-label={active.locked ? "Unlock layer" : "Lock layer"}
                  aria-pressed={!!active.locked}
                  onClick={() => patch({ locked: !active.locked })}
                >
                  <Icon name={active.locked ? "lock" : "unlock"} size={14} />
                </button>
                <button
                  type="button"
                  title={active.hidden ? "Show" : "Hide"}
                  aria-label={active.hidden ? "Show layer" : "Hide layer"}
                  aria-pressed={!!active.hidden}
                  onClick={() => patch({ hidden: !active.hidden })}
                >
                  <Icon name={active.hidden ? "eyeOff" : "eye"} size={14} />
                </button>
                <button
                  type="button"
                  className="is-danger"
                  title="Delete"
                  aria-label="Delete layer"
                  onClick={() => deleteLayer(active)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>

              <div className="ps-seg" role="tablist" aria-label="Layer options">
                {(active.type === "photo" ? ["Style", "Adjust", "Arrange"] : ["Style", "Arrange"]).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={activeEditTab === t}
                    aria-pressed={activeEditTab === t}
                    onClick={() => setEditTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {activeEditTab === "Style" && active.type === "text" && (
                <>
                  <textarea
                    ref={textAreaRef}
                    aria-label="Post text"
                    rows={3}
                    maxLength={300}
                    value={active.text}
                    onChange={(e) => patch({ text: e.target.value }, "text")}
                  />
                  {choice("Font", "font", fontList)}
                  <div className="ps-row" role="group" aria-label="Text alignment and weight">
                    {["left", "center", "right"].map((al) => (
                      <button
                        key={al}
                        aria-pressed={(active.align || "center") === al}
                        onClick={() => patch({ align: al })}
                      >
                        {al === "left" ? "L" : al === "right" ? "R" : "C"}
                      </button>
                    ))}
                    <button
                      aria-pressed={!!active.bold}
                      onClick={() => patch({ bold: !active.bold })}
                    >
                      B
                    </button>
                    <button
                      aria-pressed={!!active.italic}
                      onClick={() => patch({ italic: !active.italic })}
                    >
                      I
                    </button>
                    <button
                      aria-pressed={!!active.uppercase}
                      onClick={() => patch({ uppercase: !active.uppercase })}
                    >
                      AA
                    </button>
                  </div>
                  <div className="ps-row" role="group" aria-label="Text box style">
                    {[
                      ["none", "Plain"],
                      ["solid", "Fill"],
                      ["dark", "Pill"],
                      ["outline", "Edge"],
                    ].map(([mode, lbl]) => (
                      <button
                        key={mode}
                        aria-pressed={(active.box || "none") === mode}
                        onClick={() => patch({ box: mode })}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  {color("Text colour", "color")}
                  <SwatchRow
                    label="Text colour"
                    value={active.color}
                    onChange={(c) => patch({ color: c })}
                  />
                  <div className="ps-row ps-wrap">
                    <button
                      type="button"
                      aria-pressed={!!active.outline}
                      onClick={() =>
                        patch({ outline: active.outline ? null : "#141521" })
                      }
                    >
                      Outline
                    </button>
                    <button
                      type="button"
                      aria-pressed={!!active.shadow}
                      onClick={() => patch({ shadow: !active.shadow })}
                    >
                      Shadow
                    </button>
                    <button
                      type="button"
                      onClick={() => fitTextLayerNow(active)}
                    >
                      Fit now
                    </button>
                    <button
                      type="button"
                      aria-pressed={!!active.autoFit}
                      onClick={() => {
                        const next = !active.autoFit;
                        if (next) {
                          const fitted = computeAutoFitSize(active, measureLayerText);
                          patch({ autoFit: true, ...(fitted || {}) });
                        } else {
                          patch({ autoFit: false });
                        }
                      }}
                    >
                      Auto-fit
                    </button>
                  </div>
                  <Fold title="Typography details">
                    {active.outline && color("Edge", "outline")}
                    {active.outline && slider("Edge width", "outlineWidth", 8.5, 2, 22, 0.5, "%")}
                    {slider("Line gap", "lineHeight", 1, 0.8, 1.8, 0.05)}
                    {slider("Spacing", "letterSpacing", 0, -4, 18, 1, "px")}
                    {slider("Curve", "curve", 0, -100, 100, 1, "%")}
                  </Fold>
                </>
              )}

              {activeEditTab === "Style" && active.type === "photo" && (
                <>
                  <div className="ps-row ps-wrap">
                    <button type="button" className="ps-cta" onClick={() => openFile("replace")}>
                      Replace photo
                    </button>
                    <button type="button" disabled={active.locked} onClick={enterCropMode}>
                      <Icon name="crop" size={14} /> Crop &amp; focus
                    </button>
                    <button type="button" disabled={!active.src} onClick={() => cutout(active.src)}>
                      Make sticker
                    </button>
                  </div>
                  {choice("Frame", "frame", ["None", "White", "Polaroid", "Film"])}
                  {choice("Shape", "mask", [
                    "None",
                    "Oval",
                    "Pill",
                    "Arch",
                    "Torn",
                    "Heart",
                    "Star",
                    "Blob",
                  ])}
                  <div className="ps-row">
                    <button
                      type="button"
                      aria-pressed={(active.fit || "cover") === "cover"}
                      onClick={() => patch({ fit: "cover" })}
                    >
                      Fill frame
                    </button>
                    <button
                      type="button"
                      aria-pressed={active.fit === "contain"}
                      onClick={() => patch({ fit: "contain" })}
                    >
                      Fit inside
                    </button>
                  </div>
                  <div className="ps-row ps-wrap" role="group" aria-label="Corner presets">
                    {CORNER_PRESETS.map((cp) => {
                      const targetVal = resolveCornerPreset(cp.value, active.w, active.h);
                      const isMatch = Math.round(clampCornerRadius(active.radius || 0, active.w, active.h)) === targetVal;
                      return (
                        <button
                          key={cp.id}
                          type="button"
                          aria-pressed={isMatch}
                          onClick={() => patch({ radius: targetVal })}
                        >
                          {cp.label}
                        </button>
                      );
                    })}
                  </div>
                  <Slider
                    label="Corners"
                    value={clampCornerRadius(active.radius || 0, active.w, active.h)}
                    min={0}
                    max={Math.max(1, Math.round(maxCornerRadius(active.w, active.h)))}
                    step={1}
                    unit="px"
                    change={(v) => patch({ radius: clampCornerRadius(v, active.w, active.h) }, "radius")}
                  />
                  {active.src && (
                    <Fold title="Extract colors">
                      <div className="ps-row ps-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            run(async () => {
                              let cols = paletteCacheRef.current.get(active.src);
                              if (!cols) {
                                cols = await extractImagePalette(active.src, 5);
                                paletteCacheRef.current.set(active.src, cols);
                              }
                              setExtractedPalette(cols);
                              note("Pick a target and tap any swatch.");
                            })
                          }
                        >
                          Palette from photo
                        </button>
                        {extractedPalette.length > 0 && (
                          <button
                            type="button"
                            className="ps-cta"
                            onClick={() => {
                              const roles = paletteRoles(extractedPalette);
                              edit(
                                applyPaletteTarget(project, roles, {
                                  target: "match",
                                  slideIndex: page,
                                }),
                              );
                              note(`Matched slide ${page + 1} to photo palette.`);
                            }}
                          >
                            Match this slide
                          </button>
                        )}
                      </div>
                      {extractedPalette.length > 0 && (
                        <>
                          <div className="ps-row" role="group" aria-label="Palette target">
                            {[
                              ["paper", "Paper"],
                              ["text", "Text"],
                              ["accent", "Accent"],
                            ].map(([id, label]) => (
                              <button
                                key={id}
                                type="button"
                                aria-pressed={paletteTarget === id}
                                onClick={() => setPaletteTarget(id)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <div className="ps-swatches" role="group" aria-label="Extracted photo palette">
                            {extractedPalette.map((c) => (
                              <button
                                key={c}
                                type="button"
                                title={`Apply ${c} to ${paletteTarget}`}
                                aria-label={`Apply ${c} to ${paletteTarget}`}
                                style={{ background: c }}
                                onClick={() => {
                                  edit(
                                    applyPaletteTarget(project, c, {
                                      target: paletteTarget,
                                      slideIndex: page,
                                    }),
                                  );
                                  note(`Applied ${c} to ${paletteTarget}.`);
                                }}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </Fold>
                  )}
                </>
              )}

              {activeEditTab === "Style" && active.type === "scrap" && (
                <>
                  {color("Colour", "color")}
                  <SwatchRow
                    label="Scrap colour"
                    value={active.color}
                    onChange={(c) => patch({ color: c })}
                  />
                  {active.scrap === "Tape" && (
                    <div className="ps-row ps-wrap" role="group" aria-label="Washi tape pattern">
                      {["stripes", "dots", "grid", "gingham", "hearts"].map((pat) => (
                        <button
                          key={pat}
                          aria-pressed={(active.pattern || "stripes") === pat}
                          onClick={() => patch({ pattern: pat })}
                        >
                          {pat[0].toUpperCase() + pat.slice(1)}
                        </button>
                      ))}
                    </div>
                  )}
                  {active.scrap === "Ticket" && (
                    <label className="ps-choice">
                      <span>Ticket text</span>
                      <input
                        type="text"
                        maxLength={24}
                        value={active.ticketText ?? "ADMIT ONE"}
                        onChange={(e) => patch({ ticketText: e.target.value }, "ticketText")}
                      />
                    </label>
                  )}
                  {active.scrap === "Stamp" && (
                    <label className="ps-choice">
                      <span>Stamp text</span>
                      <input
                        type="text"
                        maxLength={12}
                        placeholder="e.g. 2026"
                        value={active.stampText ?? ""}
                        onChange={(e) => patch({ stampText: e.target.value }, "stampText")}
                      />
                    </label>
                  )}
                </>
              )}

              {activeEditTab === "Style" && !["text", "photo", "scrap"].includes(active.type) && (
                <small>Use Arrange to resize, rotate, blend, or align this layer.</small>
              )}

              {activeEditTab === "Adjust" && active.type === "photo" && (
                <>
                  <div className="ps-row">
                    <button
                      className="ps-compare-btn"
                      aria-pressed={!!active.compareOriginal}
                      onClick={() =>
                        set({
                          ...project,
                          layers: layers.map((o) =>
                            o === active
                              ? { ...o, compareOriginal: !o.compareOriginal }
                              : o,
                          ),
                        })
                      }
                    >
                      {active.compareOriginal ? "Show edited" : "Compare original"}
                    </button>
                    <button
                      onClick={() =>
                        patch({
                          filter: "Original",
                          brightness: 100,
                          contrast: 100,
                          saturation: 100,
                          warmth: 0,
                          fade: 0,
                          vignette: 0,
                          grain: 0,
                          compareOriginal: false,
                        })
                      }
                    >
                      Reset
                    </button>
                  </div>
                  <div className="ps-filter-chips" role="group" aria-label="Photo filter">
                    {Object.keys(photoFilters).map((name) => (
                      <button
                        key={name}
                        aria-pressed={(active.filter || "Original") === name}
                        onClick={() => patch({ filter: name })}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  {slider("Brightness", "brightness", 100, 10, 200, 1, "%")}
                  {slider("Contrast", "contrast", 100, 0, 200, 1, "%")}
                  {slider("Saturation", "saturation", 100, 0, 200, 1, "%")}
                  {slider("Warmth", "warmth", 0, -100, 100, 1)}
                  <Fold title="Film look (fade, vignette, grain)">
                    {slider("Fade", "fade", 0, 0, 100, 1, "%")}
                    {slider("Vignette", "vignette", 0, 0, 100, 1, "%")}
                    {slider("Grain", "grain", 0, 0, 100, 1, "%")}
                  </Fold>
                  <Fold title="Crop & zoom">
                    <div className="ps-row">
                      <button
                        type="button"
                        className="ps-cta"
                        disabled={active.locked}
                        onClick={enterCropMode}
                      >
                        <Icon name="crop" size={14} /> Crop &amp; focus
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ zoom: 1, panX: 0, panY: 0, fit: "cover" })}
                      >
                        Reset crop
                      </button>
                    </div>
                    {slider("Width", "w", 800, 50, Math.max(2400, active.w), 1, "px")}
                    {slider("Height", "h", 800, 50, Math.max(2400, active.h), 1, "px")}
                    <Slider
                      label="Zoom"
                      min={100}
                      max={300}
                      unit="%"
                      value={(active.zoom ?? 1) * 100}
                      change={(v) => patch({ zoom: v / 100 }, "zoom")}
                    />
                    {slider("Pan X", "panX", 0, -100, 100, 1, "%")}
                    {slider("Pan Y", "panY", 0, -100, 100, 1, "%")}
                  </Fold>
                </>
              )}

              {activeEditTab === "Arrange" && (
                <>
                  <AlignSnapControls
                    selectionCount={multiIds.length > 1 ? multiIds.length : 1}
                    safeZone={safeZone}
                    alignRef={alignRef}
                    snapSettings={snapSettings}
                    onSetSafeZone={setSafeZone}
                    onSetAlignRef={setAlignRef}
                    onUpdateSnap={updateSnapSettings}
                    onAlign={(mode) => {
                      const ids = multiIds.length > 1 ? multiIds : [active.id];
                      const reference = multiIds.length > 1 ? alignRef : "slide";
                      edit({
                        layers: alignLayers(layers, ids, mode, {
                          height,
                          count,
                          safeZone,
                          reference,
                          keyId: active.id,
                        }),
                      });
                    }}
                    onDistribute={(axis, mode) => {
                      edit({
                        layers: distributeLayersAdvanced(layers, multiIds, axis, mode),
                      });
                    }}
                  />
                  <div className="ps-row">
                    <button disabled={activeIdx <= 0} onClick={() => sendTo("back")}>
                      Back
                    </button>
                    <button disabled={activeIdx <= 0} onClick={() => reorder(-1)}>
                      Lower
                    </button>
                    <button
                      disabled={activeIdx >= layers.length - 1}
                      onClick={() => reorder(1)}
                    >
                      Raise
                    </button>
                    <button
                      disabled={activeIdx >= layers.length - 1}
                      onClick={() => sendTo("front")}
                    >
                      Front
                    </button>
                  </div>
                  <Slider
                    label="Size"
                    min={35}
                    max={Math.max(2400, active.w)}
                    unit="px"
                    value={active.w}
                    change={(w) => patch({ w, h: (w * active.h) / active.w }, "size")}
                  />
                  {slider("Rotate", "angle", 0, -180, 180, 1, "°")}
                  <div className="ps-row" role="group" aria-label="Quick rotations">
                    {[-90, -45, 0, 45, 90, 180].map((deg) => (
                      <button
                        key={deg}
                        aria-pressed={Math.round(active.angle || 0) === deg}
                        onClick={() => {
                          patch({ angle: deg });
                          setSnapGuide({ x: false, y: false, angle: deg });
                          flashHud(`${deg}°`);
                        }}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                  {slider("Opacity", "opacity", 100, 0, 100, 1, "%")}
                  {choice("Blend", "blend", [
                    "source-over",
                    "multiply",
                    "screen",
                    "overlay",
                    "soft-light",
                  ])}
                  <div className="ps-row">
                    <button
                      aria-pressed={!!active.flip}
                      disabled={active.type === "text"}
                      onClick={() => patch({ flip: !active.flip })}
                    >
                      Flip H
                    </button>
                    <button
                      aria-pressed={!!active.flipY}
                      disabled={active.type === "text"}
                      onClick={() => patch({ flipY: !active.flipY })}
                    >
                      Flip V
                    </button>
                    <button
                      aria-pressed={!!active.shadow}
                      onClick={() => patch({ shadow: !active.shadow })}
                    >
                      Shadow
                    </button>
                  </div>
                  {count > 1 && (
                    <button
                      onClick={() => {
                        const curPage = active.page ?? pageOf(active.x, count);
                        const dest = (curPage + 1) % count;
                        const relX = active.x - curPage * 1080;
                        const hasThreads = (project.threads || []).some(
                          (t) => t.a === active.id || t.b === active.id,
                        );
                        if (
                          independent &&
                          hasThreads &&
                          !window.confirm("Moving this layer to another slide will remove its threads. Continue?")
                        )
                          return;
                        patch({
                          x: dest * 1080 + clamp(relX, 1, 1079),
                          page: independent ? dest : undefined,
                        });
                        navigate(dest);
                        select(active.id);
                      }}
                    >
                      Move to slide {(((active.page ?? pageOf(active.x, count)) + 1) % count) + 1} →
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </aside>
      </div>

      <input type="file" ref={file} hidden accept="image/*" onChange={upload} />
      <input
        type="file"
        ref={cameraInput}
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
        ref={backdropFile}
        hidden
        accept="image/*"
        onChange={uploadBackdrop}
      />
      <input
        type="file"
        ref={panoFile}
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
        ref={importFile}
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
      {chooserOpen && (
        <div
          className="ps-chooser-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="New post chooser"
          onClick={(e) => {
            if (e.target === e.currentTarget) setChooserOpen(false);
          }}
        >
          <div className="ps-chooser">
            <div className="ps-row">
              <strong>New post</strong>
              <div className="ps-space" />
              <button
                type="button"
                aria-label="Close new post chooser"
                onClick={() => setChooserOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="ps-chooser-grid">
              <button
                type="button"
                onClick={async () => {
                  setChooserOpen(false);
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
                    setChooserOpen(false);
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
                  setChooserOpen(false);
                  setYearlyOpen(true);
                }}
              >
                <strong>Yearly dump</strong>
                <small>12-month timeline or grid collage</small>
              </button>
              {handle && (
                <button
                  type="button"
                  onClick={async () => {
                    setChooserOpen(false);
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
                    setChooserOpen(false);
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
              !window.confirm("Replace your current draft with this yearly dump timeline? (You can Undo afterward.)")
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
              x: clamp(sheetLayer.x + 40, left + 1, independent ? left + 1079 : count * 1080 - 1),
              y: clamp(sheetLayer.y + 40, 0, height),
              page: independent ? copyPage : undefined,
            });
          }}
          onBringForward={() => reorder(1, sheetLayer)}
          onSendBackward={() => reorder(-1, sheetLayer)}
          onToggleLock={() =>
            edit({ layers: setLayersLocked(layers, [sheetLayer.id], !sheetLayer.locked) })
          }
          onToggleHide={() =>
            edit({ layers: setLayersHidden(layers, [sheetLayer.id], !sheetLayer.hidden) })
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
    </div>
  );
}
