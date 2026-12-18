// ROUGH MARKET PRICES, in dollars, gathered on 2026-12-18. They stand in for IPP's retail
// price list: replace the numbers here and every quote on the site follows.
//
// Where each number comes from:
// - Upright frames: new teardrop frames listed at $164 (10 ft x 36 in) to $285 (18 ft x 48 in)
//   each in bulk lots on eBay, and $180 to $214 each from ocoindustrial.com and kddepot.com.
// - Shelving: an open 36 x 18 x 85 in clip unit was $566 at plexsupply.com and a closed
//   36 x 30 x 97 in unit was $674 at fsindustries.com. The per-part prices below add up to that range.
// - Mezzanine platform: price guides at mh-usa.com and wthight.com give $15 to $40 per square foot
//   for structure and decking.
// - Ladder: a fixed steel access ladder was $1,599 (10 ft) and $1,872 (12 ft) at americanladders.com.
// - Beams, wire decks, anchors, handrail and the safety gate are typical new prices, not taken
//   from one listing.
export const prices = {
  rack: {
    upright: { base: 60, perFoot: 13, depth: { 36: 0, 42: 12, 48: 24 } },
    beam: { 8: 48, 9: 56, 10: 64, 12: 82 },
    deck: { 36: 24, 42: 28, 48: 32 },
    anchor: 2.5,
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
    ladder: { base: 240, perFoot: 136 },
    gate: 400,
  },
};
