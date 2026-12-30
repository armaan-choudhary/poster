import { useEffect, useRef } from "react";
import { pair, transformLayer } from "../../lib/studioGestures.mjs";
import {
  LONG_PRESS_MS,
  computeCanvasPinchZoom,
  shouldCancelLongPress,
} from "../../lib/studioTouch.mjs";
import {
  clamp,
  hit,
  pageOf,
  snapAngle,
} from "../../lib/postProject.mjs";
import {
  boundsOf,
  clampLayerDelta,
  snapMove,
  unionBounds,
} from "../../lib/studioAlign.mjs";

export default function useStudioGestures({
  trackRef,
  areaRef,
  trashRef,
  dragRef,
  factor,
  width,
  zoom,
  setZoom,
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
  setMoving,
  setSheetLayerId,
  setSnapGuide,
  snapSettings,
  safeZone,
  flashHud,
  setOverTrash,
  setProject,
  remember,
  edit,
  show,
  note,
  enterCropMode,
  setInlineEdit,
  visible,
  clearGuides,
}) {
  const fingers = useRef(new Map());
  const canvasPinchRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const longPressStartRef = useRef(null);
  const suppressNextTapRef = useRef(false);
  const lastTap = useRef({ time: 0, id: null });
  const wheelEdit = useRef(null);

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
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
    const r = trackRef.current.getBoundingClientRect();
    const point = { x: (e.clientX - r.left) / factor, y: (e.clientY - r.top) / factor };
    const points = fingers.current;
    points.set(e.pointerId, point);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (points.size === 2) {
      clearLongPress();
      clearGuides();
      const d = dragRef.current;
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
        const areaRect = areaRef.current.getBoundingClientRect();
        canvasPinchRef.current = {
          startZoom: zoom,
          startDistance: pInfo.distance,
          midClientX: pInfo.x,
          midClientY: pInfo.y,
          containerLeft: areaRect.left,
          containerTop: areaRect.top,
          startScrollLeft: areaRef.current.scrollLeft,
          startScrollTop: areaRef.current.scrollTop,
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
    dragRef.current = {
      before: project,
      layer,
      base: layer,
      point,
      mode: handleMode || "move",
      changed: false,
      clientX: e.clientX,
      clientY: e.clientY,
      left: areaRef.current.scrollLeft,
      top: areaRef.current.scrollTop,
      page,
    };
    if (layer && tool === "Threads" && !closed) {
      clearLongPress();
      threads.tap(layer);
      dragRef.current = null;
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
      setMoving(true);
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
    const d = dragRef.current;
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
    const r = trackRef.current.getBoundingClientRect();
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
      setZoom(res.zoom);
      requestAnimationFrame(() => {
        if (areaRef.current) {
          areaRef.current.scrollLeft = res.scrollLeft;
          areaRef.current.scrollTop = res.scrollTop;
        }
      });
      return;
    }

    if (!d.layer) {
      if (points.size > 1 || points.keys().next().value !== e.pointerId) return;
      if (Math.hypot(dx, dy) > 4) d.changed = true;
      areaRef.current.scrollLeft = d.left - dx;
      areaRef.current.scrollTop = d.top - dy;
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
    setProject({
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
    const d = dragRef.current;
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
      dragRef.current = null;
      setMoving(false);
      return;
    }
    suppressNextTapRef.current = false;
    if (e.type === "pointercancel") {
      points.clear();
      if (d.changed && d.layer) setProject(d.before);
    } else if (points.size) {
      d.pinch = null;
      d.mode = "move";
      d.point = points.values().next().value;
      const r = trackRef.current.getBoundingClientRect();
      d.clientX = r.left + d.point.x * factor;
      d.clientY = r.top + d.point.y * factor;
      d.left = areaRef.current.scrollLeft;
      d.top = areaRef.current.scrollTop;
      d.base = d.layer;
      return;
    } else if (!d.layer) {
      if (!d.changed && !isPanning) select(null);
      if (d.changed && count > 1 && zoom === 1) {
        const delta = areaRef.current.scrollLeft - d.left;
        const target = clamp(
          d.page +
            (Math.abs(delta) > Math.min(60, width * 0.2)
              ? Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta) / width))
              : 0),
          0,
          count - 1,
        );
        areaRef.current.scrollTo({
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
        enterCropMode(d.layer.id);
      }
    }
    clearGuides();
    setOverTrash(false);
    dragRef.current = null;
    setMoving(false);
  }

  useEffect(() => {
    const el = trackRef.current;
    if (!visible || !el || !active || active.locked || isPanning) return;
    function wheel(e) {
      if (dragRef.current || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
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
      setProject(next);
      flashHud(`${Math.round(layer.w)} × ${Math.round(layer.h)} · ${Math.round(layer.angle || 0)}°`);
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [visible, project, active, isPanning, zoom]);

  return { start, motion, finish, clearLongPress };
}
