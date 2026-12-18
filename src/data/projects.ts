import type { ImageMetadata } from "astro";

const files = import.meta.glob<{ default: ImageMetadata }>("../assets/projects/*", { eager: true });

// In the order of the live gallery. The text describes each photo for screen readers.
const alts = [
  "Steel mezzanine with yellow guard rails above a conveyor line",
  "Steel mezzanine with a yellow safety gate and a staircase",
  "Freestanding mezzanine with a white staircase inside a metal building",
  "Empty mezzanine deck with a handrail along its edge",
  "Open warehouse floor with yellow guard rails",
  "Steel platform frame being assembled in a warehouse",
  "Red steel mezzanine with stairs in a white warehouse",
  "Row of wire mesh storage lockers with blue posts",
  "Red spiral staircase seen from above",
  "Orange steel staircase lit at night",
  "Installers fitting wire mesh panels outside a building",
  "Wire mesh fence with yellow posts",
  "Wire mesh partition in a concrete parking structure",
  "Two-tier wire mesh storage lockers along a corridor",
];

export const projects = Object.keys(files).sort().map((path, index) => ({
  image: files[path].default,
  alt: alts[index] || `Project photo ${index + 1}`,
}));
