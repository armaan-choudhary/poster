import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import StudioBar from "./StudioBar";
import { useThreads } from "./StudioThreads";
import {
  formatShortcutText,
  isEditableTarget,
  isInteractiveTarget,
  isMacPlatform,
  isShortcutsDialogOpen,
  toAriaKeyShortcuts,
} from "../lib/shortcuts.mjs";
import {
  compose,
  loadTemplatePrefs,
  recordRecentTemplate,
} from "../lib/postTemplates.mjs";
import {
  exportSlides,
  measureTextBounds,
  renderSlide,
} from "../lib/postRender";
import {
  loadSnapSettings,
  saveSnapSettings,
} from "../lib/studioAlign.mjs";
import { countSlidePaperOverrides } from "../lib/studioStyles.mjs";
import {
  computeAutoFitSize,
  loadSavedTextStyles,
} from "../lib/studioText.mjs";
import { isGestureHintDismissed } from "../lib/studioTouch.mjs";
import {
  blank,
  fontList,
  readPhoto,
  sample,
  starter,
  tools,
  uid,
} from "./studio/studioHelpers";
import StudioFormatBar from "./studio/StudioFormatBar";
import StudioPageStrip from "./studio/StudioPageStrip";
import StudioProjectMenu from "./studio/StudioProjectMenu";
import StudioStage from "./studio/StudioStage";
import StudioToolRail from "./studio/StudioToolRail";
import StudioSidePanel from "./studio/StudioSidePanel";
import StudioFileInputs from "./studio/StudioFileInputs";
import StudioOverlays from "./studio/StudioOverlays";
import useStudioHistory from "./studio/useStudioHistory";
import useStudioPersistence from "./studio/useStudioPersistence";
import useStudioGestures from "./studio/useStudioGestures";
import useStudioShortcuts from "./studio/useStudioShortcuts";
import useStudioFiles from "./studio/useStudioFiles";
import PostExportPopover from "./PostExportPopover";
import { loadVibes } from "../lib/postExtras";
import { inviteLink } from "../lib/links.mjs";
import { randomizeYearlyDump } from "../lib/yearlyDump.mjs";
import { buildStoryPreset } from "../lib/storyPresets.mjs";
import {
  backdropStack,
  changeMode,
  clamp,
  pageOf,
  resizePost,
  slideBgOf,
  toSingleMode,
} from "../lib/postProject.mjs";
import "../styles/postStudio.css";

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
    hudTimer = useRef(null);
  const sheetTriggerRef = useRef(null);
  const paletteCacheRef = useRef(new Map());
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
    [draftSearch, setDraftSearch] = useState(""),
    [inboxFilter, setInboxFilter] = useState("All"),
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
    [moving, move] = useState(false);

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

  const { history, projectRef, remember, edit, undo } = useStudioHistory({
    project,
    setProject: set,
    page,
    go,
    selected,
    select,
    setMultiIds,
  });

  const {
    list,
    sharedStickers,
    setSharedStickers,
    refreshDrafts,
    persist,
    loaded,
    saved,
  } = useStudioPersistence({
    scope,
    project,
    projectRef,
    setProject: set,
    initialStoryPreset,
    moving,
    note,
  });

  const closed = panel === "closed";
  const threads = useThreads(project, edit, tool === "Threads" && !closed);
  const threadStartLayer = threads.first;
  const { start, motion, finish, clearLongPress } = useStudioGestures({
    trackRef: track,
    areaRef: area,
    trashRef,
    dragRef: drag,
    factor,
    width,
    zoom,
    setZoom: magnify,
    cropState,
    page,
    active,
    layers,
    count,
    height,
    project,
    isPanning,
    tool,
    closed,
    threads,
    selected,
    multiIds,
    setMultiIds,
    select,
    setMoving: move,
    setSheetLayerId,
    setSnapGuide,
    snapSettings,
    safeZone,
    flashHud,
    setOverTrash,
    setProject: set,
    remember,
    edit,
    show,
    note,
    enterCropMode,
    setInlineEdit,
    visible,
    clearGuides,
  });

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

  function enterCropMode(layerId) {
    const id = typeof layerId === "string" ? layerId : active?.id;
    const target = id ? layers.find((l) => l.id === id) : active;
    if (!target || target.type !== "photo" || target.locked) return;
    clearGuides();
    clearLongPress();
    setInlineEdit(false);
    setCropState({ layerId: target.id, before: project });
    if (target.fit === "contain") {
      set({
        ...project,
        layers: layers.map((l) => (l.id === target.id ? { ...l, fit: "cover" } : l)),
      });
    }
  }

  function doneCropMode() {
    if (!cropState) return;
    if (projectRef.current !== cropState.before) remember(cropState.before);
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

  useLayoutEffect(() => {
    const obs = new ResizeObserver(
      ([e]) =>
        e.contentRect.width &&
        measure([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(area.current);
    return () => obs.disconnect();
  }, []);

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

  useStudioShortcuts({
    visible,
    onOpenShortcuts,
    cut,
    busy,
    igPreview,
    yearlyOpen,
    chooserOpen,
    inlineEdit,
    sheetLayerId,
    undo,
    saveSnapshot,
    layers,
    setExportOpen,
    active,
    duplicateActive,
    menus,
    railTabRefs,
    cropState,
    cancelCropMode,
    projectMenuOpen,
    setProjectMenuOpen,
    exportOpen,
    threadStartLayer,
    threads,
    selected,
    multiIds,
    setMultiIds,
    select,
    setFocusCanvas,
    count,
    navigate,
    page,
    edit,
    deleteLayer,
    sendTo,
    reorder,
    patch,
    flashHud,
    height,
  });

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

  const {
    addImage,
    handleFiles,
    upload,
    uploadBackdrop,
    inbox,
    inboxPhotoOnly,
  } = useStudioFiles({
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
    actionRef: action,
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
  });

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

  function resetCanvas() {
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
  }

  function handleResize(nextHeight, label) {
    edit(resizePost(project, nextHeight));
    magnify(1);
    if (label) {
      note(label === "Story" ? "Switched to 9:16 Story" : "Switched to 4:5 Post");
    }
  }

  function handleModeChange(mode) {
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
  }

  function handleRandomise() {
    const url = handle ? inviteLink(location.origin + "/w/" + handle) : "";
    edit(randomizeYearlyDump(project, { posts, inviteUrl: url, makeId: uid }));
    note("Randomised timeline layouts!");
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
      className={
        "ps" +
        (dropActive ? " is-drop" : "") +
        (cropState ? " is-cropping" : "")
      }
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
    >
      <StudioBar
        close={leave}
        undo={history.current.past.length ? () => undo(false) : null}
        redo={history.current.future.length ? () => undo(true) : null}
        focus={focusCanvas}
        onToggleFocus={() => setFocusCanvas((v) => !v)}
        onSetFocus={setFocusCanvas}
        projectMenu={
          <StudioProjectMenu
            project={project}
            height={height}
            count={count}
            layers={layers}
            stack={stack}
            busy={busy}
            open={projectMenuOpen}
            menuRef={projectMenuRef}
            onToggle={() => setProjectMenuOpen((v) => !v)}
            onNewPost={() => {
              setProjectMenuOpen(false);
              setChooserOpen(true);
            }}
            onOpenDrafts={async () => {
              setProjectMenuOpen(false);
              if (await persist()) {
                await refreshDrafts();
                show("Drafts");
              }
            }}
            onSaveSnapshot={() => {
              setProjectMenuOpen(false);
              saveSnapshot();
            }}
            onOpenShortcuts={
              onOpenShortcuts
                ? () => {
                    setProjectMenuOpen(false);
                    onOpenShortcuts();
                  }
                : null
            }
            onImport={() => {
              setProjectMenuOpen(false);
              importFile.current?.click();
            }}
            onReset={resetCanvas}
          />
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
          <StudioFormatBar
            count={count}
            height={height}
            independent={independent}
            busy={busy}
            safeZone={safeZone}
            zoom={zoom}
            isYearlyDump={!!project.yearlyDump}
            onResize={handleResize}
            onModeChange={handleModeChange}
            onToggleSafeZone={() => setSafeZone((v) => !v)}
            onRandomise={handleRandomise}
            onZoom={magnify}
          />
          <StudioStage
            areaRef={area}
            trackRef={track}
            trashRef={trashRef}
            sheetTriggerRef={sheetTriggerRef}
            dragRef={drag}
            project={project}
            layers={layers}
            active={active}
            count={count}
            height={height}
            width={width}
            factor={factor}
            size={size}
            page={page}
            moving={moving}
            isPanning={isPanning}
            safeZone={safeZone}
            snapGuide={snapGuide}
            inlineEdit={inlineEdit}
            setInlineEdit={setInlineEdit}
            patch={patch}
            tool={tool}
            closed={closed}
            threadStartLayer={threadStartLayer}
            cropState={cropState}
            cropLayer={cropLayer}
            doneCropMode={doneCropMode}
            cancelCropMode={cancelCropMode}
            set={set}
            overTrash={overTrash}
            hud={hud}
            dropActive={dropActive}
            showGestureHint={showGestureHint}
            setShowGestureHint={setShowGestureHint}
            isCoarsePointer={isCoarsePointer}
            go={go}
            start={start}
            motion={motion}
            finish={finish}
            setSheetLayerId={setSheetLayerId}
            duplicateActive={duplicateActive}
            deleteLayer={deleteLayer}
          />
          <StudioPageStrip
            project={project}
            layers={layers}
            count={count}
            page={page}
            zoom={zoom}
            pan={pan}
            dragSlideIdx={dragSlideIdx}
            pageStripRef={pageStripRef}
            onEdit={edit}
            onNavigate={navigate}
            onSetPan={panning}
            onSetDragSlideIdx={setDragSlideIdx}
          />
          <small className="ps-kbd-hint">
            Drag to move · Space+drag pan · {formatShortcutText("Alt+1", mac)}–7 tools · F focus · {formatShortcutText("Mod+S", mac)} snapshot · {formatShortcutText("Mod+E", mac)} export · ? shortcuts
          </small>
        </section>

        <StudioToolRail
          tools={tools}
          tab={tab}
          closed={closed}
          layers={layers}
          project={project}
          railCollapsed={railCollapsed}
          setRailCollapsed={setRailCollapsed}
          menus={menus}
          railTabRefs={railTabRefs}
          mac={mac}
        />

        <StudioSidePanel
          tab={tab}
          panel={panel}
          resizePanel={resizePanel}
          count={count}
          height={height}
          multiIds={multiIds}
          layers={layers}
          selected={selected}
          alignRef={alignRef}
          safeZone={safeZone}
          edit={edit}
          show={show}
          setEditTab={setEditTab}
          setMultiIds={setMultiIds}
          select={select}
          copiedStyle={copiedStyle}
          styleScope={styleScope}
          setStyleScope={setStyleScope}
          page={page}
          note={note}
          setCopiedStyle={setCopiedStyle}
          project={project}
          filteredDrafts={filteredDrafts}
          draftSearch={draftSearch}
          setDraftSearch={setDraftSearch}
          setChooserOpen={setChooserOpen}
          saveSnapshot={saveSnapshot}
          go={go}
          openProject={openProject}
          importFileRef={importFile}
          scope={scope}
          refreshDrafts={refreshDrafts}
          setProject={set}
          blankProject={blank}
          effectiveBg={effectiveBg}
          paperOverrideCount={paperOverrideCount}
          hasPerSlideBg={hasPerSlideBg}
          previewPhotos={previewPhotos}
          designTab={designTab}
          setDesignTab={setDesignTab}
          pack={pack}
          variant={variant}
          vary={vary}
          templatePrefs={templatePrefs}
          setTemplatePrefs={setTemplatePrefs}
          vibes={vibes}
          setVibes={setVibes}
          extractedPalette={extractedPalette}
          setExtractedPalette={setExtractedPalette}
          stack={stack}
          backdropFileRef={backdropFile}
          openFile={openFile}
          tryTemplate={tryTemplate}
          saveStack={saveStack}
          toggleBackdrop={toggleBackdrop}
          patchBackdrop={patchBackdrop}
          shiftBackdrop={shiftBackdrop}
          photos={photos}
          handle={handle}
          posts={posts}
          filteredPosts={filteredPosts}
          inboxFilter={inboxFilter}
          setInboxFilter={setInboxFilter}
          panoSlices={panoSlices}
          setPanoSlices={setPanoSlices}
          cameraInputRef={cameraInput}
          arrange={arrange}
          panoFileRef={panoFile}
          insert={insert}
          run={run}
          addImage={addImage}
          inbox={inbox}
          inboxPhotoOnly={inboxPhotoOnly}
          fontList={fontList}
          active={active}
          savedTextStyles={savedTextStyles}
          setSavedTextStyles={setSavedTextStyles}
          allCustomStickers={allCustomStickers}
          setSharedStickers={setSharedStickers}
          drawing={drawing}
          setDrawing={draw}
          threads={threads}
          choose={choose}
          navigate={navigate}
          deleteLayer={deleteLayer}
          independent={independent}
          activeEditTab={activeEditTab}
          activeIdx={activeIdx}
          setSafeZone={setSafeZone}
          setAlignRef={setAlignRef}
          snapSettings={snapSettings}
          updateSnapSettings={updateSnapSettings}
          textAreaRef={textAreaRef}
          patch={patch}
          cutout={cutout}
          duplicateActive={duplicateActive}
          sendTo={sendTo}
          reorder={reorder}
          enterCropMode={enterCropMode}
          fitTextLayerNow={fitTextLayerNow}
          measureLayerText={measureLayerText}
          paletteTarget={paletteTarget}
          setPaletteTarget={setPaletteTarget}
          paletteCacheRef={paletteCacheRef}
          setSnapGuide={setSnapGuide}
          flashHud={flashHud}
        />
      </div>

      <StudioFileInputs
        fileRef={file}
        cameraInputRef={cameraInput}
        backdropFileRef={backdropFile}
        panoFileRef={panoFile}
        importFileRef={importFile}
        upload={upload}
        uploadBackdrop={uploadBackdrop}
        run={run}
        handleFiles={handleFiles}
        panoSlices={panoSlices}
        height={height}
        edit={edit}
        count={count}
        layers={layers}
        navigate={navigate}
        note={note}
        openProject={openProject}
        persist={persist}
        refreshDrafts={refreshDrafts}
      />
      <StudioOverlays
        chooserOpen={chooserOpen}
        setChooserOpen={setChooserOpen}
        setYearlyOpen={setYearlyOpen}
        igPreview={igPreview}
        setIgPreview={setIgPreview}
        yearlyOpen={yearlyOpen}
        posts={posts}
        handle={handle}
        initialPost={initialPost}
        height={height}
        persist={persist}
        openProject={openProject}
        refreshDrafts={refreshDrafts}
        note={note}
        project={project}
        captionDraft={captionDraft}
        layers={layers}
        edit={edit}
        navigate={navigate}
        status={status}
        busy={busy}
        progress={progress}
        saved={saved}
        sheetLayer={sheetLayer}
        sheetTriggerRef={sheetTriggerRef}
        setSheetLayerId={setSheetLayerId}
        choose={choose}
        show={show}
        insert={insert}
        page={page}
        count={count}
        independent={independent}
        reorder={reorder}
        deleteLayer={deleteLayer}
        cut={cut}
        cutout={cutout}
        run={run}
        addImage={addImage}
      />
    </div>
  );
}
