import { SpeedMeter, glideTo, readTransform } from './sheet-drag';

interface Point { x: number; y: number }
interface Size { width: number; height: number }
interface Zoom extends Point { scale: number }

type Mode = 'idle' | 'pending' | 'ignored' | 'swipe' | 'pan' | 'pinch' | 'dismiss';

/** Space between two images while swiping. */
export const SLIDE_GAP = 16;

const REST: Zoom = { x: 0, y: 0, scale: 1 };
const MAX_SCALE = 6;
const DOUBLE_TAP_SCALE = 2.5;
const SLOP_PX = 8;
const TAP_MS = 300;
const DOUBLE_TAP_PX = 32;
/** Share of the finger's travel an image follows past the first or last one. */
const EDGE_RESISTANCE = 0.3;
const SETTLE_MS = 280;
const SETTLE = `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const between = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Size of an image shown whole inside the stage. */
export function containedSize(image: Size, stage: Size): Size {
  if (!image.width || !image.height) return stage;
  const fit = Math.min(stage.width / image.width, stage.height / image.height);
  return { width: image.width * fit, height: image.height * fit };
}

/** Keeps a zoomed image over the stage: no empty space opens while the image is larger than it. */
export function keepInStage(zoom: Zoom, image: Size, stage: Size): Zoom {
  return {
    scale: zoom.scale,
    x: clamp(zoom.x, Math.max(0, (image.width * zoom.scale - stage.width) / 2)),
    y: clamp(zoom.y, Math.max(0, (image.height * zoom.scale - stage.height) / 2)),
  };
}

/** Rescales so the image point under `from` ends under `to`. Points are relative to the stage center. */
export function zoomAround(zoom: Zoom, scale: number, from: Point, to: Point): Zoom {
  const ratio = scale / zoom.scale;
  return { scale, x: to.x - (from.x - zoom.x) * ratio, y: to.y - (from.y - zoom.y) * ratio };
}

/**
 * Which way a swipe goes: 1 for the next image, -1 for the previous, 0 to stay. It counts the
 * finger's own travel, so a quick swipe that catches a moving track still moves one image.
 */
export function swipeStep(dragged: number, speed: number, width: number): -1 | 0 | 1 {
  const end = glideTo(dragged, speed);
  // A flick back the other way cancels.
  if (Math.abs(end) < width * 0.35 || Math.sign(end) !== Math.sign(dragged)) return 0;
  return end < 0 ? 1 : -1;
}

/** Whether a downward pull released at `offset` closes the viewer. */
export function pullCloses(offset: number, speed: number, height: number): boolean {
  return speed > -0.1 && glideTo(offset, speed) > height * 0.18;
}

export interface ViewerGestureHandlers {
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
  onDismiss: () => void;
  onTap: () => void;
  onZoom: () => void;
}

interface ViewerElements {
  /** Takes the touches. */
  stage: HTMLElement;
  /** Holds the slides; moves while swiping and pulling down. */
  track: HTMLElement;
  /** Fades while pulling down. */
  backdrop: HTMLElement;
  /** Fades out as soon as a pull starts. */
  chrome: HTMLElement;
}

/**
 * Touch control of the full-screen viewer: swipe between images, pull down to close, pinch or
 * double tap to zoom, drag to look around. It writes transforms directly, so no frame of a
 * gesture waits for a render. Returns `detach`, and `resetZoom` for when the image changes.
 */
export function attachViewerGestures({ stage, track, backdrop, chrome }: ViewerElements, handlers: () => ViewerGestureHandlers) {
  const pointers = new Map<number, Point>();
  const speedX = new SpeedMeter();
  const speedY = new SpeedMeter();
  let mode: Mode = 'idle';
  let start: Point = REST;
  let startedAt = 0;
  /** Where the track or the zoomed image was when the current drag began. */
  let origin: Zoom = REST;
  let offset: Point = REST;
  let zoom: Zoom = REST;
  let pinch: { distance: number; middle: Point; zoom: Zoom } | null = null;
  let lastTap: { at: number; point: Point } | null = null;
  let tapTimer = 0;

  const layer = () => stage.querySelector<HTMLElement>('[data-current] [data-zoom]');
  const stageSize = (): Size => ({ width: stage.clientWidth, height: stage.clientHeight });
  const imageSize = (): Size => {
    const image = layer()?.querySelector('img');
    return containedSize({ width: image?.naturalWidth ?? 0, height: image?.naturalHeight ?? 0 }, stageSize());
  };
  const pointOf = (event: PointerEvent): Point => {
    const box = stage.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };

  const place = (element: HTMLElement | null, { x, y, scale }: Zoom, transition = 'none') => {
    if (!element) return;
    element.style.transition = transition;
    element.style.transform = x || y || scale !== 1 ? `translate3d(${x}px, ${y}px, 0) scale(${scale})` : '';
  };
  const setZoom = (next: Zoom, transition?: string) => {
    zoom = next;
    if (zoom.scale > 1) handlers().onZoom();
    place(layer(), zoom, transition);
  };
  const settleZoom = (target: Zoom) => {
    const scale = Math.min(MAX_SCALE, target.scale);
    setZoom(scale <= 1.05 ? REST : keepInStage({ ...target, scale }, imageSize(), stageSize()), SETTLE);
  };
  const settleTrack = () => {
    place(track, REST, SETTLE);
    backdrop.style.opacity = '';
    chrome.style.opacity = '';
  };
  const grabZoom = () => {
    const current = layer();
    if (!current) return;
    zoom = readTransform(current);
    place(current, zoom);
  };

  const startDrag = (next: Mode, point: Point, from: Zoom, at: number) => {
    mode = next;
    start = point;
    origin = from;
    offset = from;
    speedX.reset(point.x, at);
    speedY.reset(point.y, at);
  };

  const decide = (point: Point, at: number) => {
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP_PX) return;
    if (zoom.scale > 1) startDrag('pan', point, zoom, at);
    else if (Math.abs(dx) > Math.abs(dy)) startDrag('swipe', point, REST, at);
    else if (dy > 0) startDrag('dismiss', point, REST, at);
    else mode = 'ignored';
  };

  const swipe = (dx: number) => {
    const { hasPrevious, hasNext } = handlers();
    let x = origin.x + dx;
    if ((x > 0 && !hasPrevious) || (x < 0 && !hasNext)) x *= EDGE_RESISTANCE;
    offset = { x, y: 0 };
    place(track, { ...offset, scale: 1 });
  };

  const pullDown = (dx: number, dy: number) => {
    offset = { x: dx, y: Math.max(0, dy) };
    const pulled = Math.min(1, offset.y / stage.clientHeight);
    place(track, { ...offset, scale: 1 - pulled * 0.35 });
    backdrop.style.opacity = String(1 - pulled * 1.2);
    chrome.style.opacity = '0';
  };

  const pinchTo = () => {
    const [a, b] = [...pointers.values()];
    if (!pinch) return;
    const scale = Math.max(0.7, Math.min(MAX_SCALE * 1.2, (pinch.zoom.scale * distance(a, b)) / pinch.distance));
    setZoom(zoomAround(pinch.zoom, scale, pinch.middle, between(a, b)));
  };

  const step = (delta: -1 | 1) => {
    // The new image becomes the center slide first; then the track slides on from where the finger left it.
    const from = offset.x + delta * (stage.clientWidth + SLIDE_GAP);
    handlers().onStep(delta);
    place(track, { x: from, y: 0, scale: 1 });
    void track.offsetWidth;
    settleTrack();
  };

  const tap = (point: Point, at: number) => {
    window.clearTimeout(tapTimer);
    if (lastTap && at - lastTap.at < TAP_MS && distance(lastTap.point, point) < DOUBLE_TAP_PX) {
      lastTap = null;
      if (zoom.scale > 1) {
        settleZoom(REST);
        return;
      }
      // Far enough in to fill the screen, which is how the wallpaper will look on it.
      const fill = stage.clientHeight / imageSize().height;
      const scale = Math.min(MAX_SCALE, Math.max(DOUBLE_TAP_SCALE, fill));
      settleZoom(zoomAround(REST, scale, point, point));
      return;
    }
    lastTap = { at, point };
    tapTimer = window.setTimeout(() => handlers().onTap(), TAP_MS);
  };

  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointOf(event);
    pointers.set(event.pointerId, point);
    stage.setPointerCapture(event.pointerId);

    if (pointers.size === 1) {
      grabZoom();
      startedAt = event.timeStamp;
      const moving = readTransform(track);
      // A track that is still sliding is caught where it is.
      if (Math.abs(moving.x) > 1) {
        startDrag('swipe', point, { ...moving, y: 0, scale: 1 }, event.timeStamp);
        swipe(0);
      } else {
        startDrag('pending', point, REST, event.timeStamp);
      }
    } else if (pointers.size === 2) {
      if (mode === 'swipe' || mode === 'dismiss') settleTrack();
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.max(1, distance(a, b)), middle: between(a, b), zoom };
      mode = 'pinch';
    }
  };

  const onMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return;
    const point = pointOf(event);
    pointers.set(event.pointerId, point);
    if (mode === 'pinch') {
      if (pointers.size === 2) pinchTo();
      return;
    }
    if (mode === 'pending') decide(point, event.timeStamp);
    speedX.move(point.x, event.timeStamp);
    speedY.move(point.y, event.timeStamp);
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    if (mode === 'swipe') swipe(dx);
    else if (mode === 'dismiss') pullDown(dx, dy);
    else if (mode === 'pan') setZoom({ ...origin, x: origin.x + dx, y: origin.y + dy });
  };

  const onUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    if (mode === 'pinch') {
      const [left] = [...pointers.values()];
      if (pointers.size === 1 && zoom.scale > 1.05) startDrag('pan', left, zoom, event.timeStamp);
      else if (pointers.size < 2) {
        settleZoom(zoom);
        mode = pointers.size ? 'ignored' : 'idle';
      }
      return;
    }
    if (pointers.size > 0) return;

    const ended = mode;
    mode = 'idle';
    const cancelled = event.type === 'pointercancel';
    const vx = speedX.release(event.timeStamp);
    const vy = speedY.release(event.timeStamp);
    if (ended === 'pending') {
      if (!cancelled && event.timeStamp - startedAt < TAP_MS) tap(pointOf(event), event.timeStamp);
    } else if (ended === 'swipe') {
      const delta = cancelled ? 0 : swipeStep(pointOf(event).x - start.x, vx, stage.clientWidth);
      if (delta === 0 || (delta === 1 ? !handlers().hasNext : !handlers().hasPrevious)) settleTrack();
      else step(delta);
    } else if (ended === 'dismiss') {
      if (cancelled || !pullCloses(offset.y, vy, stage.clientHeight)) {
        settleTrack();
        return;
      }
      place(track, { x: offset.x, y: stage.clientHeight, scale: 0.65 }, `transform ${SETTLE_MS}ms ease-out`);
      handlers().onDismiss();
    } else if (ended === 'pan') {
      settleZoom({ ...zoom, x: glideTo(zoom.x, vx), y: glideTo(zoom.y, vy) });
    }
  };

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);

  return {
    detach: () => {
      window.clearTimeout(tapTimer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
    },
    resetZoom: () => {
      zoom = REST;
      stage.querySelectorAll<HTMLElement>('[data-zoom]').forEach((element) => place(element, REST));
    },
  };
}
