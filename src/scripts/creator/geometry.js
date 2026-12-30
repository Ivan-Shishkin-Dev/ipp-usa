// The 3D model of each product as a plain list of pieces, measured in feet, built to match
// the photos in IPP's brochures. x runs along the row, y is up, and z runs front to back
// with the front at the larger z.
// A piece is a box ({ part, min, max }) or a bar between two points ({ part, a, b, t }),
// where t is the bar's thickness, or its two thicknesses when it isn't square.
import { feet, gatePoint, mezzanineGrid, normalize, rackLength, stairPoint, stairSteps, palletsPerLevel } from "./products.js";

const box = (part, x0, y0, z0, x1, y1, z1) => ({
  part,
  min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
  max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
});
const bar = (part, a, b, t) => ({ part, a, b, t });
const within = (n, min, max) => Math.min(max, Math.max(min, n));

/** The smallest box that holds every piece. */
export function bounds(list) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const piece of list) {
    const half = piece.min ? 0 : Math.max(...[piece.t].flat()) / 2;
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], piece.min ? piece.min[axis] : Math.min(piece.a[axis], piece.b[axis]) - half);
      max[axis] = Math.max(max[axis], piece.max ? piece.max[axis] : Math.max(piece.a[axis], piece.b[axis]) + half);
    }
  }
  return { min, max };
}

// How far the dimension lines stand off the model: more for a bigger one.
const gap = (...sizes) => within(0.07 * Math.max(...sizes), 1.2, 4);

// A 6 ft person standing at x, z. The 3D view swaps these blocks for a rounded figure.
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

// Blue upright frames and orange beams with wire decks, as in the pallet rack brochure.
function rack(c) {
  const depth = c.depth / 12;
  const length = rackLength(c);
  const pitch = c.beam + 0.25;
  const levelY = level => (level * (c.height - 2)) / c.levels;
  const pieces = [];

  for (let i = 0; i <= c.bays; i++) {
    const x = i * pitch;
    for (const z of [0, depth - 0.25]) {
      pieces.push(box("column", x, 0, z, x + 0.25, c.height, z + 0.25));
      pieces.push(box("foot", x - 0.1, 0, z - 0.08, x + 0.35, 0.04, z + 0.33));
    }
    pieces.push(...bracing("brace", c.height, (across, y) => [x + 0.125, y, 0.125 + across * (depth - 0.25)], c.bracing, 0.1, true));
  }

  for (let i = 0; i < c.bays; i++) {
    const x0 = i * pitch + 0.25;
    const x1 = (i + 1) * pitch;
    for (let level = 1; level <= c.levels; level++) {
      const y = levelY(level);
      for (const [z0, z1, out] of [[0, 0.17, -0.03], [depth - 0.17, depth, 0.03]]) {
        pieces.push(box("beam", x0, y - 0.36, z0, x1, y, z1));
        // The connector plate that hooks each beam end onto the column.
        pieces.push(box("clip", x0, y - 0.52, z0 + Math.min(out, 0), x0 + 0.07, y + 0.08, z1 + Math.max(out, 0)));
        pieces.push(box("clip", x1 - 0.07, y - 0.52, z0 + Math.min(out, 0), x1, y + 0.08, z1 + Math.max(out, 0)));
      }
      if (c.decks) {
        pieces.push(box("wire", x0, y, 0.17, x1, y + 0.04, depth - 0.17));
        for (let x = x0 + 0.17; x < x1 - 0.05; x += 1 / 3) pieces.push(box("rod", x - 0.012, y + 0.01, 0.08, x + 0.012, y + 0.035, depth - 0.08));
        for (let z = 0.3; z < depth - 0.2; z += 0.5) pieces.push(box("rod", x0, y + 0.035, z - 0.012, x1, y + 0.06, z + 0.012));
      }
    }
    if (c.loads) {
      const slots = palletsPerLevel(c);
      const wide = c.pallet / 12;
      const between = (c.beam - slots * wide) / (slots + 1);
      for (let level = 0; level <= c.levels; level++) {
        const base = level === 0 ? 0 : levelY(level) + (c.decks ? 0.06 : 0);
        const room = (level < c.levels ? levelY(level + 1) - 0.36 : base + 3.6) - base - 0.42 - 0.35;
        if (room < 0.8) continue;
        for (let slot = 0; slot < slots; slot++) {
          const x = x0 + between + slot * (wide + between);
          const z = depth / 2 - 2;
          const tall = Math.min(3.6, room) * [1, 0.82, 0.93, 0.74][(i * 7 + level * 3 + slot * 5) % 4];
          pieces.push(box("pallet", x, base, z, x + wide, base + 0.42, z + 4));
          pieces.push(box("load", x + 0.1, base + 0.42, z + 0.15, x + wide - 0.1, base + 0.42 + tall, z + 3.85));
        }
      }
    }
  }

  const g = gap(length, depth, c.height);
  return {
    pieces: [...pieces, ...person(1.6, depth + g + 1.8)],
    dimensions: [
      { from: [0, 0, depth + g], to: [length, 0, depth + g], out: [0, 0, 1], text: feet(length) },
      { from: [length + g, 0, 0], to: [length + g, 0, depth], out: [1, 0, 0], text: `${c.depth} in` },
      { from: [-g, 0, depth], to: [-g, c.height, depth], out: [-1, 0, 0], text: `${c.height} ft` },
    ],
  };
}

// Gray steel shelving, open with sway braces or closed with solid sides and backs.
function shelving(c) {
  const width = c.width / 12;
  const depth = c.depth / 12;
  const total = c.units * width;
  const post = 0.14;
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
      pieces.push(box("shelf", x0, y - 0.11, 0, x1, y, depth));
    }
    if (c.sides === "solid") pieces.push(box("panel", x0, 0, 0.03, x1, c.height, 0.06));
    else pieces.push(...bracing("strap", c.height, (across, y) => [x0 + across * (x1 - x0), y, 0.06], "strap", 0.05, false));
  }

  const g = gap(total, depth, c.height);
  return {
    // The person stands clear of the height line, to its left.
    pieces: [...pieces, ...person(-g - 2.2, depth + 0.6)],
    dimensions: [
      { from: [0, 0, depth + g], to: [total, 0, depth + g], out: [0, 0, 1], text: feet(total) },
      { from: [total + g, 0, 0], to: [total + g, 0, depth], out: [1, 0, 0], text: `${c.depth} in` },
      { from: [-g, 0, depth], to: [-g, c.height, depth], out: [-1, 0, 0], text: `${c.height} ft` },
    ],
  };
}

// The landing at the top of the stairs is this many feet square, for a 3 ft wide flight.
const LANDING = 3.5;

// The mezzanine in the brochure: light gray steel on square columns with knee braces,
// two-rail handrail, a yellow pallet gate, and stairs that climb beside the deck to a landing.
function mezzanine(c) {
  const { length, width, height } = c;
  const stairs = stairPoint(c);
  const gate = gatePoint(c);
  const top = height - 0.12;
  const under = top - 1;
  const pieces = [box("deck", 0, top, 0, length, height, width)];

  // The channel around the edge, the beams over each row of columns, and the joists between.
  pieces.push(box("frame", 0, under, 0, length, top, 0.15), box("frame", 0, under, width - 0.15, length, top, width));
  pieces.push(box("frame", 0, under, 0.15, 0.15, top, width - 0.15), box("frame", length - 0.15, under, 0.15, length, top, width - 0.15));
  const [across, deep] = mezzanineGrid(c);
  for (let j = 0; j < deep; j++) {
    const z = 0.45 + (j * (width - 0.9)) / (deep - 1);
    pieces.push(box("frame", 0.15, under, z - 0.2, length - 0.15, top, z + 0.2));
    for (let i = 0; i < across; i++) {
      const x = 0.45 + (i * (length - 0.9)) / (across - 1);
      pieces.push(box("leg", x - 0.25, 0.06, z - 0.25, x + 0.25, under, z + 0.25));
      pieces.push(box("plate", x - 0.5, 0, z - 0.5, x + 0.5, 0.06, z + 0.5));
      for (const way of [-1, 1]) {
        if (x + way * 1.9 > 0.3 && x + way * 1.9 < length - 0.3) pieces.push(bar("knee", [x + way * 0.2, under - 1.6, z], [x + way * 1.8, under - 0.05, z], 0.2));
        if (z + way * 1.9 > 0.3 && z + way * 1.9 < width - 0.3) pieces.push(bar("knee", [x, under - 1.6, z + way * 0.2], [x, under - 0.05, z + way * 1.8], 0.2));
      }
    }
  }
  const joists = Math.ceil(length / 4);
  for (let i = 1; i < joists; i++) {
    const x = (i * length) / joists;
    pieces.push(box("joist", x - 0.08, top - 0.5, 0.15, x + 0.08, top, width - 0.15));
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

  // Handrail on every edge, left open where the landing joins and where the gate stands.
  for (const side of Object.keys(sides)) {
    const openings = [stairs.side === side && [stairs.along, 1.5], gate?.side === side && [gate.along, 3]].filter(Boolean).sort((a, b) => a[0] - b[0]);
    const runs = [];
    let from = 0;
    for (const [center, half] of openings) {
      runs.push([from, center - half]);
      from = center + half;
    }
    runs.push([from, sides[side].span]);
    for (const [s0, s1] of runs) {
      if (s1 - s0 < 0.3) continue;
      pieces.push(place("rail", side, s0, s1, -0.16, -0.04, height + 3.38, height + 3.5));
      pieces.push(place("rail", side, s0, s1, -0.15, -0.05, height + 1.7, height + 1.8));
      pieces.push(place("kick", side, s0, s1, -0.12, -0.08, height, height + 0.33));
      const posts = Math.ceil((s1 - s0) / 6);
      for (let k = 0; k <= posts; k++) {
        const s = within(s0 + (k * (s1 - s0)) / posts, s0 + 0.06, s1 - 0.06);
        pieces.push(place("rail-post", side, s - 0.06, s + 0.06, -0.16, -0.04, height, height + 3.38));
      }
    }
  }

  // The pallet gate: a yellow frame at the deck edge and a second one 3.5 ft in, joined by arms.
  if (gate) {
    const s = gate.along;
    for (const [out0, out1] of [[-0.25, -0.1], [-3.6, -3.45]]) {
      for (const edge of [-3, 2.85]) pieces.push(place("gate", gate.side, s + edge, s + edge + 0.15, out0, out1, height, height + 4.2));
      for (const y of [0.95, 2.5, 4.05]) pieces.push(place("gate", gate.side, s - 2.85, s + 2.85, out0, out1, height + y, height + y + 0.15));
    }
    for (const edge of [-3, 2.85]) {
      for (const y of [2.5, 4.05]) pieces.push(place("gate", gate.side, s + edge, s + edge + 0.15, -3.45, -0.25, height + y, height + y + 0.15));
    }
  }

  // The stairs: a small landing outside the deck edge on its own legs, and a straight flight
  // of open treads running down beside the deck from one end of it.
  const { steps, riser, tread, run } = stairSteps(c);
  const { side, along: mid, down } = stairs;
  const point = (along, out, y) => {
    const [x, z] = sides[side].at(along, out);
    return [x, y, z];
  };
  const put = (part, s0, s1, out0, out1, y0, y1) => place(part, side, s0, s1, out0, out1, y0, y1);
  const reach = LANDING; // how far the landing and the flight stand out from the deck edge
  const head = mid + down * (LANDING / 2); // the landing edge the flight leaves from
  const tail = mid - down * (LANDING / 2);
  pieces.push(put("landing", mid - LANDING / 2, mid + LANDING / 2, 0, reach, top, height));
  pieces.push(put("frame", mid - LANDING / 2, mid + LANDING / 2, reach - 0.15, reach, top - 0.6, top));
  pieces.push(put("frame", tail, tail + down * 0.15, 0, reach - 0.15, top - 0.6, top));
  pieces.push(put("frame", head, head - down * 0.15, 0, reach - 0.15, top - 0.6, top));
  for (const corner of [tail + down * 0.12, head - down * 0.12]) {
    pieces.push(put("leg", corner - 0.12, corner + 0.12, reach - 0.24, reach, 0.05, top - 0.6));
    pieces.push(put("plate", corner - 0.3, corner + 0.3, reach - 0.42, reach + 0.18, 0, 0.05));
  }
  // Rail on the two open sides of the landing: the outer edge and the end away from the flight.
  for (const y of [height + 3.38, height + 1.7]) {
    pieces.push(put("stair-rail", mid - LANDING / 2, mid + LANDING / 2, reach - 0.11, reach - 0.01, y, y + 0.11));
    pieces.push(put("stair-rail", tail, tail + down * 0.1, 0, reach, y, y + 0.11));
  }
  pieces.push(put("kick", mid - LANDING / 2, mid + LANDING / 2, reach - 0.08, reach - 0.04, height, height + 0.33));
  pieces.push(put("kick", tail + down * 0.04, tail + down * 0.08, 0, reach, height, height + 0.33));
  for (const [at, out] of [[tail + down * 0.06, reach - 0.06], [head - down * 0.06, reach - 0.06], [tail + down * 0.06, 0.06]]) {
    pieces.push(put("rail-post", at - 0.06, at + 0.06, out - 0.06, out + 0.06, height, height + 3.38));
  }

  const inner = 0.25;
  const outer = reach - 0.25;
  for (let k = 1; k < steps; k++) {
    const from = head + down * (steps - 1 - k) * tread;
    pieces.push(put("tread", from, from + down * tread, inner, outer, k * riser - 0.12, k * riser));
  }
  // Stringers and handrails follow the slope. A stringer is a thin plate standing on edge.
  const alongRow = side === "front" || side === "back";
  const plate = alongRow ? [0.85, 0.1] : [0.1, 0.85];
  const foot = head + down * (run + 0.25);
  const railAt = t => riser + 3 + (1 - t) * (height + 3.44 - riser - 3); // t is 0 at the landing, 1 at the floor
  for (const out of [inner - 0.05, outer + 0.05]) {
    pieces.push(bar("stringer", point(foot, out, 0.3), point(head, out, height - 0.45), plate));
    pieces.push(bar("stair-rail", point(foot, out, railAt(1)), point(head, out, railAt(0)), 0.11));
    pieces.push(bar("stair-rail", point(foot, out, railAt(1) - 1.65), point(head, out, railAt(0) - 1.65), 0.09));
    const posts = Math.max(2, Math.ceil(run / 4));
    for (let k = 0; k <= posts; k++) {
      const t = k / posts;
      const at = head + (foot - head) * t;
      const base = Math.max(0, height * (1 - t) - 0.5);
      pieces.push(put("rail-post", at - 0.05, at + 0.05, out - 0.05, out + 0.05, base, railAt(t)));
    }
  }

  // The length is marked along the front, beyond the foot of the stairs when they are there.
  // The width and height are marked on the left, or on the right when the stairs take the left.
  const g = gap(length, width, height);
  const z = width + g + (stairs.side === "front" ? LANDING + 0.5 : 0);
  const left = stairs.side !== "left";
  const x = left ? -g : length + g;
  const outward = [left ? -1 : 1, 0, 0];
  return {
    pieces: [...pieces, ...person(length * 0.72, z + 3.5)],
    dimensions: [
      { from: [0, 0, z], to: [length, 0, z], out: [0, 0, 1], text: `${length} ft` },
      { from: [x, 0, 0], to: [x, 0, width], out: outward, text: `${width} ft` },
      { from: [x, 0, width], to: [x, height, width], out: outward, text: `${height} ft` },
    ],
  };
}

const builders = { rack, shelving, mezzanine };

/** Every piece of the model for a product and its settings. */
export const members = (key, settings) => builders[key](normalize(key, settings)).pieces;

/** The length, depth and height lines drawn beside the model, each with its label. */
export const dimensions = (key, settings) => builders[key](normalize(key, settings)).dimensions;
