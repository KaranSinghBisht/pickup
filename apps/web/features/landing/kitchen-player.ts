import { focusAt, loadingOrder, nearest, pictureUrl, scrolledThrough, stillAt, stillPlaces, type FrameSet } from "./kitchen-frames";

const AT_ONCE = 6;
/** How much of the remaining way the camera covers per frame, so a mouse wheel's jumps look smooth. */
const FOLLOW = 0.2;
const SETTLED = 0.0004;
const SHARPEST = 2560;

interface KitchenOptions {
  canvas: HTMLCanvasElement;
  section: HTMLElement;
  set: FrameSet;
  /** Load and show only the five stills. */
  stillsOnly: boolean;
  /** Called each time a picture is drawn. */
  onPicture(): void;
}

function loadPictures(set: FrameSet, order: number[], onLoad: (index: number, picture: HTMLImageElement) => void): () => void {
  const waiting = [...order];
  let isStopped = false;
  let arrived = 0;
  async function next(): Promise<void> {
    const index = waiting.shift();
    if (index === undefined || isStopped) return;
    const picture = new Image();
    picture.src = pictureUrl(set, index);
    try {
      await picture.decode();
      arrived += 1;
      if (!isStopped) onLoad(index, picture);
    } catch {
      // A picture that didn't arrive is skipped: the one next to it is shown instead.
    }
    return next();
  }
  void Promise.all(Array.from({ length: AT_ONCE }, next)).then(() => {
    if (arrived === 0 && !isStopped) reportError(new Error("None of the kitchen pictures loaded, so the first one stays up"));
  });
  return () => { isStopped = true; };
}

function cover(context: CanvasRenderingContext2D, picture: HTMLImageElement, focus: number): void {
  const { width, height } = context.canvas;
  const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
  const [wide, high] = [picture.naturalWidth * scale, picture.naturalHeight * scale];
  context.drawImage(picture, (width - wide) * focus, (height - high) / 2, wide, high);
}

/** Gives the canvas as many pixels as the screen can show, up to what the pictures hold. */
function sharpen(canvas: HTMLCanvasElement): void {
  const sharpness = Math.min(window.devicePixelRatio, 2, SHARPEST / Math.max(1, canvas.clientWidth));
  canvas.width = Math.round(canvas.clientWidth * sharpness);
  canvas.height = Math.round(canvas.clientHeight * sharpness);
}

function closest(loaded: Map<number, HTMLImageElement>, places: number[], place: number): number | undefined {
  const indexes = [...loaded.keys()];
  return indexes.length === 0 ? undefined : indexes[nearest(indexes.map((index) => places[index]!), place)];
}

/** Moves the camera through the kitchen as the page scrolls. Returns a function that stops it. */
export function playKitchen({ canvas, section, set, stillsOnly, onPicture }: KitchenOptions): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const loaded = new Map<number, HTMLImageElement>();
  let place = 0;
  let request = 0;
  let shown = "";

  const target = () => {
    const box = section.getBoundingClientRect();
    const scrolled = scrolledThrough(box.top, box.height, window.innerHeight);
    return stillsOnly ? stillAt(scrolled) : scrolled;
  };
  function draw() {
    const index = closest(loaded, set.places, place);
    if (index === undefined) return;
    const key = `${index} ${canvas.width} ${canvas.height}`;
    if (key === shown) return;
    shown = key;
    cover(context!, loaded.get(index)!, focusAt(set, place));
    onPicture();
  }
  function step() {
    request = 0;
    const goal = target();
    const isThere = stillsOnly || Math.abs(goal - place) < SETTLED;
    place = isThere ? goal : place + (goal - place) * FOLLOW;
    draw();
    if (!isThere) wake();
  }
  const wake = () => { request ||= requestAnimationFrame(step); };

  place = target();
  const order = stillsOnly ? stillPlaces().map((still) => nearest(set.places, still)) : loadingOrder(set.places.length);
  const stopLoading = loadPictures(set, order, (index, picture) => { loaded.set(index, picture); draw(); });
  const size = new ResizeObserver(() => { sharpen(canvas); shown = ""; draw(); wake(); });
  size.observe(canvas);
  window.addEventListener("scroll", wake, { passive: true });
  return () => {
    stopLoading();
    size.disconnect();
    window.removeEventListener("scroll", wake);
    cancelAnimationFrame(request);
  };
}
