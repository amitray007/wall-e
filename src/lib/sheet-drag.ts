/** Milliseconds of travel a release adds, so a short flick counts as much as a long pull. */
const GLIDE_MS = 160;
/** A finger that rested this long before lifting throws nothing. */
const REST_MS = 80;

/** Where a release would come to rest, from the last offset (px) and speed (px per ms). */
export function glideTo(offset: number, speed: number): number {
  return offset + speed * GLIDE_MS;
}

/** True when a pull released at `offset` should close a sheet of this height. */
export function sheetCloses(offset: number, speed: number, height: number): boolean {
  // The flick decides: a sheet thrown back up stays open however far down it is.
  if (speed < -0.1) return false;
  return glideTo(offset, speed) > height * 0.4;
}

/** Speed of a finger along one axis, in px per ms. */
export class SpeedMeter {
  private position = 0;
  private at = 0;
  private speed = 0;

  reset(position: number, at: number): void {
    this.position = position;
    this.at = at;
    this.speed = 0;
  }

  move(position: number, at: number): void {
    if (at > this.at) this.speed = (position - this.position) / (at - this.at);
    this.position = position;
    this.at = at;
  }

  release(at: number): number {
    return at - this.at > REST_MS ? 0 : this.speed;
  }
}

/** The transform an element shows right now, including one that is still animating. */
export function readTransform(element: Element): { x: number; y: number; scale: number } {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  return { x: matrix.e, y: matrix.f, scale: matrix.a };
}
