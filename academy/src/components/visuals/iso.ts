/** Minimal isometric projection helpers for the SVG compositions. */
export type Pt = [number, number];

export function makeIso(cx: number, cy: number, s: number) {
  const c = Math.cos(Math.PI / 6);
  const p = (x: number, y: number, z = 0): Pt => [cx + (x - y) * c * s, cy + (x + y) * 0.5 * s - z * s];
  const poly = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const line = (a: Pt, b: Pt) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });

  /** Faces of a box with footprint (x,y,w,d), height h, sitting at elevation z. */
  const box = (x: number, y: number, w: number, d: number, h: number, z = 0) => ({
    top: poly([p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h)]),
    left: poly([p(x, y + d, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x, y + d, z + h)]),
    right: poly([p(x + w, y, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x + w, y, z + h)]),
  });

  const plate = (size: number, z: number) => poly([p(0, 0, z), p(size, 0, z), p(size, size, z), p(0, size, z)]);

  return { p, poly, line, box, plate };
}
