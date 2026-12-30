export const GESTURE_HINT_KEY = "poster:studio:gesture-hint";
export const LONG_PRESS_MS = 450;
export const LONG_PRESS_MOVE_PX = 8;

/**
 * Gesture states:
 * "idle" | "pressing" | "moving" | "pinching-layer" | "pinching-canvas" | "cropping"
 */
export function nextGestureState(current, event) {
  switch (event.type) {
    case "crop-enter":
      return "cropping";
    case "crop-exit":
      return "idle";
    case "pointer-down":
      if (current === "cropping") return "cropping";
      if (event.pointerCount >= 2) {
        return event.onLayer ? "pinching-layer" : "pinching-canvas";
      }
      if (event.allowLongPress) return "pressing";
      return event.onLayer ? "moving" : "idle";
    case "pointer-move":
      if (current === "pressing" && event.distance >= LONG_PRESS_MOVE_PX) {
        return "moving";
      }
      return current;
    case "long-press-fire":
      return current === "pressing" ? "idle" : current;
    case "pointer-up":
      if (current === "cropping") return "cropping";
      if (event.pointerCount >= 2) return current;
      if (event.pointerCount === 1) {
        return event.onLayer ? "moving" : "idle";
      }
      return "idle";
    case "cancel":
      return current === "cropping" ? "cropping" : "idle";
    default:
      return current;
  }
}

export function shouldCancelLongPress(startX, startY, clientX, clientY, threshold = LONG_PRESS_MOVE_PX) {
  return Math.hypot(clientX - startX, clientY - startY) >= threshold;
}

/**
 * Zoom the canvas around a two-finger midpoint while keeping the focal world point steady.
 */
export function computeCanvasPinchZoom(opts) {
  const {
    startZoom,
    startDistance,
    nextDistance,
    minZoom = 0.5,
    maxZoom = 3,
    midClientX,
    midClientY,
    containerLeft,
    containerTop,
    startScrollLeft,
    startScrollTop,
  } = opts;
  const safeStartDist = Math.max(1, startDistance || 1);
  const ratio = Math.max(0.2, (nextDistance || safeStartDist) / safeStartDist);
  const zoom = Math.max(minZoom, Math.min(maxZoom, Math.round(startZoom * ratio * 100) / 100));
  const scale = zoom / Math.max(0.01, startZoom);
  const focalX = midClientX - containerLeft;
  const focalY = midClientY - containerTop;
  const scrollLeft = Math.max(0, (startScrollLeft + focalX) * scale - focalX);
  const scrollTop = Math.max(0, (startScrollTop + focalY) * scale - focalY);
  return { zoom, scrollLeft, scrollTop };
}

export function isGestureHintDismissed(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(GESTURE_HINT_KEY) === "dismissed";
  } catch {
    return false;
  }
}

export function dismissGestureHint(storage = globalThis.localStorage) {
  try {
    storage?.setItem(GESTURE_HINT_KEY, "dismissed");
  } catch {
    /* ignore */
  }
}
