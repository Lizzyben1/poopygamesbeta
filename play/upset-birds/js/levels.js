/*
 * levels.js — chapters and the LEVEL DATA array.
 *
 * ============================== LEVEL FORMAT ==============================
 *  {
 *    id:      'm1',            unique, stable id (progress is saved by id)
 *    chapter: 'meadow',        id of an entry in Game.CHAPTERS
 *    name:    'First Flight',  shown in the HUD and level select
 *    theme:   'meadow',        optional; defaults to the chapter's theme
 *    skyTime: 0.5,             optional time of day 0 (morning) .. 1 (evening);
 *                              defaults to the level's position in its chapter
 *    birds:   ['red', 'blue'], launch order. red | blue | yellow | black | white | big
 *    stars:   [one, two, three] score thresholds. Any win earns at least 1 star.
 *    hint:    'optional tip shown when the level starts',
 *    blocks: [
 *      { m: 'wood', x: 1150, y: 0, w: 20, h: 80 },
 *        m      material: wood | stone | ice | glass | metal | tnt | terrain (static scenery)
 *        x      centre x in world units (world is 1280 x 720, ground top at y = 640,
 *               slingshot at x = 200). Keep pigs inside 0..1280: a pig whose centre
 *               leaves the visible world counts as knocked out.
 *        y      height of the block's BOTTOM above the ground (0 = on the ground)
 *        w, h   size. Circles use w as the diameter.
 *        shape  optional: 'rect' (default) | 'circle' | 'tri' (isosceles, base down)
 *        a      optional rotation in degrees
 *    ],
 *    pigs: [
 *      { type: 'basic', x: 1150, y: 100, r: 18 }
 *        type   basic | helmet | king
 *        y      height of the pig's bottom above the ground
 *        r      optional radius override
 *    ]
 *  }
 *
 * Adding levels: append objects to Game.LEVELS (or call Game.Levels.register
 * from another script loaded after this one). New chapters go in
 * Game.CHAPTERS. The level select, unlock chain and saves pick them up
 * automatically. Run `node tools/validate-levels.js` to check stability,
 * solvability and star thresholds of new levels.
 * ==========================================================================
 */
(function (G) {
  'use strict';

  // Chapters group levels on the level-select screen and pick the art theme.
  // Theme ids are registered by js/themes/*.js: meadow, desert, ice, sunset,
  // night, jungle, autumn, harbor, volcano, citadel.
  G.CHAPTERS = [
    { id: 'meadow', title: 'Sunny Meadow', theme: 'meadow' },
    { id: 'desert', title: 'Dusty Dunes', theme: 'desert' },
    { id: 'ice', title: 'Frost Fortress', theme: 'ice' },
    { id: 'coast', title: 'Sunset Cove', theme: 'sunset' },
    { id: 'castle', title: 'Moonlit Keep', theme: 'night' },
    { id: 'jungle', title: 'Jungle Ruins', theme: 'jungle' },
    { id: 'autumn', title: 'Maple Hollow', theme: 'autumn' },
    { id: 'harbor', title: 'Stormy Harbor', theme: 'harbor' },
    { id: 'volcano', title: 'Ember Peak', theme: 'volcano' },
    { id: 'citadel', title: 'Sky Citadel', theme: 'citadel' }
  ];

  // ================================ LEVELS ================================
  G.LEVELS = [
    // LEVELS:BEGIN — one object per level, in play order
    {
      id: 'm1', chapter: 'meadow', name: 'First Flight',
      birds: ['red', 'red', 'red'],
      stars: [5000, 13000, 21000],
      hint: 'Drag Pip back from the slingshot, aim, and let go!',
      blocks: [
        { m: 'wood', x: 800, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 940, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 870, y: 90, w: 160, h: 20 },
        { m: 'wood', x: 812, y: 110, w: 30, h: 30 },
        { m: 'wood', x: 928, y: 110, w: 30, h: 30 }
      ],
      pigs: [
        { type: 'basic', x: 870, y: 110 }
      ]
    },
    {
      id: 'm2', chapter: 'meadow', name: 'Knock Knock',
      birds: ['red', 'red', 'red'],
      stars: [10000, 13000, 17000],
      blocks: [
        { m: 'wood', x: 710, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 810, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 760, y: 100, w: 120, h: 20 },
        { m: 'wood', x: 760, y: 120, w: 140, h: 55, shape: 'tri' },
        { m: 'wood', x: 985, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 1075, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 1030, y: 90, w: 110, h: 20 },
        { m: 'wood', x: 985, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 1075, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 1030, y: 200, w: 110, h: 20 }
      ],
      pigs: [
        { type: 'basic', x: 760, y: 0 },
        { type: 'basic', x: 1030, y: 220 }
      ]
    },
    {
      id: 'm3', chapter: 'meadow', name: 'Stack Attack',
      birds: ['red', 'red', 'red'],
      stars: [10000, 14000, 18000],
      blocks: [
        { m: 'wood', x: 720, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 120, w: 40, h: 40 },
        { m: 'wood', x: 900, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 900, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 900, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 1060, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 1060, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 1060, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 980, y: 120, w: 200, h: 20 },
        { m: 'wood', x: 980, y: 0, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 720, y: 160 },
        { type: 'basic', x: 980, y: 140 }
      ]
    },
    {
      id: 'm4', chapter: 'meadow', name: 'Stone Wall',
      birds: ['red', 'red', 'red', 'red'],
      stars: [10000, 23000, 36000],
      hint: 'Stone is tough. Look for the weak wood!',
      blocks: [
        { m: 'stone', x: 700, y: 0, w: 40, h: 40 },
        { m: 'stone', x: 700, y: 40, w: 40, h: 40 },
        { m: 'stone', x: 700, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 880, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 1020, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 950, y: 100, w: 160, h: 20 },
        { m: 'stone', x: 895, y: 120, w: 40, h: 40 },
        { m: 'stone', x: 1005, y: 120, w: 40, h: 40 },
        { m: 'wood', x: 950, y: 160, w: 160, h: 20 },
        { m: 'wood', x: 950, y: 180, w: 160, h: 50, shape: 'tri' },
        { m: 'stone', x: 1120, y: 0, w: 24, h: 100 },
        { m: 'wood', x: 1120, y: 100, w: 30, h: 30 }
      ],
      pigs: [
        { type: 'basic', x: 950, y: 0 },
        { type: 'basic', x: 950, y: 120 }
      ]
    },
    {
      id: 'm5', chapter: 'meadow', name: 'Meadow Manor',
      birds: ['red', 'red', 'red', 'red'],
      stars: [10000, 19000, 29000],
      blocks: [
        { m: 'wood', x: 830, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 930, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 1030, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 930, y: 100, w: 240, h: 20 },
        { m: 'wood', x: 980, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 980, y: 40, w: 30, h: 30 },
        { m: 'wood', x: 860, y: 120, w: 20, h: 80 },
        { m: 'wood', x: 1000, y: 120, w: 20, h: 80 },
        { m: 'wood', x: 930, y: 200, w: 160, h: 20 },
        { m: 'wood', x: 930, y: 220, w: 180, h: 60, shape: 'tri' },
        { m: 'wood', x: 1120, y: 0, w: 20, h: 70 },
        { m: 'wood', x: 1200, y: 0, w: 20, h: 70 },
        { m: 'wood', x: 1160, y: 70, w: 100, h: 20 },
        { m: 'stone', x: 1160, y: 0, w: 36, shape: 'circle' },
        { m: 'wood', x: 1160, y: 90, w: 110, h: 40, shape: 'tri' }
      ],
      pigs: [
        { type: 'basic', x: 880, y: 0 },
        { type: 'basic', x: 930, y: 120 }
      ]
    },
    {
      id: 'd1', chapter: 'desert', name: 'Zip Line',
      birds: ['yellow', 'yellow', 'red'],
      stars: [15000, 24000, 34000],
      blocks: [
        { m: 'wood', x: 850, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 850, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 850, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 850, y: 120, w: 40, h: 40 },
        { m: 'wood', x: 890, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 890, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 890, y: 80, w: 40, h: 40 },
        { m: 'wood', x: 890, y: 120, w: 40, h: 40 },
        { m: 'wood', x: 1055, y: 0, w: 20, h: 120 },
        { m: 'wood', x: 1145, y: 0, w: 20, h: 120 },
        { m: 'wood', x: 1100, y: 120, w: 110, h: 20 },
        { m: 'wood', x: 1055, y: 140, w: 20, h: 120 },
        { m: 'wood', x: 1145, y: 140, w: 20, h: 120 },
        { m: 'wood', x: 1100, y: 260, w: 110, h: 20 }
      ],
      pigs: [
        { type: 'basic', x: 1100, y: 0 },
        { type: 'basic', x: 1100, y: 140 },
        { type: 'basic', x: 1100, y: 280 }
      ]
    },
    {
      id: 'd2', chapter: 'desert', name: 'Helmet Hill',
      birds: ['red', 'yellow', 'yellow'],
      stars: [17000, 21000, 25000],
      hint: 'Helmet pigs can take a few hits before they pop.',
      blocks: [
        { m: 'stone', x: 680, y: 0, w: 40, h: 40 },
        { m: 'stone', x: 970, y: 0, w: 220, h: 20 },
        { m: 'wood', x: 880, y: 20, w: 20, h: 100 },
        { m: 'wood', x: 1060, y: 20, w: 20, h: 100 },
        { m: 'wood', x: 970, y: 120, w: 200, h: 20 },
        { m: 'wood', x: 895, y: 140, w: 40, h: 40 },
        { m: 'wood', x: 1045, y: 140, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 730, y: 0 },
        { type: 'helmet', x: 970, y: 20 },
        { type: 'basic', x: 970, y: 140 }
      ]
    },
    {
      id: 'd3', chapter: 'desert', name: 'Glass Act',
      birds: ['blue', 'blue', 'red'],
      stars: [20000, 29000, 39000],
      blocks: [
        { m: 'glass', x: 760, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 860, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 960, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 1060, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 1160, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 810, y: 90, w: 100, h: 20 },
        { m: 'glass', x: 810, y: 110, w: 100, h: 40, shape: 'tri' },
        { m: 'glass', x: 910, y: 90, w: 100, h: 20 },
        { m: 'glass', x: 910, y: 110, w: 100, h: 40, shape: 'tri' },
        { m: 'glass', x: 1010, y: 90, w: 100, h: 20 },
        { m: 'glass', x: 1010, y: 110, w: 100, h: 40, shape: 'tri' },
        { m: 'glass', x: 1110, y: 90, w: 100, h: 20 },
        { m: 'glass', x: 1110, y: 110, w: 100, h: 40, shape: 'tri' }
      ],
      pigs: [
        { type: 'basic', x: 810, y: 0, r: 18 },
        { type: 'basic', x: 910, y: 0, r: 18 },
        { type: 'basic', x: 1010, y: 0, r: 18 },
        { type: 'basic', x: 1110, y: 0, r: 18 }
      ]
    },
    {
      id: 'd4', chapter: 'desert', name: 'Mesa Lookout',
      birds: ['yellow', 'blue', 'red', 'yellow'],
      stars: [15000, 25000, 35000],
      blocks: [
        { m: 'terrain', x: 1050, y: 0, w: 300, h: 110 },
        { m: 'wood', x: 915, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 1025, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 970, y: 200, w: 130, h: 20 },
        { m: 'wood', x: 970, y: 220, w: 130, h: 50, shape: 'tri' },
        { m: 'glass', x: 1090, y: 110, w: 20, h: 80 },
        { m: 'glass', x: 1170, y: 110, w: 20, h: 80 },
        { m: 'glass', x: 1130, y: 190, w: 100, h: 20 },
        { m: 'wood', x: 780, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 860, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 820, y: 100, w: 100, h: 20 }
      ],
      pigs: [
        { type: 'basic', x: 970, y: 110 },
        { type: 'basic', x: 1130, y: 210 },
        { type: 'basic', x: 820, y: 0, r: 18 }
      ]
    },
    {
      id: 'd5', chapter: 'desert', name: 'Oasis Outpost',
      birds: ['blue', 'yellow', 'red', 'yellow'],
      stars: [22000, 31000, 40000],
      blocks: [
        { m: 'wood', x: 700, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 820, y: 0, w: 20, h: 90 },
        { m: 'wood', x: 760, y: 90, w: 140, h: 20 },
        { m: 'wood', x: 710, y: 110, w: 20, h: 80 },
        { m: 'wood', x: 810, y: 110, w: 20, h: 80 },
        { m: 'wood', x: 760, y: 190, w: 120, h: 20 },
        { m: 'wood', x: 760, y: 210, w: 130, h: 50, shape: 'tri' },
        { m: 'stone', x: 1060, y: 0, w: 240, h: 20 },
        { m: 'glass', x: 960, y: 20, w: 20, h: 100 },
        { m: 'glass', x: 1160, y: 20, w: 20, h: 100 },
        { m: 'glass', x: 1060, y: 120, w: 220, h: 20 },
        { m: 'glass', x: 990, y: 140, w: 40, h: 40 },
        { m: 'glass', x: 1130, y: 140, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 760, y: 0 },
        { type: 'basic', x: 760, y: 110 },
        { type: 'helmet', x: 1060, y: 20 },
        { type: 'basic', x: 1060, y: 140 }
      ]
    },
    {
      id: 'i1', chapter: 'ice', name: 'Cold Feet',
      birds: ['blue', 'blue', 'red'],
      stars: [20000, 28000, 37000],
      hint: 'Ice shatters easily. Trio loves it!',
      blocks: [
        { m: 'ice', x: 760, y: 0, w: 40, h: 40 },
        { m: 'ice', x: 760, y: 40, w: 40, h: 40 },
        { m: 'ice', x: 890, y: 0, w: 20, h: 100 },
        { m: 'ice', x: 1010, y: 0, w: 20, h: 100 },
        { m: 'ice', x: 950, y: 100, w: 140, h: 20 },
        { m: 'ice', x: 950, y: 120, w: 100, h: 20 },
        { m: 'ice', x: 1120, y: 0, w: 40, h: 40 },
        { m: 'ice', x: 1120, y: 40, w: 40, h: 40 },
        { m: 'ice', x: 1120, y: 80, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 760, y: 80 },
        { type: 'basic', x: 950, y: 0 },
        { type: 'basic', x: 950, y: 140 },
        { type: 'basic', x: 1120, y: 120 }
      ]
    },
    {
      id: 'i2', chapter: 'ice', name: 'Bunker Buster',
      birds: ['black', 'black', 'red'],
      stars: [14000, 23000, 33000],
      blocks: [
        { m: 'stone', x: 850, y: 0, w: 20, h: 80 },
        { m: 'stone', x: 990, y: 0, w: 20, h: 80 },
        { m: 'stone', x: 920, y: 80, w: 160, h: 20 },
        { m: 'stone', x: 920, y: 100, w: 120, h: 20 },
        { m: 'stone', x: 760, y: 0, w: 40, h: 40 },
        { m: 'stone', x: 760, y: 40, w: 40, h: 40 },
        { m: 'stone', x: 1060, y: 0, w: 20, h: 60 },
        { m: 'stone', x: 1160, y: 0, w: 20, h: 60 },
        { m: 'stone', x: 1110, y: 60, w: 120, h: 20 }
      ],
      pigs: [
        { type: 'helmet', x: 920, y: 0 },
        { type: 'helmet', x: 1110, y: 80 }
      ]
    },
    {
      id: 'i3', chapter: 'ice', name: 'Icicle Towers',
      birds: ['blue', 'black', 'yellow'],
      stars: [22000, 30000, 38000],
      blocks: [
        { m: 'ice', x: 700, y: 0, w: 20, h: 120 },
        { m: 'ice', x: 780, y: 0, w: 20, h: 120 },
        { m: 'ice', x: 740, y: 120, w: 100, h: 20 },
        { m: 'ice', x: 700, y: 140, w: 20, h: 100 },
        { m: 'ice', x: 780, y: 140, w: 20, h: 100 },
        { m: 'ice', x: 740, y: 240, w: 100, h: 20 },
        { m: 'wood', x: 885, y: 0, w: 20, h: 140 },
        { m: 'wood', x: 975, y: 0, w: 20, h: 140 },
        { m: 'wood', x: 930, y: 140, w: 110, h: 20 },
        { m: 'wood', x: 885, y: 160, w: 20, h: 110 },
        { m: 'wood', x: 975, y: 160, w: 20, h: 110 },
        { m: 'wood', x: 930, y: 270, w: 110, h: 20 },
        { m: 'stone', x: 1080, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1160, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1120, y: 110, w: 100, h: 20 },
        { m: 'stone', x: 1080, y: 130, w: 20, h: 90 },
        { m: 'stone', x: 1160, y: 130, w: 20, h: 90 },
        { m: 'stone', x: 1120, y: 220, w: 100, h: 20 }
      ],
      pigs: [
        { type: 'basic', x: 740, y: 260 },
        { type: 'basic', x: 930, y: 290 },
        { type: 'basic', x: 930, y: 0 },
        { type: 'helmet', x: 1120, y: 240 }
      ]
    },
    {
      id: 'i4', chapter: 'ice', name: 'Glacier Gate',
      birds: ['black', 'blue', 'yellow', 'red'],
      stars: [22000, 32000, 42000],
      blocks: [
        { m: 'terrain', x: 1150, y: 0, w: 260, h: 150 },
        { m: 'ice', x: 1080, y: 150, w: 20, h: 90 },
        { m: 'ice', x: 1200, y: 150, w: 20, h: 90 },
        { m: 'ice', x: 1140, y: 240, w: 140, h: 20 },
        { m: 'ice', x: 1140, y: 260, w: 100, h: 20 },
        { m: 'stone', x: 790, y: 0, w: 30, h: 140 },
        { m: 'stone', x: 910, y: 0, w: 30, h: 140 },
        { m: 'stone', x: 850, y: 140, w: 160, h: 20 },
        { m: 'ice', x: 850, y: 160, w: 40, h: 40 },
        { m: 'ice', x: 970, y: 0, w: 40, h: 40 },
        { m: 'ice', x: 970, y: 40, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'helmet', x: 1140, y: 150 },
        { type: 'basic', x: 1140, y: 280 },
        { type: 'basic', x: 850, y: 0 },
        { type: 'basic', x: 970, y: 80 }
      ]
    },
    {
      id: 'i5', chapter: 'ice', name: 'Frozen Keep',
      birds: ['black', 'blue', 'yellow', 'black'],
      stars: [34000, 46000, 59000],
      blocks: [
        { m: 'stone', x: 740, y: 0, w: 20, h: 120 },
        { m: 'stone', x: 820, y: 0, w: 20, h: 120 },
        { m: 'stone', x: 780, y: 120, w: 100, h: 20 },
        { m: 'ice', x: 740, y: 140, w: 20, h: 80 },
        { m: 'ice', x: 820, y: 140, w: 20, h: 80 },
        { m: 'ice', x: 780, y: 220, w: 100, h: 20 },
        { m: 'ice', x: 870, y: 0, w: 20, h: 100 },
        { m: 'ice', x: 1030, y: 0, w: 20, h: 100 },
        { m: 'ice', x: 950, y: 100, w: 180, h: 20 },
        { m: 'wood', x: 890, y: 120, w: 20, h: 70 },
        { m: 'wood', x: 1010, y: 120, w: 20, h: 70 },
        { m: 'wood', x: 950, y: 190, w: 140, h: 20 },
        { m: 'ice', x: 950, y: 210, w: 160, h: 50, shape: 'tri' },
        { m: 'stone', x: 1080, y: 0, w: 20, h: 120 },
        { m: 'stone', x: 1160, y: 0, w: 20, h: 120 },
        { m: 'stone', x: 1120, y: 120, w: 100, h: 20 },
        { m: 'ice', x: 1080, y: 140, w: 20, h: 80 },
        { m: 'ice', x: 1160, y: 140, w: 20, h: 80 },
        { m: 'ice', x: 1120, y: 220, w: 100, h: 20 }
      ],
      pigs: [
        { type: 'helmet', x: 780, y: 0, r: 20 },
        { type: 'basic', x: 780, y: 240 },
        { type: 'basic', x: 920, y: 0 },
        { type: 'basic', x: 980, y: 0 },
        { type: 'helmet', x: 950, y: 120 },
        { type: 'basic', x: 1120, y: 240 }
      ]
    },
    {
      id: 's1', chapter: 'coast', name: 'Egg Drop',
      birds: ['white', 'white', 'red'],
      stars: [15000, 19000, 24000],
      blocks: [
        { m: 'stone', x: 735, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 825, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 780, y: 70, w: 110, h: 20 },
        { m: 'wood', x: 780, y: 90, w: 30, h: 30 },
        { m: 'stone', x: 915, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 1005, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 960, y: 70, w: 110, h: 20 },
        { m: 'wood', x: 960, y: 90, w: 30, h: 30 },
        { m: 'stone', x: 1095, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 1185, y: 0, w: 20, h: 70 },
        { m: 'stone', x: 1140, y: 70, w: 110, h: 20 },
        { m: 'wood', x: 1140, y: 90, w: 30, h: 30 }
      ],
      pigs: [
        { type: 'basic', x: 780, y: 0 },
        { type: 'basic', x: 960, y: 0 },
        { type: 'basic', x: 1140, y: 0 }
      ]
    },
    {
      id: 's2', chapter: 'coast', name: 'Royal Cabana',
      birds: ['blue', 'big', 'white'],
      stars: [22000, 26000, 31000],
      hint: 'The King pig is big, tough and worth a fortune.',
      blocks: [
        { m: 'wood', x: 980, y: 0, w: 280, h: 20 },
        { m: 'glass', x: 860, y: 20, w: 20, h: 110 },
        { m: 'glass', x: 1100, y: 20, w: 20, h: 110 },
        { m: 'glass', x: 980, y: 130, w: 260, h: 20 },
        { m: 'wood', x: 900, y: 150, w: 20, h: 70 },
        { m: 'wood', x: 1060, y: 150, w: 20, h: 70 },
        { m: 'wood', x: 980, y: 220, w: 180, h: 20 },
        { m: 'wood', x: 980, y: 240, w: 200, h: 60, shape: 'tri' },
        { m: 'glass', x: 780, y: 0, w: 40, h: 40 },
        { m: 'glass', x: 780, y: 40, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'king', x: 980, y: 20 },
        { type: 'basic', x: 980, y: 150 },
        { type: 'basic', x: 780, y: 80 }
      ]
    },
    {
      id: 's3', chapter: 'coast', name: 'Tiki Tumble',
      birds: ['yellow', 'white', 'blue'],
      stars: [22000, 28000, 34000],
      hint: 'Boom crates explode when hit hard!',
      blocks: [
        { m: 'wood', x: 680, y: 0, w: 20, h: 120 },
        { m: 'wood', x: 760, y: 0, w: 20, h: 120 },
        { m: 'wood', x: 720, y: 120, w: 100, h: 20 },
        { m: 'tnt', x: 720, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 860, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 980, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 920, y: 100, w: 140, h: 20 },
        { m: 'glass', x: 870, y: 120, w: 20, h: 90 },
        { m: 'glass', x: 970, y: 120, w: 20, h: 90 },
        { m: 'glass', x: 920, y: 210, w: 120, h: 20 },
        { m: 'wood', x: 920, y: 230, w: 150, h: 50, shape: 'tri' },
        { m: 'stone', x: 1095, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 1185, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 1140, y: 90, w: 110, h: 20 },
        { m: 'tnt', x: 1120, y: 110, w: 36, h: 36 },
        { m: 'wood', x: 1166, y: 110, w: 30, h: 30 }
      ],
      pigs: [
        { type: 'basic', x: 720, y: 140 },
        { type: 'basic', x: 920, y: 0 },
        { type: 'basic', x: 920, y: 120 },
        { type: 'helmet', x: 1140, y: 0 }
      ]
    },
    {
      id: 's4', chapter: 'coast', name: 'Cliffside',
      birds: ['white', 'black', 'yellow'],
      stars: [22000, 27000, 32000],
      blocks: [
        { m: 'terrain', x: 1140, y: 0, w: 280, h: 220 },
        { m: 'terrain', x: 920, y: 0, w: 140, h: 100 },
        { m: 'wood', x: 875, y: 100, w: 20, h: 80 },
        { m: 'wood', x: 965, y: 100, w: 20, h: 80 },
        { m: 'wood', x: 920, y: 180, w: 110, h: 20 },
        { m: 'stone', x: 1070, y: 220, w: 20, h: 80 },
        { m: 'stone', x: 1170, y: 220, w: 20, h: 80 },
        { m: 'stone', x: 1120, y: 300, w: 120, h: 20 },
        { m: 'glass', x: 1120, y: 320, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 0, w: 20, h: 120 }
      ],
      pigs: [
        { type: 'basic', x: 920, y: 100 },
        { type: 'helmet', x: 1120, y: 220 },
        { type: 'basic', x: 1210, y: 220 },
        { type: 'basic', x: 770, y: 0 }
      ]
    },
    {
      id: 's5', chapter: 'coast', name: 'Coral Citadel',
      birds: ['big', 'black', 'white'],
      stars: [29000, 35000, 42000],
      blocks: [
        { m: 'stone', x: 970, y: 0, w: 300, h: 20 },
        { m: 'stone', x: 840, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 960, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 900, y: 120, w: 140, h: 20 },
        { m: 'stone', x: 990, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 1110, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 1050, y: 120, w: 140, h: 20 },
        { m: 'glass', x: 975, y: 140, w: 300, h: 20 },
        { m: 'glass', x: 885, y: 160, w: 20, h: 110 },
        { m: 'glass', x: 1065, y: 160, w: 20, h: 110 },
        { m: 'glass', x: 975, y: 270, w: 200, h: 20 },
        { m: 'glass', x: 975, y: 290, w: 220, h: 60, shape: 'tri' },
        { m: 'glass', x: 730, y: 0, w: 40, h: 40 },
        { m: 'glass', x: 730, y: 40, w: 40, h: 40 },
        { m: 'glass', x: 730, y: 80, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 900, y: 20 },
        { type: 'helmet', x: 1050, y: 20 },
        { type: 'king', x: 975, y: 160 },
        { type: 'basic', x: 730, y: 120 }
      ]
    },
    {
      id: 'n1', chapter: 'castle', name: 'Night Watch',
      birds: ['yellow', 'black', 'blue'],
      stars: [22000, 29000, 37000],
      blocks: [
        { m: 'wood', x: 740, y: 0, w: 20, h: 130 },
        { m: 'wood', x: 820, y: 0, w: 20, h: 130 },
        { m: 'wood', x: 780, y: 130, w: 100, h: 20 },
        { m: 'glass', x: 740, y: 150, w: 20, h: 110 },
        { m: 'glass', x: 820, y: 150, w: 20, h: 110 },
        { m: 'glass', x: 780, y: 260, w: 100, h: 20 },
        { m: 'stone', x: 930, y: 0, w: 20, h: 130 },
        { m: 'stone', x: 1010, y: 0, w: 20, h: 130 },
        { m: 'stone', x: 970, y: 130, w: 100, h: 20 },
        { m: 'wood', x: 930, y: 150, w: 20, h: 110 },
        { m: 'wood', x: 1010, y: 150, w: 20, h: 110 },
        { m: 'wood', x: 970, y: 260, w: 100, h: 20 },
        { m: 'wood', x: 1110, y: 0, w: 20, h: 130 },
        { m: 'wood', x: 1190, y: 0, w: 20, h: 130 },
        { m: 'wood', x: 1150, y: 130, w: 100, h: 20 },
        { m: 'ice', x: 1110, y: 150, w: 20, h: 110 },
        { m: 'ice', x: 1190, y: 150, w: 20, h: 110 },
        { m: 'ice', x: 1150, y: 260, w: 100, h: 20 }
      ],
      pigs: [
        { type: 'basic', x: 780, y: 280 },
        { type: 'helmet', x: 970, y: 280 },
        { type: 'basic', x: 1150, y: 280 },
        { type: 'basic', x: 970, y: 0 }
      ]
    },
    {
      id: 'n2', chapter: 'castle', name: 'Moat and Bailey',
      birds: ['black', 'white'],
      stars: [24000, 31000, 38000],
      blocks: [
        { m: 'stone', x: 700, y: 0, w: 40, h: 40 },
        { m: 'stone', x: 700, y: 40, w: 40, h: 40 },
        { m: 'stone', x: 700, y: 80, w: 40, h: 40 },
        { m: 'stone', x: 820, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1020, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 920, y: 110, w: 220, h: 20 },
        { m: 'tnt', x: 920, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 850, y: 130, w: 20, h: 80 },
        { m: 'wood', x: 990, y: 130, w: 20, h: 80 },
        { m: 'wood', x: 920, y: 210, w: 160, h: 20 },
        { m: 'stone', x: 920, y: 230, w: 180, h: 50, shape: 'tri' },
        { m: 'stone', x: 1100, y: 0, w: 20, h: 160 },
        { m: 'stone', x: 1180, y: 0, w: 20, h: 160 },
        { m: 'stone', x: 1140, y: 160, w: 100, h: 20 },
        { m: 'stone', x: 1100, y: 180, w: 20, h: 30 },
        { m: 'stone', x: 1180, y: 180, w: 20, h: 30 }
      ],
      pigs: [
        { type: 'basic', x: 860, y: 0 },
        { type: 'basic', x: 980, y: 0 },
        { type: 'helmet', x: 920, y: 130 },
        { type: 'helmet', x: 1140, y: 180 }
      ]
    },
    {
      id: 'n3', chapter: 'castle', name: 'Crystal Spire',
      birds: ['blue', 'big', 'black', 'white'],
      stars: [34000, 41000, 49000],
      blocks: [
        { m: 'stone', x: 1020, y: 0, w: 200, h: 20 },
        { m: 'stone', x: 940, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 1100, y: 20, w: 20, h: 100 },
        { m: 'stone', x: 1020, y: 120, w: 180, h: 20 },
        { m: 'ice', x: 955, y: 140, w: 20, h: 100 },
        { m: 'ice', x: 1085, y: 140, w: 20, h: 100 },
        { m: 'ice', x: 1020, y: 240, w: 150, h: 20 },
        { m: 'glass', x: 970, y: 260, w: 20, h: 100 },
        { m: 'glass', x: 1070, y: 260, w: 20, h: 100 },
        { m: 'glass', x: 1020, y: 360, w: 120, h: 20 },
        { m: 'stone', x: 1020, y: 380, w: 140, h: 20 },
        { m: 'ice', x: 780, y: 0, w: 40, h: 40 },
        { m: 'ice', x: 780, y: 40, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'helmet', x: 1020, y: 20 },
        { type: 'basic', x: 1020, y: 140 },
        { type: 'basic', x: 1020, y: 260 },
        { type: 'king', x: 1020, y: 400 },
        { type: 'basic', x: 780, y: 80 }
      ]
    },
    {
      id: 'n4', chapter: 'castle', name: 'The Vault',
      birds: ['black', 'white', 'big'],
      stars: [29000, 35000, 42000],
      blocks: [
        { m: 'stone', x: 870, y: 0, w: 30, h: 120 },
        { m: 'stone', x: 1070, y: 0, w: 30, h: 120 },
        { m: 'tnt', x: 925, y: 0, w: 40, h: 40 },
        { m: 'stone', x: 970, y: 120, w: 260, h: 20 },
        { m: 'wood', x: 880, y: 140, w: 20, h: 80 },
        { m: 'wood', x: 1060, y: 140, w: 20, h: 80 },
        { m: 'wood', x: 970, y: 220, w: 200, h: 20 },
        { m: 'stone', x: 970, y: 240, w: 220, h: 60, shape: 'tri' },
        { m: 'wood', x: 720, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 720, y: 80, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'king', x: 985, y: 0 },
        { type: 'helmet', x: 970, y: 140 },
        { type: 'basic', x: 720, y: 120 },
        { type: 'basic', x: 1180, y: 0 }
      ]
    },
    {
      id: 'n5', chapter: 'castle', name: 'The Last Stand',
      birds: ['red', 'blue', 'yellow', 'black', 'white'],
      stars: [43000, 54000, 66000],
      blocks: [
        { m: 'stone', x: 670, y: 0, w: 20, h: 140 },
        { m: 'stone', x: 750, y: 0, w: 20, h: 140 },
        { m: 'stone', x: 710, y: 140, w: 100, h: 20 },
        { m: 'wood', x: 670, y: 160, w: 20, h: 90 },
        { m: 'wood', x: 750, y: 160, w: 20, h: 90 },
        { m: 'wood', x: 710, y: 250, w: 100, h: 20 },
        { m: 'stone', x: 950, y: 0, w: 300, h: 20 },
        { m: 'stone', x: 815, y: 20, w: 20, h: 110 },
        { m: 'stone', x: 945, y: 20, w: 20, h: 110 },
        { m: 'stone', x: 880, y: 130, w: 150, h: 20 },
        { m: 'stone', x: 970, y: 20, w: 20, h: 110 },
        { m: 'stone', x: 1090, y: 20, w: 20, h: 110 },
        { m: 'stone', x: 1030, y: 130, w: 140, h: 20 },
        { m: 'tnt', x: 1030, y: 20, w: 40, h: 40 },
        { m: 'wood', x: 955, y: 150, w: 300, h: 20 },
        { m: 'glass', x: 865, y: 170, w: 20, h: 100 },
        { m: 'glass', x: 1045, y: 170, w: 20, h: 100 },
        { m: 'glass', x: 955, y: 270, w: 200, h: 20 },
        { m: 'stone', x: 955, y: 290, w: 220, h: 60, shape: 'tri' },
        { m: 'ice', x: 1140, y: 0, w: 20, h: 150 },
        { m: 'ice', x: 1220, y: 0, w: 20, h: 150 },
        { m: 'ice', x: 1180, y: 150, w: 100, h: 20 },
        { m: 'wood', x: 1140, y: 170, w: 20, h: 90 },
        { m: 'wood', x: 1220, y: 170, w: 20, h: 90 },
        { m: 'wood', x: 1180, y: 260, w: 100, h: 20 }
      ],
      pigs: [
        { type: 'helmet', x: 710, y: 0, r: 20 },
        { type: 'basic', x: 710, y: 270 },
        { type: 'king', x: 880, y: 20, r: 30 },
        { type: 'king', x: 955, y: 170 },
        { type: 'helmet', x: 1180, y: 280 }
      ]
    },
    {
      id: 'j1', chapter: 'jungle', name: 'Girder Grove',
      birds: ['red', 'black', 'big', 'red'],
      stars: [29000, 37000, 45000],
      hint: 'Steel girders shrug off most birds. Boomer and Bruno can bend them!',
      blocks: [
        { m: 'terrain', x: 820, y: 0, w: 280, h: 30 },
        { m: 'metal', x: 720, y: 30, w: 20, h: 80 },
        { m: 'metal', x: 820, y: 30, w: 20, h: 80 },
        { m: 'metal', x: 920, y: 30, w: 20, h: 80 },
        { m: 'metal', x: 820, y: 110, w: 220, h: 20 },
        { m: 'stone', x: 750, y: 130, w: 20, h: 70 },
        { m: 'stone', x: 890, y: 130, w: 20, h: 70 },
        { m: 'stone', x: 820, y: 200, w: 160, h: 20 },
        { m: 'stone', x: 820, y: 220, w: 180, h: 45, shape: 'tri' },
        { m: 'wood', x: 1130, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 1210, y: 0, w: 20, h: 100 },
        { m: 'wood', x: 1170, y: 100, w: 100, h: 20 },
        { m: 'wood', x: 1135, y: 120, w: 20, h: 60 },
        { m: 'wood', x: 1205, y: 120, w: 20, h: 60 },
        { m: 'wood', x: 1170, y: 180, w: 90, h: 20 },
        { m: 'wood', x: 1170, y: 200, w: 100, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 770, y: 30 },
        { type: 'helmet', x: 870, y: 30 },
        { type: 'basic', x: 820, y: 130 },
        { type: 'basic', x: 1170, y: 0 },
        { type: 'basic', x: 1170, y: 120 }
      ]
    },
    {
      id: 'j2', chapter: 'jungle', name: 'Terrace Steps',
      birds: ['blue', 'black', 'red'],
      stars: [24000, 32000, 40000],
      blocks: [
        { m: 'terrain', x: 780, y: 0, w: 160, h: 50 },
        { m: 'terrain', x: 950, y: 0, w: 180, h: 110 },
        { m: 'terrain', x: 1140, y: 0, w: 200, h: 150 },
        { m: 'stone', x: 735, y: 50, w: 20, h: 80 },
        { m: 'stone', x: 825, y: 50, w: 20, h: 80 },
        { m: 'metal', x: 780, y: 130, w: 110, h: 20 },
        { m: 'stone', x: 780, y: 150, w: 120, h: 35, shape: 'tri' },
        { m: 'wood', x: 895, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 1005, y: 110, w: 20, h: 90 },
        { m: 'wood', x: 950, y: 200, w: 130, h: 20 },
        { m: 'wood', x: 915, y: 220, w: 20, h: 40 },
        { m: 'wood', x: 985, y: 220, w: 20, h: 40 },
        { m: 'wood', x: 950, y: 260, w: 90, h: 20 },
        { m: 'wood', x: 950, y: 280, w: 100, h: 30, shape: 'tri' },
        { m: 'glass', x: 1080, y: 150, w: 20, h: 90 },
        { m: 'glass', x: 1200, y: 150, w: 20, h: 90 },
        { m: 'glass', x: 1140, y: 240, w: 140, h: 20 },
        { m: 'ice', x: 1095, y: 260, w: 20, h: 60 },
        { m: 'ice', x: 1185, y: 260, w: 20, h: 60 },
        { m: 'ice', x: 1140, y: 320, w: 110, h: 20 },
        { m: 'glass', x: 1140, y: 340, w: 110, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 780, y: 50 },
        { type: 'helmet', x: 950, y: 110 },
        { type: 'basic', x: 1140, y: 150 },
        { type: 'basic', x: 1140, y: 260 }
      ]
    },
    {
      id: 'j3', chapter: 'jungle', name: 'Canopy Walk',
      birds: ['white', 'yellow', 'black', 'blue'],
      stars: [31000, 40000, 50000],
      blocks: [
        { m: 'stone', x: 730, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 810, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 770, y: 110, w: 100, h: 20 },
        { m: 'stone', x: 730, y: 130, w: 20, h: 100 },
        { m: 'stone', x: 810, y: 130, w: 20, h: 100 },
        { m: 'metal', x: 770, y: 230, w: 100, h: 20 },
        { m: 'stone', x: 1110, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1190, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1150, y: 110, w: 100, h: 20 },
        { m: 'stone', x: 1110, y: 130, w: 20, h: 100 },
        { m: 'stone', x: 1190, y: 130, w: 20, h: 100 },
        { m: 'metal', x: 1150, y: 230, w: 100, h: 20 },
        { m: 'wood', x: 960, y: 250, w: 340, h: 16 },
        { m: 'wood', x: 920, y: 266, w: 20, h: 60 },
        { m: 'wood', x: 1000, y: 266, w: 20, h: 60 },
        { m: 'wood', x: 960, y: 326, w: 100, h: 20 },
        { m: 'wood', x: 960, y: 346, w: 100, h: 30, shape: 'tri' },
        { m: 'glass', x: 910, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 1010, y: 0, w: 20, h: 90 },
        { m: 'glass', x: 960, y: 90, w: 120, h: 20 },
        { m: 'stone', x: 960, y: 110, w: 120, h: 35, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 770, y: 0 },
        { type: 'helmet', x: 770, y: 130 },
        { type: 'helmet', x: 1150, y: 130 },
        { type: 'basic', x: 960, y: 266 },
        { type: 'basic', x: 960, y: 0 }
      ]
    },
    {
      id: 'j4', chapter: 'jungle', name: 'Idol Vault',
      birds: ['blue', 'big', 'black', 'white'],
      stars: [38000, 47000, 56000],
      blocks: [
        { m: 'terrain', x: 980, y: 0, w: 260, h: 40 },
        { m: 'metal', x: 920, y: 40, w: 20, h: 90 },
        { m: 'metal', x: 1040, y: 40, w: 20, h: 90 },
        { m: 'metal', x: 980, y: 130, w: 140, h: 20 },
        { m: 'stone', x: 935, y: 150, w: 20, h: 60 },
        { m: 'stone', x: 1025, y: 150, w: 20, h: 60 },
        { m: 'stone', x: 980, y: 210, w: 110, h: 20 },
        { m: 'stone', x: 980, y: 230, w: 150, h: 45, shape: 'tri' },
        { m: 'stone', x: 690, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 770, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 730, y: 90, w: 100, h: 20 },
        { m: 'stone', x: 700, y: 110, w: 20, h: 60 },
        { m: 'stone', x: 760, y: 110, w: 20, h: 60 },
        { m: 'metal', x: 730, y: 170, w: 80, h: 20 },
        { m: 'stone', x: 730, y: 190, w: 90, h: 30, shape: 'tri' },
        { m: 'ice', x: 1170, y: 0, w: 20, h: 90 },
        { m: 'ice', x: 1240, y: 0, w: 20, h: 90 },
        { m: 'ice', x: 1205, y: 90, w: 90, h: 20 },
        { m: 'ice', x: 1175, y: 110, w: 20, h: 60 },
        { m: 'ice', x: 1235, y: 110, w: 20, h: 60 },
        { m: 'glass', x: 1205, y: 170, w: 80, h: 20 },
        { m: 'glass', x: 1205, y: 190, w: 90, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'king', x: 980, y: 40 },
        { type: 'helmet', x: 980, y: 150 },
        { type: 'helmet', x: 730, y: 0 },
        { type: 'basic', x: 730, y: 110 },
        { type: 'helmet', x: 1205, y: 0 }
      ]
    },
    {
      id: 'j5', chapter: 'jungle', name: 'Sun Temple',
      birds: ['big', 'black', 'white', 'blue'],
      stars: [38000, 43000, 49000],
      blocks: [
        { m: 'stone', x: 580, y: 0, w: 20, h: 100 },
        { m: 'stone', x: 660, y: 0, w: 20, h: 100 },
        { m: 'stone', x: 620, y: 100, w: 100, h: 20 },
        { m: 'wood', x: 585, y: 120, w: 20, h: 50 },
        { m: 'wood', x: 655, y: 120, w: 20, h: 50 },
        { m: 'wood', x: 620, y: 170, w: 90, h: 20 },
        { m: 'stone', x: 620, y: 190, w: 100, h: 35, shape: 'tri' },
        { m: 'terrain', x: 920, y: 0, w: 360, h: 40 },
        { m: 'terrain', x: 920, y: 40, w: 260, h: 40 },
        { m: 'terrain', x: 860, y: 80, w: 40, h: 80 },
        { m: 'terrain', x: 980, y: 80, w: 40, h: 80 },
        { m: 'metal', x: 920, y: 160, w: 120, h: 20 },
        { m: 'stone', x: 920, y: 180, w: 100, h: 20 },
        { m: 'stone', x: 885, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 955, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 920, y: 250, w: 90, h: 20 },
        { m: 'stone', x: 920, y: 270, w: 100, h: 35, shape: 'tri' },
        { m: 'terrain', x: 1200, y: 0, w: 90, h: 150 },
        { m: 'glass', x: 1165, y: 150, w: 20, h: 70 },
        { m: 'glass', x: 1235, y: 150, w: 20, h: 70 },
        { m: 'glass', x: 1200, y: 220, w: 90, h: 20 },
        { m: 'ice', x: 1200, y: 240, w: 100, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 620, y: 0 },
        { type: 'basic', x: 620, y: 120 },
        { type: 'king', x: 920, y: 80 },
        { type: 'helmet', x: 920, y: 200 },
        { type: 'helmet', x: 1200, y: 150 }
      ]
    },
    {
      id: 'a1', chapter: 'autumn', name: 'First Frost',
      birds: ['blue', 'yellow', 'blue'],
      stars: [22000, 24000, 26000],
      hint: 'Trio shatters frosted panes, Zip splinters wood. Pick the right bird for each target!',
      blocks: [
        { m: 'wood', x: 720, y: 0, w: 130, h: 16 },
        { m: 'ice', x: 670, y: 16, w: 20, h: 80 },
        { m: 'ice', x: 770, y: 16, w: 20, h: 80 },
        { m: 'glass', x: 720, y: 96, w: 120, h: 14 },
        { m: 'glass', x: 720, y: 110, w: 130, h: 40, shape: 'tri' },
        { m: 'stone', x: 930, y: 0, w: 150, h: 20 },
        { m: 'wood', x: 875, y: 20, w: 30, h: 100 },
        { m: 'wood', x: 985, y: 20, w: 30, h: 100 },
        { m: 'wood', x: 930, y: 120, w: 140, h: 20 },
        { m: 'wood', x: 890, y: 20, w: 20, h: 30 },
        { m: 'wood', x: 970, y: 20, w: 20, h: 30 },
        { m: 'wood', x: 930, y: 140, w: 150, h: 50, shape: 'tri' },
        { m: 'terrain', x: 1170, y: 0, w: 160, h: 100 },
        { m: 'ice', x: 1105, y: 100, w: 20, h: 80 },
        { m: 'ice', x: 1235, y: 100, w: 20, h: 80 },
        { m: 'glass', x: 1170, y: 180, w: 150, h: 14 },
        { m: 'glass', x: 1170, y: 194, w: 150, h: 45, shape: 'tri' }
      ],
      pigs: [
        { type: 'basic', x: 720, y: 16 },
        { type: 'helmet', x: 930, y: 20 },
        { type: 'basic', x: 1135, y: 100 },
        { type: 'basic', x: 1205, y: 100 }
      ]
    },
    {
      id: 'a2', chapter: 'autumn', name: 'Hayloft Harvest',
      birds: ['yellow', 'blue', 'red', 'yellow'],
      stars: [22000, 25000, 28000],
      blocks: [
        { m: 'terrain', x: 700, y: 0, w: 140, h: 90 },
        { m: 'ice', x: 655, y: 90, w: 20, h: 70 },
        { m: 'ice', x: 745, y: 90, w: 20, h: 70 },
        { m: 'stone', x: 700, y: 160, w: 110, h: 20 },
        { m: 'wood', x: 700, y: 180, w: 120, h: 40, shape: 'tri' },
        { m: 'stone', x: 960, y: 0, w: 300, h: 20 },
        { m: 'wood', x: 820, y: 20, w: 20, h: 110 },
        { m: 'wood', x: 915, y: 20, w: 20, h: 110 },
        { m: 'wood', x: 1005, y: 20, w: 20, h: 110 },
        { m: 'wood', x: 1100, y: 20, w: 20, h: 110 },
        { m: 'wood', x: 867, y: 20, w: 40, shape: 'circle' },
        { m: 'wood', x: 1053, y: 20, w: 40, shape: 'circle' },
        { m: 'wood', x: 960, y: 130, w: 300, h: 20 },
        { m: 'wood', x: 830, y: 150, w: 20, h: 90 },
        { m: 'wood', x: 1090, y: 150, w: 20, h: 90 },
        { m: 'wood', x: 960, y: 240, w: 280, h: 20 },
        { m: 'wood', x: 885, y: 150, w: 40, h: 30 },
        { m: 'wood', x: 1035, y: 150, w: 40, h: 30 },
        { m: 'wood', x: 960, y: 260, w: 300, h: 80, shape: 'tri' },
        { m: 'wood', x: 1185, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 1225, y: 0, w: 40, h: 40 },
        { m: 'wood', x: 1205, y: 40, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'basic', x: 700, y: 90 },
        { type: 'helmet', x: 960, y: 20 },
        { type: 'basic', x: 960, y: 150 },
        { type: 'basic', x: 1205, y: 80 }
      ]
    },
    {
      id: 'a3', chapter: 'autumn', name: 'Scarecrow Ridge',
      birds: ['yellow', 'white', 'red', 'white'],
      stars: [26000, 28000, 30000],
      blocks: [
        { m: 'terrain', x: 755, y: 0, w: 110, h: 90 },
        { m: 'terrain', x: 940, y: 0, w: 140, h: 90 },
        { m: 'terrain', x: 1135, y: 0, w: 130, h: 90 },
        { m: 'wood', x: 840, y: 90, w: 80, h: 14 },
        { m: 'wood', x: 1040, y: 90, w: 80, h: 14 },
        { m: 'wood', x: 755, y: 90, w: 14, h: 130 },
        { m: 'wood', x: 755, y: 220, w: 80, h: 12 },
        { m: 'wood', x: 940, y: 90, w: 14, h: 100 },
        { m: 'wood', x: 940, y: 190, w: 80, h: 12 },
        { m: 'wood', x: 1135, y: 90, w: 14, h: 130 },
        { m: 'wood', x: 1135, y: 220, w: 80, h: 12 },
        { m: 'stone', x: 620, y: 0, w: 100, h: 16 },
        { m: 'wood', x: 585, y: 16, w: 20, h: 60 },
        { m: 'wood', x: 655, y: 16, w: 20, h: 60 },
        { m: 'wood', x: 620, y: 76, w: 90, h: 20 },
        { m: 'wood', x: 620, y: 96, w: 100, h: 36, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 620, y: 16 },
        { type: 'helmet', x: 840, y: 0 },
        { type: 'basic', x: 940, y: 202 },
        { type: 'helmet', x: 1040, y: 0 }
      ]
    },
    {
      id: 'a4', chapter: 'autumn', name: 'Twin Silos',
      birds: ['yellow', 'black', 'black'],
      stars: [31000, 39000, 48000],
      blocks: [
        { m: 'stone', x: 660, y: 0, w: 130, h: 20 },
        { m: 'stone', x: 610, y: 20, w: 20, h: 90 },
        { m: 'stone', x: 710, y: 20, w: 20, h: 90 },
        { m: 'metal', x: 660, y: 110, w: 140, h: 16 },
        { m: 'wood', x: 610, y: 126, w: 20, h: 90 },
        { m: 'wood', x: 710, y: 126, w: 20, h: 90 },
        { m: 'metal', x: 660, y: 216, w: 140, h: 16 },
        { m: 'wood', x: 610, y: 232, w: 20, h: 80 },
        { m: 'wood', x: 710, y: 232, w: 20, h: 80 },
        { m: 'wood', x: 660, y: 312, w: 130, h: 16 },
        { m: 'wood', x: 660, y: 328, w: 130, h: 50, shape: 'tri' },
        { m: 'stone', x: 1200, y: 0, w: 130, h: 20 },
        { m: 'stone', x: 1150, y: 20, w: 20, h: 90 },
        { m: 'stone', x: 1250, y: 20, w: 20, h: 90 },
        { m: 'metal', x: 1200, y: 110, w: 140, h: 16 },
        { m: 'wood', x: 1150, y: 126, w: 20, h: 90 },
        { m: 'wood', x: 1250, y: 126, w: 20, h: 90 },
        { m: 'metal', x: 1200, y: 216, w: 140, h: 16 },
        { m: 'wood', x: 1150, y: 232, w: 20, h: 80 },
        { m: 'wood', x: 1250, y: 232, w: 20, h: 80 },
        { m: 'wood', x: 1200, y: 312, w: 130, h: 16 },
        { m: 'wood', x: 1200, y: 328, w: 130, h: 50, shape: 'tri' },
        { m: 'wood', x: 900, y: 0, w: 20, h: 200 },
        { m: 'wood', x: 960, y: 0, w: 20, h: 200 },
        { m: 'wood', x: 930, y: 200, w: 80, h: 20 },
        { m: 'wood', x: 895, y: 220, w: 20, h: 60 },
        { m: 'wood', x: 965, y: 220, w: 20, h: 60 },
        { m: 'wood', x: 930, y: 280, w: 90, h: 20 },
        { m: 'wood', x: 930, y: 300, w: 100, h: 40, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 660, y: 20 },
        { type: 'basic', x: 660, y: 232 },
        { type: 'helmet', x: 930, y: 220 },
        { type: 'helmet', x: 1200, y: 20 },
        { type: 'basic', x: 1200, y: 232 }
      ]
    },
    {
      id: 'a5', chapter: 'autumn', name: 'The Old Mill',
      birds: ['yellow', 'blue', 'big', 'black'],
      stars: [41000, 44000, 47000],
      blocks: [
        { m: 'stone', x: 640, y: 0, w: 130, h: 20 },
        { m: 'stone', x: 585, y: 20, w: 20, h: 80 },
        { m: 'stone', x: 695, y: 20, w: 20, h: 80 },
        { m: 'stone', x: 640, y: 100, w: 130, h: 20 },
        { m: 'wood', x: 590, y: 120, w: 20, h: 60 },
        { m: 'wood', x: 690, y: 120, w: 20, h: 60 },
        { m: 'wood', x: 640, y: 180, w: 120, h: 20 },
        { m: 'wood', x: 640, y: 200, w: 140, h: 45, shape: 'tri' },
        { m: 'stone', x: 718, y: 0, w: 30, h: 30 },
        { m: 'stone', x: 832, y: 0, w: 30, h: 30 },
        { m: 'wood', x: 775, y: 0, w: 90, shape: 'circle' },
        { m: 'wood', x: 895, y: 0, w: 90, h: 14 },
        { m: 'ice', x: 862, y: 14, w: 14, h: 70 },
        { m: 'ice', x: 928, y: 14, w: 14, h: 70 },
        { m: 'wood', x: 895, y: 84, w: 90, h: 14 },
        { m: 'wood', x: 895, y: 98, w: 100, h: 35, shape: 'tri' },
        { m: 'terrain', x: 1085, y: 0, w: 170, h: 110 },
        { m: 'terrain', x: 1240, y: 0, w: 20, h: 110 },
        { m: 'stone', x: 1015, y: 110, w: 30, h: 90 },
        { m: 'stone', x: 1135, y: 110, w: 30, h: 90 },
        { m: 'metal', x: 1075, y: 200, w: 150, h: 20 },
        { m: 'wood', x: 1010, y: 220, w: 20, h: 80 },
        { m: 'wood', x: 1140, y: 220, w: 20, h: 80 },
        { m: 'wood', x: 1075, y: 300, w: 150, h: 16 },
        { m: 'wood', x: 1075, y: 316, w: 160, h: 50, shape: 'tri' },
        { m: 'stone', x: 1200, y: 110, w: 90, h: 14 }
      ],
      pigs: [
        { type: 'helmet', x: 640, y: 20 },
        { type: 'basic', x: 640, y: 120 },
        { type: 'basic', x: 895, y: 14 },
        { type: 'king', x: 1075, y: 110 },
        { type: 'helmet', x: 1075, y: 220 },
        { type: 'basic', x: 1200, y: 0 }
      ]
    },
    {
      id: 'h1', chapter: 'harbor', name: 'Boom Crate Wharf',
      birds: ['red', 'white', 'black'],
      stars: [38000, 46000, 54000],
      hint: 'Boom crates sit locked in steel containers. Rattle a container hard enough and it goes up!',
      blocks: [
        { m: 'terrain', x: 940, y: 0, w: 600, h: 30 },
        { m: 'metal', x: 665, y: 30, w: 14, h: 80 },
        { m: 'metal', x: 775, y: 30, w: 14, h: 80 },
        { m: 'metal', x: 720, y: 110, w: 124, h: 14 },
        { m: 'tnt', x: 742, y: 30, w: 40, h: 40 },
        { m: 'stone', x: 678, y: 124, w: 14, h: 60 },
        { m: 'stone', x: 762, y: 124, w: 14, h: 60 },
        { m: 'stone', x: 720, y: 184, w: 110, h: 14 },
        { m: 'metal', x: 885, y: 30, w: 14, h: 80 },
        { m: 'metal', x: 995, y: 30, w: 14, h: 80 },
        { m: 'metal', x: 940, y: 110, w: 124, h: 14 },
        { m: 'tnt', x: 962, y: 30, w: 40, h: 40 },
        { m: 'stone', x: 898, y: 124, w: 14, h: 60 },
        { m: 'stone', x: 982, y: 124, w: 14, h: 60 },
        { m: 'stone', x: 940, y: 184, w: 110, h: 14 },
        { m: 'stone', x: 1150, y: 30, w: 20, h: 100 },
        { m: 'stone', x: 1230, y: 30, w: 20, h: 100 },
        { m: 'stone', x: 1190, y: 130, w: 110, h: 20 },
        { m: 'stone', x: 1190, y: 150, w: 120, h: 36, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 697, y: 30 },
        { type: 'basic', x: 720, y: 124 },
        { type: 'helmet', x: 917, y: 30 },
        { type: 'helmet', x: 940, y: 124 },
        { type: 'king', x: 1190, y: 30, r: 30 }
      ]
    },
    {
      id: 'h2', chapter: 'harbor', name: 'Rickety Pier',
      birds: ['blue', 'yellow', 'white'],
      stars: [36000, 38000, 41000],
      hint: 'Steel hulls shrug off a direct hit. Come down on the boat from above!',
      blocks: [
        { m: 'wood', x: 615, y: 0, w: 14, h: 100 },
        { m: 'wood', x: 680, y: 0, w: 14, h: 100 },
        { m: 'wood', x: 770, y: 0, w: 14, h: 100 },
        { m: 'wood', x: 835, y: 0, w: 14, h: 100 },
        { m: 'wood', x: 725, y: 100, w: 250, h: 12 },
        { m: 'glass', x: 678, y: 112, w: 12, h: 70 },
        { m: 'glass', x: 772, y: 112, w: 12, h: 70 },
        { m: 'wood', x: 725, y: 182, w: 120, h: 12 },
        { m: 'wood', x: 725, y: 194, w: 140, h: 40, shape: 'tri' },
        { m: 'stone', x: 970, y: 0, w: 140, h: 16 },
        { m: 'wood', x: 912, y: 16, w: 20, h: 90 },
        { m: 'wood', x: 1028, y: 16, w: 20, h: 90 },
        { m: 'wood', x: 970, y: 106, w: 140, h: 16 },
        { m: 'wood', x: 970, y: 122, w: 150, h: 46, shape: 'tri' },
        { m: 'metal', x: 1168, y: 0, w: 140, h: 14 },
        { m: 'metal', x: 1105, y: 14, w: 14, h: 50 },
        { m: 'metal', x: 1231, y: 14, w: 14, h: 50 },
        { m: 'wood', x: 1168, y: 64, w: 150, h: 12 },
        { m: 'wood', x: 1140, y: 76, w: 12, h: 50 },
        { m: 'wood', x: 1196, y: 76, w: 12, h: 50 },
        { m: 'wood', x: 1168, y: 126, w: 70, h: 12 },
        { m: 'wood', x: 1225, y: 76, w: 10, h: 120 }
      ],
      pigs: [
        { type: 'basic', x: 725, y: 112 },
        { type: 'helmet', x: 725, y: 0 },
        { type: 'basic', x: 945, y: 16 },
        { type: 'helmet', x: 995, y: 16 },
        { type: 'helmet', x: 1150, y: 14 },
        { type: 'basic', x: 1168, y: 76 }
      ]
    },
    {
      id: 'h3', chapter: 'harbor', name: 'Lighthouse Point',
      birds: ['blue', 'big', 'black'],
      stars: [36000, 38000, 41000],
      blocks: [
        { m: 'stone', x: 630, y: 0, w: 20, h: 80 },
        { m: 'stone', x: 750, y: 0, w: 20, h: 80 },
        { m: 'wood', x: 690, y: 80, w: 144, h: 14 },
        { m: 'wood', x: 690, y: 94, w: 160, h: 48, shape: 'tri' },
        { m: 'terrain', x: 1060, y: 0, w: 220, h: 60 },
        { m: 'stone', x: 1005, y: 60, w: 20, h: 110 },
        { m: 'stone', x: 1115, y: 60, w: 20, h: 110 },
        { m: 'stone', x: 1060, y: 170, w: 140, h: 20 },
        { m: 'stone', x: 1020, y: 190, w: 18, h: 100 },
        { m: 'stone', x: 1100, y: 190, w: 18, h: 100 },
        { m: 'stone', x: 1060, y: 290, w: 106, h: 18 },
        { m: 'glass', x: 1032, y: 308, w: 12, h: 56 },
        { m: 'glass', x: 1088, y: 308, w: 12, h: 56 },
        { m: 'metal', x: 1060, y: 364, w: 80, h: 12 },
        { m: 'metal', x: 1060, y: 376, w: 90, h: 36, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 665, y: 0 },
        { type: 'helmet', x: 714, y: 0 },
        { type: 'king', x: 1060, y: 60 },
        { type: 'basic', x: 1060, y: 190 },
        { type: 'basic', x: 1060, y: 308 }
      ]
    },
    {
      id: 'h4', chapter: 'harbor', name: 'Ironclad Moorings',
      birds: ['blue', 'white', 'black'],
      stars: [40000, 45000, 50000],
      blocks: [
        { m: 'metal', x: 760, y: 0, w: 200, h: 16 },
        { m: 'metal', x: 668, y: 16, w: 16, h: 56 },
        { m: 'metal', x: 852, y: 16, w: 16, h: 56 },
        { m: 'wood', x: 760, y: 72, w: 210, h: 12 },
        { m: 'wood', x: 684, y: 84, w: 12, h: 50 },
        { m: 'wood', x: 756, y: 84, w: 12, h: 50 },
        { m: 'wood', x: 720, y: 134, w: 90, h: 12 },
        { m: 'wood', x: 822, y: 84, w: 12, h: 130 },
        { m: 'wood', x: 822, y: 214, w: 60, h: 10 },
        { m: 'metal', x: 1120, y: 0, w: 200, h: 16 },
        { m: 'metal', x: 1028, y: 16, w: 16, h: 56 },
        { m: 'metal', x: 1212, y: 16, w: 16, h: 56 },
        { m: 'wood', x: 1120, y: 72, w: 210, h: 12 },
        { m: 'wood', x: 1044, y: 84, w: 12, h: 50 },
        { m: 'wood', x: 1116, y: 84, w: 12, h: 50 },
        { m: 'wood', x: 1080, y: 134, w: 90, h: 12 },
        { m: 'wood', x: 1182, y: 84, w: 12, h: 160 },
        { m: 'wood', x: 1182, y: 244, w: 60, h: 10 }
      ],
      pigs: [
        { type: 'helmet', x: 760, y: 16 },
        { type: 'helmet', x: 720, y: 84 },
        { type: 'helmet', x: 822, y: 224 },
        { type: 'helmet', x: 1120, y: 16 },
        { type: 'helmet', x: 1080, y: 84 },
        { type: 'basic', x: 1182, y: 254 }
      ]
    },
    {
      id: 'h5', chapter: 'harbor', name: 'The Crane Yard',
      birds: ['yellow', 'white', 'black'],
      stars: [41000, 48000, 55000],
      blocks: [
        { m: 'stone', x: 625, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 735, y: 0, w: 20, h: 90 },
        { m: 'stone', x: 680, y: 90, w: 130, h: 20 },
        { m: 'stone', x: 680, y: 110, w: 140, h: 40, shape: 'tri' },
        { m: 'metal', x: 880, y: 0, w: 20, h: 230 },
        { m: 'metal', x: 1140, y: 0, w: 20, h: 230 },
        { m: 'metal', x: 1010, y: 230, w: 300, h: 20 },
        { m: 'wood', x: 980, y: 250, w: 12, h: 50 },
        { m: 'wood', x: 1040, y: 250, w: 12, h: 50 },
        { m: 'wood', x: 1010, y: 300, w: 84, h: 12 },
        { m: 'metal', x: 900, y: 0, w: 12, h: 70 },
        { m: 'metal', x: 1000, y: 0, w: 12, h: 70 },
        { m: 'metal', x: 950, y: 70, w: 112, h: 12 },
        { m: 'metal', x: 1020, y: 0, w: 12, h: 70 },
        { m: 'metal', x: 1120, y: 0, w: 12, h: 70 },
        { m: 'metal', x: 1070, y: 70, w: 112, h: 12 },
        { m: 'tnt', x: 925, y: 0, w: 36, h: 36 },
        { m: 'tnt', x: 1095, y: 0, w: 36, h: 36 },
        { m: 'wood', x: 1215, y: 0, w: 40, h: 40 },
        { m: 'tnt', x: 1215, y: 40, w: 40, h: 40 },
        { m: 'wood', x: 1215, y: 80, w: 40, h: 40 }
      ],
      pigs: [
        { type: 'king', x: 680, y: 0, r: 32 },
        { type: 'basic', x: 1010, y: 250 },
        { type: 'basic', x: 970, y: 0 },
        { type: 'basic', x: 1050, y: 0 },
        { type: 'helmet', x: 950, y: 82 },
        { type: 'helmet', x: 1215, y: 120 }
      ]
    },
    {
      id: 'v1', chapter: 'volcano', name: 'Obsidian Gate',
      birds: ['blue', 'yellow', 'black', 'red'],
      stars: [43000, 46000, 49000],
      blocks: [
        { m: 'stone', x: 700, y: 0, w: 180, h: 20 },
        { m: 'wood', x: 640, y: 20, w: 36, h: 90 },
        { m: 'wood', x: 760, y: 20, w: 36, h: 90 },
        { m: 'wood', x: 700, y: 110, w: 156, h: 20 },
        { m: 'wood', x: 652, y: 130, w: 40, h: 70 },
        { m: 'wood', x: 748, y: 130, w: 40, h: 70 },
        { m: 'wood', x: 700, y: 200, w: 136, h: 20 },
        { m: 'wood', x: 700, y: 220, w: 160, h: 40, shape: 'tri' },
        { m: 'terrain', x: 960, y: 0, w: 90, h: 230 },
        { m: 'glass', x: 928, y: 230, w: 12, h: 60 },
        { m: 'glass', x: 992, y: 230, w: 12, h: 60 },
        { m: 'glass', x: 960, y: 290, w: 76, h: 12 },
        { m: 'glass', x: 960, y: 302, w: 90, h: 30, shape: 'tri' },
        { m: 'terrain', x: 1135, y: 0, w: 200, h: 90 },
        { m: 'stone', x: 1045, y: 90, w: 20, h: 80 },
        { m: 'stone', x: 1225, y: 90, w: 20, h: 80 },
        { m: 'metal', x: 1135, y: 170, w: 200, h: 20 },
        { m: 'stone', x: 1135, y: 190, w: 200, h: 45, shape: 'tri' }
      ],
      pigs: [
        { type: 'king', x: 700, y: 20 },
        { type: 'helmet', x: 700, y: 130 },
        { type: 'basic', x: 960, y: 230 },
        { type: 'king', x: 1100, y: 90 },
        { type: 'helmet', x: 1180, y: 90 }
      ]
    },
    {
      id: 'v2', chapter: 'volcano', name: 'Ash Terraces',
      birds: ['blue', 'white', 'black', 'red'],
      stars: [41000, 43000, 45000],
      blocks: [
        { m: 'terrain', x: 690, y: 0, w: 120, h: 70 },
        { m: 'terrain', x: 925, y: 0, w: 150, h: 170 },
        { m: 'terrain', x: 1165, y: 0, w: 150, h: 280 },
        { m: 'terrain', x: 760, y: 70, w: 30, h: 30, shape: 'tri' },
        { m: 'terrain', x: 1015, y: 170, w: 30, h: 30, shape: 'tri' },
        { m: 'stone', x: 655, y: 70, w: 20, h: 60 },
        { m: 'stone', x: 725, y: 70, w: 20, h: 60 },
        { m: 'stone', x: 690, y: 130, w: 90, h: 20 },
        { m: 'stone', x: 690, y: 150, w: 100, h: 30, shape: 'tri' },
        { m: 'stone', x: 875, y: 170, w: 20, h: 80 },
        { m: 'stone', x: 975, y: 170, w: 20, h: 80 },
        { m: 'metal', x: 925, y: 250, w: 120, h: 20 },
        { m: 'stone', x: 925, y: 270, w: 130, h: 40, shape: 'tri' },
        { m: 'glass', x: 1105, y: 280, w: 14, h: 70 },
        { m: 'glass', x: 1225, y: 280, w: 14, h: 70 },
        { m: 'glass', x: 1165, y: 350, w: 134, h: 14 },
        { m: 'glass', x: 1165, y: 364, w: 140, h: 35, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 690, y: 70 },
        { type: 'basic', x: 810, y: 0 },
        { type: 'king', x: 925, y: 170 },
        { type: 'basic', x: 1142, y: 280 },
        { type: 'helmet', x: 1060, y: 0 },
        { type: 'basic', x: 1188, y: 280 }
      ]
    },
    {
      id: 'v3', chapter: 'volcano', name: 'Magma Bunkers',
      birds: ['white', 'black', 'big'],
      stars: [38000, 44000, 50000],
      blocks: [
        { m: 'terrain', x: 700, y: 0, w: 60, h: 90 },
        { m: 'terrain', x: 880, y: 0, w: 140, h: 90 },
        { m: 'terrain', x: 1145, y: 0, w: 190, h: 90 },
        { m: 'metal', x: 770, y: 90, w: 110, h: 16 },
        { m: 'metal', x: 1000, y: 90, w: 130, h: 16 },
        { m: 'stone', x: 830, y: 90, w: 20, h: 70 },
        { m: 'stone', x: 930, y: 90, w: 20, h: 70 },
        { m: 'stone', x: 880, y: 160, w: 120, h: 20 },
        { m: 'stone', x: 880, y: 180, w: 130, h: 35, shape: 'tri' },
        { m: 'stone', x: 1105, y: 90, w: 20, h: 70 },
        { m: 'stone', x: 1195, y: 90, w: 20, h: 70 },
        { m: 'metal', x: 1150, y: 160, w: 110, h: 20 },
        { m: 'wood', x: 1115, y: 180, w: 20, h: 50 },
        { m: 'wood', x: 1185, y: 180, w: 20, h: 50 },
        { m: 'wood', x: 1150, y: 230, w: 90, h: 20 },
        { m: 'wood', x: 1150, y: 250, w: 100, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 770, y: 0 },
        { type: 'king', x: 1000, y: 0 },
        { type: 'helmet', x: 880, y: 90 },
        { type: 'helmet', x: 1150, y: 90 },
        { type: 'basic', x: 1150, y: 180 }
      ]
    },
    {
      id: 'v4', chapter: 'volcano', name: 'Boom Foundry',
      birds: ['blue', 'white', 'black', 'big'],
      stars: [38000, 44000, 51000],
      blocks: [
        { m: 'terrain', x: 670, y: 0, w: 140, h: 40 },
        { m: 'stone', x: 625, y: 40, w: 20, h: 70 },
        { m: 'stone', x: 715, y: 40, w: 20, h: 70 },
        { m: 'stone', x: 670, y: 110, w: 110, h: 20 },
        { m: 'stone', x: 670, y: 130, w: 120, h: 34, shape: 'tri' },
        { m: 'metal', x: 800, y: 0, w: 20, h: 110 },
        { m: 'metal', x: 1000, y: 0, w: 20, h: 110 },
        { m: 'metal', x: 900, y: 110, w: 220, h: 16 },
        { m: 'tnt', x: 880, y: 0, w: 34, h: 34 },
        { m: 'tnt', x: 920, y: 0, w: 34, h: 34 },
        { m: 'tnt', x: 900, y: 34, w: 34, h: 34 },
        { m: 'stone', x: 860, y: 126, w: 20, h: 60 },
        { m: 'stone', x: 940, y: 126, w: 20, h: 60 },
        { m: 'metal', x: 900, y: 186, w: 110, h: 14 },
        { m: 'stone', x: 900, y: 200, w: 120, h: 34, shape: 'tri' },
        { m: 'terrain', x: 1150, y: 0, w: 170, h: 200 },
        { m: 'stone', x: 1090, y: 200, w: 20, h: 80 },
        { m: 'stone', x: 1210, y: 200, w: 20, h: 80 },
        { m: 'metal', x: 1150, y: 280, w: 140, h: 16 },
        { m: 'stone', x: 1150, y: 296, w: 150, h: 40, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 670, y: 40 },
        { type: 'helmet', x: 835, y: 0 },
        { type: 'helmet', x: 965, y: 0 },
        { type: 'basic', x: 900, y: 126 },
        { type: 'king', x: 1150, y: 200 }
      ]
    },
    {
      id: 'v5', chapter: 'volcano', name: 'Caldera Throne',
      birds: ['white', 'black', 'big', 'black'],
      stars: [50000, 59000, 68000],
      blocks: [
        { m: 'terrain', x: 690, y: 0, w: 120, h: 120 },
        { m: 'terrain', x: 1110, y: 0, w: 120, h: 120 },
        { m: 'stone', x: 650, y: 120, w: 20, h: 60 },
        { m: 'stone', x: 730, y: 120, w: 20, h: 60 },
        { m: 'stone', x: 690, y: 180, w: 100, h: 20 },
        { m: 'stone', x: 660, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 720, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 690, y: 250, w: 80, h: 20 },
        { m: 'stone', x: 690, y: 270, w: 90, h: 30, shape: 'tri' },
        { m: 'stone', x: 1070, y: 120, w: 20, h: 60 },
        { m: 'stone', x: 1150, y: 120, w: 20, h: 60 },
        { m: 'stone', x: 1110, y: 180, w: 100, h: 20 },
        { m: 'stone', x: 1080, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 1140, y: 200, w: 20, h: 50 },
        { m: 'stone', x: 1110, y: 250, w: 80, h: 20 },
        { m: 'stone', x: 1110, y: 270, w: 90, h: 30, shape: 'tri' },
        { m: 'metal', x: 840, y: 0, w: 20, h: 90 },
        { m: 'metal', x: 960, y: 0, w: 20, h: 90 },
        { m: 'metal', x: 900, y: 90, w: 140, h: 16 },
        { m: 'stone', x: 850, y: 106, w: 20, h: 76 },
        { m: 'stone', x: 950, y: 106, w: 20, h: 76 },
        { m: 'stone', x: 900, y: 182, w: 120, h: 20 },
        { m: 'stone', x: 900, y: 202, w: 130, h: 36, shape: 'tri' },
        { m: 'stone', x: 785, y: 0, w: 30, h: 30 },
        { m: 'stone', x: 1015, y: 0, w: 30, h: 30 }
      ],
      pigs: [
        { type: 'helmet', x: 690, y: 120 },
        { type: 'helmet', x: 690, y: 200 },
        { type: 'king', x: 900, y: 0 },
        { type: 'king', x: 900, y: 106 },
        { type: 'helmet', x: 1110, y: 120 },
        { type: 'basic', x: 1110, y: 200 }
      ]
    },
    {
      id: 'c1', chapter: 'citadel', name: 'Gilded Gate',
      birds: ['blue', 'black', 'big', 'white'],
      stars: [62000, 71000, 81000],
      hint: 'Golden girders shrug off most birds. Find the boom crates hidden in the gate and the court!',
      blocks: [
        { m: 'stone', x: 640, y: 0, w: 140, h: 20 },
        { m: 'stone', x: 590, y: 20, w: 20, h: 80 },
        { m: 'stone', x: 690, y: 20, w: 20, h: 80 },
        { m: 'metal', x: 640, y: 100, w: 120, h: 20 },
        { m: 'stone', x: 598, y: 120, w: 16, h: 60 },
        { m: 'stone', x: 682, y: 120, w: 16, h: 60 },
        { m: 'metal', x: 640, y: 180, w: 100, h: 14 },
        { m: 'stone', x: 640, y: 194, w: 110, h: 34, shape: 'tri' },
        { m: 'terrain', x: 765, y: 170, w: 90, h: 18 },
        { m: 'terrain', x: 765, y: 134, w: 63, h: 36, shape: 'tri', a: 180 },
        { m: 'glass', x: 738, y: 188, w: 10, h: 50 },
        { m: 'glass', x: 792, y: 188, w: 10, h: 50 },
        { m: 'glass', x: 765, y: 238, w: 64, h: 10 },
        { m: 'glass', x: 765, y: 248, w: 70, h: 22, shape: 'tri' },
        { m: 'stone', x: 850, y: 0, w: 40, h: 130 },
        { m: 'stone', x: 1000, y: 0, w: 40, h: 130 },
        { m: 'metal', x: 925, y: 130, w: 210, h: 20 },
        { m: 'glass', x: 875, y: 150, w: 14, h: 60 },
        { m: 'glass', x: 975, y: 150, w: 14, h: 60 },
        { m: 'glass', x: 925, y: 210, w: 114, h: 14 },
        { m: 'stone', x: 925, y: 224, w: 130, h: 30, shape: 'tri' },
        { m: 'stone', x: 850, y: 150, w: 40, h: 30 },
        { m: 'stone', x: 1000, y: 150, w: 40, h: 30 },
        { m: 'tnt', x: 888, y: 0, w: 26, h: 26 },
        { m: 'stone', x: 1145, y: 0, w: 230, h: 16 },
        { m: 'stone', x: 1040, y: 16, w: 20, h: 70 },
        { m: 'stone', x: 1250, y: 16, w: 20, h: 70 },
        { m: 'metal', x: 1040, y: 86, w: 40, h: 14 },
        { m: 'metal', x: 1250, y: 86, w: 40, h: 14 },
        { m: 'stone', x: 1130, y: 16, w: 12, h: 44 },
        { m: 'stone', x: 1182, y: 16, w: 12, h: 44 },
        { m: 'metal', x: 1156, y: 60, w: 70, h: 12 },
        { m: 'tnt', x: 1156, y: 16, w: 28, h: 28 }
      ],
      pigs: [
        { type: 'helmet', x: 640, y: 20 },
        { type: 'helmet', x: 640, y: 120 },
        { type: 'basic', x: 765, y: 188 },
        { type: 'king', x: 940, y: 0 },
        { type: 'helmet', x: 905, y: 150 },
        { type: 'basic', x: 950, y: 150 },
        { type: 'king', x: 1088, y: 16 },
        { type: 'helmet', x: 1213, y: 16 }
      ]
    },
    {
      id: 'c2', chapter: 'citadel', name: 'Hanging Gardens',
      birds: ['red', 'blue', 'black', 'white', 'big', 'yellow'],
      stars: [67000, 71000, 75000],
      blocks: [
        { m: 'terrain', x: 660, y: 360, w: 140, h: 22 },
        { m: 'terrain', x: 660, y: 320, w: 98, h: 40, shape: 'tri', a: 180 },
        { m: 'glass', x: 625, y: 382, w: 12, h: 52 },
        { m: 'glass', x: 695, y: 382, w: 12, h: 52 },
        { m: 'glass', x: 660, y: 434, w: 82, h: 12 },
        { m: 'glass', x: 660, y: 446, w: 90, h: 24, shape: 'tri' },
        { m: 'stone', x: 660, y: 0, w: 120, h: 14 },
        { m: 'stone', x: 612, y: 14, w: 18, h: 76 },
        { m: 'stone', x: 708, y: 14, w: 18, h: 76 },
        { m: 'metal', x: 660, y: 90, w: 114, h: 14 },
        { m: 'stone', x: 660, y: 104, w: 110, h: 26, shape: 'tri' },
        { m: 'stone', x: 870, y: 0, w: 150, h: 16 },
        { m: 'stone', x: 812, y: 16, w: 20, h: 80 },
        { m: 'stone', x: 928, y: 16, w: 20, h: 80 },
        { m: 'metal', x: 870, y: 96, w: 136, h: 16 },
        { m: 'glass', x: 820, y: 112, w: 12, h: 56 },
        { m: 'glass', x: 920, y: 112, w: 12, h: 56 },
        { m: 'glass', x: 870, y: 168, w: 112, h: 12 },
        { m: 'glass', x: 870, y: 180, w: 120, h: 30, shape: 'tri' },
        { m: 'terrain', x: 1145, y: 30, w: 204, h: 20 },
        { m: 'terrain', x: 1145, y: 4, w: 142.8, h: 26, shape: 'tri', a: 180 },
        { m: 'stone', x: 1052, y: 50, w: 20, h: 74 },
        { m: 'stone', x: 1238, y: 50, w: 20, h: 74 },
        { m: 'metal', x: 1145, y: 124, w: 206, h: 16 },
        { m: 'stone', x: 1145, y: 140, w: 190, h: 30, shape: 'tri' }
      ],
      pigs: [
        { type: 'basic', x: 660, y: 382 },
        { type: 'king', x: 660, y: 14 },
        { type: 'king', x: 870, y: 16 },
        { type: 'helmet', x: 845, y: 112 },
        { type: 'basic', x: 895, y: 112 },
        { type: 'king', x: 1100, y: 50 },
        { type: 'helmet', x: 1160, y: 50 },
        { type: 'helmet', x: 1205, y: 50 }
      ]
    },
    {
      id: 'c3', chapter: 'citadel', name: 'Marble Colonnade',
      birds: ['red', 'blue', 'black', 'white', 'big'],
      stars: [74000, 80000, 87000],
      blocks: [
        { m: 'stone', x: 590, y: 0, w: 84, h: 14 },
        { m: 'glass', x: 559, y: 14, w: 14, h: 60 },
        { m: 'glass', x: 621, y: 14, w: 14, h: 60 },
        { m: 'metal', x: 590, y: 74, w: 76, h: 12 },
        { m: 'stone', x: 590, y: 86, w: 78, h: 24, shape: 'tri' },
        { m: 'stone', x: 880, y: 0, w: 480, h: 16 },
        { m: 'stone', x: 660, y: 16, w: 24, h: 110 },
        { m: 'stone', x: 760, y: 16, w: 24, h: 110 },
        { m: 'stone', x: 1000, y: 16, w: 24, h: 110 },
        { m: 'stone', x: 1100, y: 16, w: 24, h: 110 },
        { m: 'stone', x: 880, y: 16, w: 24, h: 40 },
        { m: 'tnt', x: 880, y: 56, w: 24, h: 30 },
        { m: 'stone', x: 880, y: 86, w: 24, h: 40 },
        { m: 'metal', x: 765, y: 126, w: 234, h: 16 },
        { m: 'metal', x: 995, y: 126, w: 234, h: 16 },
        { m: 'glass', x: 690, y: 142, w: 18, h: 66 },
        { m: 'stone', x: 820, y: 142, w: 18, h: 66 },
        { m: 'stone', x: 940, y: 142, w: 18, h: 66 },
        { m: 'stone', x: 1070, y: 142, w: 18, h: 66 },
        { m: 'glass', x: 880, y: 208, w: 398, h: 14 },
        { m: 'metal', x: 880, y: 222, w: 420, h: 16 },
        { m: 'stone', x: 880, y: 238, w: 440, h: 56, shape: 'tri' },
        { m: 'stone', x: 1195, y: 0, w: 106, h: 14 },
        { m: 'stone', x: 1153, y: 14, w: 16, h: 76 },
        { m: 'stone', x: 1237, y: 14, w: 16, h: 76 },
        { m: 'metal', x: 1195, y: 90, w: 100, h: 14 },
        { m: 'metal', x: 1195, y: 104, w: 100, h: 22, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 710, y: 16 },
        { type: 'king', x: 830, y: 16 },
        { type: 'king', x: 930, y: 16 },
        { type: 'helmet', x: 1050, y: 16 },
        { type: 'basic', x: 755, y: 142 },
        { type: 'helmet', x: 880, y: 142 },
        { type: 'basic', x: 1005, y: 142 },
        { type: 'helmet', x: 590, y: 14 },
        { type: 'king', x: 1195, y: 14 }
      ]
    },
    {
      id: 'c4', chapter: 'citadel', name: 'Golden Dome',
      birds: ['white', 'blue', 'black', 'big', 'black', 'black'],
      stars: [83000, 87000, 92000],
      blocks: [
        { m: 'stone', x: 600, y: 0, w: 84, h: 14 },
        { m: 'stone', x: 570, y: 14, w: 14, h: 70 },
        { m: 'stone', x: 630, y: 14, w: 14, h: 70 },
        { m: 'metal', x: 600, y: 84, w: 74, h: 12 },
        { m: 'stone', x: 576, y: 96, w: 12, h: 50 },
        { m: 'stone', x: 624, y: 96, w: 12, h: 50 },
        { m: 'metal', x: 600, y: 146, w: 60, h: 12 },
        { m: 'stone', x: 600, y: 158, w: 64, h: 26, shape: 'tri' },
        { m: 'terrain', x: 920, y: 100, w: 300, h: 28 },
        { m: 'terrain', x: 920, y: 40, w: 210, h: 60, shape: 'tri', a: 180 },
        { m: 'stone', x: 800, y: 128, w: 24, h: 100 },
        { m: 'stone', x: 1040, y: 128, w: 24, h: 100 },
        { m: 'metal', x: 920, y: 228, w: 270, h: 18 },
        { m: 'glass', x: 830, y: 246, w: 14, h: 60 },
        { m: 'glass', x: 1010, y: 246, w: 14, h: 60 },
        { m: 'glass', x: 920, y: 306, w: 194, h: 12 },
        { m: 'glass', x: 920, y: 318, w: 210, h: 50, shape: 'tri' },
        { m: 'stone', x: 1190, y: 0, w: 110, h: 14 },
        { m: 'metal', x: 1148, y: 14, w: 16, h: 76 },
        { m: 'metal', x: 1232, y: 14, w: 16, h: 76 },
        { m: 'metal', x: 1190, y: 90, w: 100, h: 14 },
        { m: 'stone', x: 1190, y: 104, w: 100, h: 24, shape: 'tri' }
      ],
      pigs: [
        { type: 'helmet', x: 600, y: 14 },
        { type: 'helmet', x: 600, y: 96 },
        { type: 'king', x: 860, y: 128 },
        { type: 'king', x: 980, y: 128 },
        { type: 'helmet', x: 885, y: 246 },
        { type: 'helmet', x: 955, y: 246 },
        { type: 'helmet', x: 760, y: 0 },
        { type: 'king', x: 1190, y: 14 },
        { type: 'king', x: 1080, y: 0 }
      ]
    },
    {
      id: 'c5', chapter: 'citadel', name: 'Crown of the Clouds',
      birds: ['blue', 'red', 'black', 'white', 'big', 'black'],
      stars: [93000, 101000, 109000],
      hint: 'The emperor\'s last stand: every bird counts, so plan each shot before you fling!',
      blocks: [
        { m: 'stone', x: 610, y: 0, w: 116, h: 14 },
        { m: 'metal', x: 562, y: 14, w: 16, h: 76 },
        { m: 'metal', x: 658, y: 14, w: 16, h: 76 },
        { m: 'metal', x: 610, y: 90, w: 112, h: 16 },
        { m: 'stone', x: 576, y: 106, w: 12, h: 50 },
        { m: 'stone', x: 644, y: 106, w: 12, h: 50 },
        { m: 'metal', x: 610, y: 156, w: 80, h: 12 },
        { m: 'stone', x: 610, y: 168, w: 96, h: 24, shape: 'tri' },
        { m: 'terrain', x: 765, y: 230, w: 130, h: 22 },
        { m: 'terrain', x: 765, y: 186, w: 91, h: 44, shape: 'tri', a: 180 },
        { m: 'stone', x: 712, y: 252, w: 16, h: 40 },
        { m: 'stone', x: 818, y: 252, w: 16, h: 40 },
        { m: 'metal', x: 712, y: 292, w: 26, h: 10 },
        { m: 'metal', x: 818, y: 292, w: 26, h: 10 },
        { m: 'stone', x: 960, y: 0, w: 200, h: 16 },
        { m: 'glass', x: 878, y: 16, w: 26, h: 84 },
        { m: 'stone', x: 1042, y: 16, w: 26, h: 84 },
        { m: 'metal', x: 960, y: 100, w: 190, h: 18 },
        { m: 'stone', x: 900, y: 118, w: 20, h: 76 },
        { m: 'stone', x: 1020, y: 118, w: 20, h: 76 },
        { m: 'metal', x: 960, y: 194, w: 140, h: 16 },
        { m: 'glass', x: 925, y: 210, w: 12, h: 50 },
        { m: 'glass', x: 995, y: 210, w: 12, h: 50 },
        { m: 'glass', x: 960, y: 260, w: 82, h: 10 },
        { m: 'glass', x: 960, y: 270, w: 100, h: 26, shape: 'tri' },
        { m: 'terrain', x: 1175, y: 30, w: 150, h: 20 },
        { m: 'terrain', x: 1175, y: 4, w: 105, h: 26, shape: 'tri', a: 180 },
        { m: 'stone', x: 1110, y: 50, w: 18, h: 74 },
        { m: 'stone', x: 1240, y: 50, w: 18, h: 74 },
        { m: 'metal', x: 1175, y: 124, w: 148, h: 14 },
        { m: 'metal', x: 1175, y: 138, w: 140, h: 24, shape: 'tri' }
      ],
      pigs: [
        { type: 'king', x: 610, y: 14 },
        { type: 'helmet', x: 610, y: 106 },
        { type: 'king', x: 765, y: 252 },
        { type: 'king', x: 928, y: 16 },
        { type: 'helmet', x: 1000, y: 16 },
        { type: 'king', x: 960, y: 118 },
        { type: 'helmet', x: 960, y: 210 },
        { type: 'king', x: 1150, y: 50 },
        { type: 'helmet', x: 1205, y: 50 },
        { type: 'basic', x: 1077, y: 0 }
      ]
    }
    // LEVELS:END
  ];
  // ========================================================================

  var BIRD_TYPES = ['red', 'blue', 'yellow', 'black', 'white', 'big'];
  var PIG_TYPES = ['basic', 'helmet', 'king'];
  var MATERIALS = ['wood', 'stone', 'ice', 'glass', 'metal', 'tnt', 'terrain'];

  var Levels = {
    all: function () {
      return G.LEVELS;
    },
    count: function () {
      return G.LEVELS.length;
    },
    get: function (index) {
      return G.LEVELS[index] || null;
    },
    indexOf: function (id) {
      for (var i = 0; i < G.LEVELS.length; i++) if (G.LEVELS[i].id === id) return i;
      return -1;
    },
    chapter: function (id) {
      for (var i = 0; i < G.CHAPTERS.length; i++) if (G.CHAPTERS[i].id === id) return G.CHAPTERS[i];
      return G.CHAPTERS[0];
    },
    themeOf: function (level) {
      return level.theme || Levels.chapter(level.chapter).theme || 'meadow';
    },
    /** Time of day for the level's sky: explicit skyTime, else its place in the chapter. */
    skyTimeOf: function (level) {
      if (typeof level.skyTime === 'number') return level.skyTime;
      var same = G.LEVELS.filter(function (l) {
        return l.chapter === level.chapter;
      });
      var i = same.indexOf(level);
      return same.length > 1 && i >= 0 ? i / (same.length - 1) : 0;
    },
    /** Chapters with their levels, in level order (chapters with no levels are skipped). */
    grouped: function () {
      var out = [];
      var byId = {};
      for (var i = 0; i < G.LEVELS.length; i++) {
        var L = G.LEVELS[i];
        var ch = Levels.chapter(L.chapter);
        if (!byId[ch.id]) {
          byId[ch.id] = { chapter: ch, levels: [] };
          out.push(byId[ch.id]);
        }
        byId[ch.id].levels.push({ level: L, index: i });
      }
      return out;
    },
    /** Add a level at runtime (e.g. from a level-pack script). Returns its index. */
    register: function (level) {
      var problems = Levels.validate(level);
      if (problems.length) {
        // invalid data would break the game later, so refuse it now
        if (typeof console !== 'undefined') console.warn('Level "' + (level && level.id) + '" rejected:', problems);
        return -1;
      }
      if (Levels.indexOf(level.id) >= 0) return -1;
      G.LEVELS.push(level);
      return G.LEVELS.length - 1;
    },
    /** Returns a list of human-readable problems (empty = valid). */
    validate: function (L) {
      var p = [];
      if (!L || typeof L !== 'object') return ['not an object'];
      if (!L.id) p.push('missing id');
      if (!L.name) p.push('missing name');
      if (L.chapter && !G.CHAPTERS.some(function (c) {
        return c.id === L.chapter;
      }))
        p.push('unknown chapter "' + L.chapter + '"');
      var KB = G.Config.KILL_BOUNDS;
      if (!Array.isArray(L.birds) || !L.birds.length) p.push('needs at least one bird');
      else
        L.birds.forEach(function (b) {
          if (BIRD_TYPES.indexOf(b) < 0) p.push('unknown bird "' + b + '"');
        });
      if (!Array.isArray(L.stars) || L.stars.length !== 3) p.push('stars must be [one, two, three]');
      if (!Array.isArray(L.pigs) || !L.pigs.length) p.push('needs at least one pig');
      else
        L.pigs.forEach(function (pg, i) {
          if (PIG_TYPES.indexOf(pg.type) < 0) p.push('pig ' + i + ': unknown type "' + pg.type + '"');
          if (typeof pg.x !== 'number' || typeof pg.y !== 'number') p.push('pig ' + i + ': x/y must be numbers');
          else if (pg.x < KB.pigLeft + 30 || pg.x > KB.pigRight - 30 || pg.y < 0 || pg.y > 600) p.push('pig ' + i + ': outside the world');
        });
      (L.blocks || []).forEach(function (b, i) {
        if (MATERIALS.indexOf(b.m) < 0) p.push('block ' + i + ': unknown material "' + b.m + '"');
        if (typeof b.x !== 'number' || typeof b.y !== 'number' || !(b.w > 0)) p.push('block ' + i + ': bad x/y/w');
        if (b.shape !== 'circle' && !(b.h > 0)) p.push('block ' + i + ': bad h');
        if (b.x < KB.left + 100 || b.x > KB.right - 40 || b.y < 0 || b.y > 640) p.push('block ' + i + ': outside the world');
      });
      return p;
    }
  };

  G.Levels = Levels;
})((window.Game = window.Game || {}));
