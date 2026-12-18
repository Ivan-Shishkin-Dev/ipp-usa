// PRICES, in dollars. Change a number here and every quote on the site follows.
//
// Pallet rack: IPP's supplier quick-ship price list dated September 16, 2024, entered on
// 2026-12-18 from photos of the printed list. The list is old, so every rack price is raised
// by `increase` when a quote is built. The numbers below are the list's own, before the raise.
//
// Shelving and mezzanine: still rough market prices gathered on 2026-12-18, because the list
// has neither.
// - Shelving: an open 36 x 18 x 85 in clip unit was $566 at plexsupply.com and a closed
//   36 x 30 x 97 in unit was $674 at fsindustries.com. The per-part prices below add up to that range.
// - Mezzanine platform: price guides at mh-usa.com and wthight.com give $15 to $40 per square foot
//   for structure and decking.
// - Pallet gate: a 6 ft manual mezzanine safety gate was $3,046 at zoro.com.
// - Handrail and the stairs are typical new prices, not taken from one listing.
export const prices = {
  rack: {
    // Added to every rack price below: 0.03 is 3%.
    increase: 0.03,
    // One welded upright frame, by depth in inches, then height in feet.
    frames: {
      // Standard duty (3 x 3 in columns, 14 gauge). Quoted up to 20 ft, the tallest the list has.
      standard: {
        36: { 10: 101.97, 12: 116.9, 16: 150.12 },
        // The list prints the 10 ft frame above the 12 ft one. Entered as printed.
        42: { 8: 84.51, 10: 124.02, 12: 120.41, 16: 155.96, 18: 175.32, 20: 196.78 },
        48: { 8: 87.84, 10: 109.89, 12: 124.2, 16: 160.99, 20: 204.28 },
      },
      // Heavy duty (12 gauge). Quoted above 20 ft.
      heavy: {
        42: { 12: 162.53, 16: 209.44, 20: 256.5, 24: 301.39 },
        48: { 12: 165.02, 16: 212.67, 20: 260.31, 24: 308.14 },
      },
      // The list has no 36 in heavy frame: the 42 in price times this, the ratio between the
      // two depths on the sizes it lists for both.
      narrow: 0.967,
    },
    // One step beam, by length in feet: for each length, the lightest beam on the list rated
    // 4,500 lb or more a pair (5,085 / 5,859 / 5,333 / 4,613 lb).
    beam: { 8: 30.52, 9: 38.4, 10: 51.48, 12: 61.79 },
    // One wire deck (2,500 lb or more), by depth in inches, then width in inches.
    deck: {
      36: { 46: 15.88, 52: 17.03, 58: 20.15 },
      42: { 46: 18.95, 52: 20.44, 58: 22.94 },
      48: { 46: 22.07, 52: 24.43, 58: 29.31 },
    },
    // How many decks fill one beam level, and how wide each is, by beam length in feet.
    decksPerLevel: { 8: [2, 46], 9: [2, 52], 10: [2, 58], 12: [3, 46] },
    // One 1/2 x 5-1/2 in wedge anchor.
    anchor: 1.3,
  },
  shelving: {
    postPerFoot: 8,
    shelf: { base: 10, perSquareInch: 0.028 },
    brace: 12,
    panelPerSquareFoot: 4.5,
  },
  mezzanine: {
    perSquareFoot: 28,
    // Added to the square-foot price for every foot of deck height above 10 ft.
    tallPerSquareFoot: 1,
    railPerFoot: 45,
    stairs: { base: 1200, perFoot: 420 },
    gate: 3000,
  },
};

/**
 * The list price of one upright frame. A height between two listed ones is priced in proportion.
 * A height past the last listed one (26 to 30 ft, and 18 and 20 ft at 36 in) carries on at the
 * same rate per foot.
 */
export function framePrice(depth, height) {
  const { standard, heavy, narrow } = prices.rack.frames;
  const duty = height <= 20 ? standard : heavy;
  const table = duty[depth] ?? duty[42];
  const scale = duty[depth] ? 1 : narrow;
  if (table[height] !== undefined) return table[height] * scale;
  const heights = Object.keys(table).map(Number).sort((a, b) => a - b);
  const above = heights.findIndex(listed => listed > height);
  const i = above === -1 ? heights.length - 1 : Math.max(1, above);
  const [low, high] = [heights[i - 1], heights[i]];
  return (table[low] + ((table[high] - table[low]) * (height - low)) / (high - low)) * scale;
}
