// levels.js — the five depths of Lantern Deep.
// Each level is a bigger maze with a tighter lantern: more loops to get
// lost in, keys guarding the gate, and oil that drains faster. Par times
// set the star rating on the results screen.

export const LEVELS = [
  {
    name: 'The Hedge Gate',
    cols: 13, rows: 9,
    loops: 2,            // extra walls knocked down (shortcuts / traps)
    keys: 0,             // brass keys needed to open the gate
    gems: 5, flasks: 3,  // collectibles scattered in dead ends
    oilDrain: 0.62,      // oil per second while walking
    lantern: 3.1,        // light radius, in cells
    parTime: 75,         // seconds for a three-star run
    theme: 'hedge',
    intro: 'Find the glowing gate. Your lantern is your clock.',
  },
  {
    name: 'Stonewater Halls',
    cols: 16, rows: 11,
    loops: 5,
    keys: 1,
    gems: 7, flasks: 4,
    oilDrain: 0.72,
    lantern: 2.9,
    parTime: 110,
    theme: 'stone',
    intro: 'The gate is locked. A brass key hides somewhere deep.',
  },
  {
    name: 'The Ember Garden',
    cols: 19, rows: 12,
    loops: 9,
    keys: 1,
    gems: 9, flasks: 5,
    oilDrain: 0.82,
    lantern: 2.7,
    parTime: 150,
    theme: 'ember',
    intro: 'Loops everywhere. Chalk your trail or walk in circles.',
  },
  {
    name: 'Frostroot Vaults',
    cols: 22, rows: 14,
    loops: 13,
    keys: 2,
    gems: 11, flasks: 6,
    oilDrain: 0.92,
    lantern: 2.5,
    parTime: 195,
    theme: 'frost',
    intro: 'Two keys, one gate, and a lantern that hates the cold.',
  },
  {
    name: 'The Sunken Heart',
    cols: 25, rows: 15,
    loops: 18,
    keys: 2,
    gems: 14, flasks: 7,
    oilDrain: 1.02,
    lantern: 2.35,
    parTime: 250,
    theme: 'deep',
    intro: 'The last gate. Spend your oil like it matters — it does.',
  },
];

// Colour themes per depth: wall body/highlight/shadow, floor pair, accent.
export const THEMES = {
  hedge: {
    wall: '#2e6b3e', wallHi: '#4c9a5c', wallLo: '#173d24',
    floorA: '#8a7a5c', floorB: '#7d6e52', accent: '#ffc460',
    glow: '255,196,96',
  },
  stone: {
    wall: '#4a5a75', wallHi: '#7186a8', wallLo: '#26334a',
    floorA: '#6d6a63', floorB: '#605d56', accent: '#7fd4ff',
    glow: '127,212,255',
  },
  ember: {
    wall: '#6e3b2a', wallHi: '#a05a38', wallLo: '#3d1f14',
    floorA: '#7a6552', floorB: '#6b5745', accent: '#ff9a4d',
    glow: '255,154,77',
  },
  frost: {
    wall: '#3d6b7a', wallHi: '#6fb3c4', wallLo: '#1e3d47',
    floorA: '#7d8a94', floorB: '#6e7c86', accent: '#a8ecff',
    glow: '168,236,255',
  },
  deep: {
    wall: '#4b3a6e', wallHi: '#7763a8', wallLo: '#281c42',
    floorA: '#5f5a72', floorB: '#524e63', accent: '#d8a8ff',
    glow: '216,168,255',
  },
};
