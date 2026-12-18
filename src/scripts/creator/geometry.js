// The 3D model of each product as a plain list of pieces, measured in feet.
// x runs along the row, y is up, and z runs front to back with the front at the larger z.
// A piece is either a box ({ part, min, max }) or a square bar between two points ({ part, a, b, t }).
import { ladderPoint, mezzanineGrid, normalize } from "./products.js";

const box = (part, x0, y0, z0, x1, y1, z1) => ({
  part,
  min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
  max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
});
const bar = (part, a, b, t) => ({ part, a, b, t });

/** The smallest box that holds every piece. */
export function bounds(list) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const piece of list) {
    for (let axis = 0; axis < 3; axis++) {
      const low = piece.min ? piece.min[axis] : Math.min(piece.a[axis], piece.b[axis]) - piece.t / 2;
      const high = piece.max ? piece.max[axis] : Math.max(piece.a[axis], piece.b[axis]) + piece.t / 2;
      min[axis] = Math.min(min[axis], low);
      max[axis] = Math.max(max[axis], high);
    }
  }
  return { min, max };
}

// A 6 ft person standing at x, z.
const person = (x, z) => [
  box("person", x - 0.42, 0, z - 0.2, x - 0.06, 2.9, z + 0.2),
  box("person", x + 0.06, 0, z - 0.2, x + 0.42, 2.9, z + 0.2),
  box("person", x - 0.55, 2.9, z - 0.25, x + 0.55, 5.05, z + 0.25),
  box("person", x - 0.12, 5.05, z - 0.12, x + 0.12, 5.2, z + 0.12),
  box("person", x - 0.3, 5.2, z - 0.3, x + 0.3, 6, z + 0.3),
];

// Crossed or zig-zag diagonals in panels up a frame. `at` turns (across, up) into a point.
function bracing(part, height, at, style, thickness, horizontals) {
  const panels = Math.max(style === "strap" ? 1 : 2, Math.round((height - 1) / 4));
  const rise = (height - 1) / panels;
  const pieces = [];
  for (let k = 0; k <= panels; k++) {
    const y = 0.5 + k * rise;
    if (horizontals) pieces.push(bar(part, at(0, y), at(1, y), thickness));
    if (k === panels) break;
    const leansRight = k % 2 === 0;
    if (style !== "z" || leansRight) pieces.push(bar(part, at(0, y), at(1, y + rise), thickness));
    if (style !== "z" || !leansRight) pieces.push(bar(part, at(1, y), at(0, y + rise), thickness));
  }
  return pieces;
}

function rack(c) {
  const depth = c.depth / 12;
  const pitch = c.beam + 0.25;
  const pieces = [];
  for (let i = 0; i <= c.bays; i++) {
    const x = i * pitch;
    pieces.push(box("column", x, 0, 0, x + 0.25, c.height, 0.25), box("column", x, 0, depth - 0.25, x + 0.25, c.height, depth));
    pieces.push(...bracing("brace", c.height, (across, y) => [x + 0.125, y, 0.125 + across * (depth - 0.25)], c.bracing, 0.1, true));
  }
  for (let i = 0; i < c.bays; i++) {
    const x0 = i * pitch + 0.25;
    const x1 = (i + 1) * pitch;
    for (let level = 1; level <= c.levels; level++) {
      const y = (level * (c.height - 2)) / c.levels;
      pieces.push(box("beam", x0, y - 0.36, 0, x1, y, 0.17), box("beam", x0, y - 0.36, depth - 0.17, x1, y, depth));
      if (c.decks) pieces.push(box("wire", x0, y, 0.17, x1, y + 0.04, depth - 0.17));
    }
  }
  return [...pieces, ...person(2, depth + 3)];
}

function shelving(c) {
  const width = c.width / 12;
  const depth = c.depth / 12;
  const post = 0.12;
  const pieces = [];
  for (let i = 0; i <= c.units; i++) {
    const x = i * width;
    pieces.push(box("post", x - post / 2, 0, 0, x + post / 2, c.height, post), box("post", x - post / 2, 0, depth - post, x + post / 2, c.height, depth));
    if (c.sides === "solid") pieces.push(box("panel", x - 0.015, 0, post, x + 0.015, c.height, depth - post));
    else pieces.push(...bracing("strap", c.height, (across, y) => [x, y, post + across * (depth - 2 * post)], "strap", 0.05, false));
  }
  for (let unit = 0; unit < c.units; unit++) {
    const x0 = unit * width + post / 2;
    const x1 = (unit + 1) * width - post / 2;
    for (let k = 0; k < c.shelves; k++) {
      const y = 0.25 + (k * (c.height - 0.5)) / (c.shelves - 1);
      pieces.push(box("shelf", x0, y - 0.1, 0, x1, y, depth));
    }
    if (c.sides === "solid") pieces.push(box("panel", x0, 0, 0.03, x1, c.height, 0.06));
    else pieces.push(...bracing("strap", c.height, (across, y) => [x0 + across * (x1 - x0), y, 0.06], "strap", 0.05, false));
  }
  return [...pieces, ...person(1.5, depth + 2.5)];
}

function mezzanine(c) {
  const { length, width, height } = c;
  const ladder = ladderPoint(c);
  const top = height - 0.12;
  const pieces = [box("deck", 0, top, 0, length, height, width)];

  const [across, deep] = mezzanineGrid(c);
  for (let j = 0; j < deep; j++) {
    const z = 0.3 + (j * (width - 0.6)) / (deep - 1);
    pieces.push(box("frame", 0, top - 0.9, z - 0.2, length, top, z + 0.2));
    for (let i = 0; i < across; i++) {
      const x = 0.3 + (i * (length - 0.6)) / (across - 1);
      pieces.push(box("leg", x - 0.25, 0, z - 0.25, x + 0.25, top - 0.9, z + 0.25));
    }
  }
  const joists = Math.ceil(length / 4);
  for (let i = 0; i <= joists; i++) {
    const x = 0.08 + (i * (length - 0.16)) / joists;
    pieces.push(box("joist", x - 0.08, top - 0.5, 0, x + 0.08, top, width));
  }

  // Each side is measured along its edge (s) and outward from the deck (out).
  const sides = {
    front: { span: length, at: (s, out) => [s, width + out] },
    back: { span: length, at: (s, out) => [s, -out] },
    left: { span: width, at: (s, out) => [-out, s] },
    right: { span: width, at: (s, out) => [length + out, s] },
  };
  const place = (part, side, s0, s1, out0, out1, y0, y1) => {
    const [x0, z0] = sides[side].at(s0, out0);
    const [x1, z1] = sides[side].at(s1, out1);
    return box(part, x0, y0, z0, x1, y1, z1);
  };

  for (const side of Object.keys(sides)) {
    const { span } = sides[side];
    const runs = side === ladder.side ? [[0, ladder.along - 1.5], [ladder.along + 1.5, span]] : [[0, span]];
    for (const [s0, s1] of runs) {
      pieces.push(place("rail", side, s0, s1, -0.16, -0.04, height + 3.38, height + 3.5));
      pieces.push(place("rail", side, s0, s1, -0.14, -0.06, height + 1.7, height + 1.8));
      pieces.push(place("rail", side, s0, s1, -0.12, -0.08, height, height + 0.33));
      const posts = Math.ceil((s1 - s0) / 6);
      for (let k = 0; k <= posts; k++) {
        const s = clampTo(s0 + (k * (s1 - s0)) / posts, s0 + 0.06, s1 - 0.06);
        pieces.push(place("rail", side, s - 0.06, s + 0.06, -0.16, -0.04, height, height + 3.38));
      }
    }
  }

  const s = ladder.along;
  pieces.push(place("gate", ladder.side, s - 1.44, s + 1.44, -0.3, -0.2, height + 3.1, height + 3.22));
  pieces.push(place("gate", ladder.side, s - 1.44, s + 1.44, -0.3, -0.2, height + 1.65, height + 1.77));
  pieces.push(place("gate", ladder.side, s - 1.44, s - 1.32, -0.3, -0.2, height + 1.65, height + 3.22));
  pieces.push(place("gate", ladder.side, s + 1.32, s + 1.44, -0.3, -0.2, height + 1.65, height + 3.22));
  for (const edge of [-0.75, 0.75]) {
    pieces.push(place("ladder-rail", ladder.side, s + edge - 0.06, s + edge + 0.06, 0.54, 0.66, 0, height + 3.5));
    pieces.push(place("step", ladder.side, s + edge - 0.05, s + edge + 0.05, 0, 0.54, height - 0.1, height));
  }
  for (let y = 1; y <= height; y++) pieces.push(place("rung", ladder.side, s - 0.75, s + 0.75, 0.56, 0.64, y - 0.04, y + 0.04));

  return [...pieces, ...person(-3, width + 2)];
}

const clampTo = (n, min, max) => Math.min(max, Math.max(min, n));
const builders = { rack, shelving, mezzanine };

/** Every piece of the model for a product and its settings. */
export const members = (key, settings) => builders[key](normalize(key, settings));
