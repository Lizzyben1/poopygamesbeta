/*
 * config.js — global namespace and tunable constants.
 *
 * Everything gameplay-related that you might want to tweak lives here:
 * world size, physics timing, materials, birds, pigs and scoring.
 * Units: world units ("px" in a 1280x720 world). Velocities are world units
 * per physics step (1/60 s), which is how Matter.js expresses them.
 */
(function (G) {
  'use strict';

  G.TITLE = 'Ruffled Feathers';
  G.VERSION = '1.0.0';

  var C = (G.Config = {
    // ---- World ---------------------------------------------------------
    WORLD_W: 1280,
    WORLD_H: 720,
    GROUND_Y: 640, // top surface of the ground

    // Bodies past these bounds are removed. Pigs knocked out count as defeated.
    // Pigs use the tighter pigLeft/pigRight: one that rolls off the visible
    // world is out, so a level can never hinge on a pig the player can't see.
    KILL_BOUNDS: { left: -260, right: 1400, top: -2400, bottom: 980, pigLeft: -10, pigRight: 1290 },

    // ---- Timing --------------------------------------------------------
    STEP_MS: 1000 / 60, // fixed physics step (60 updates per second)
    MAX_STEPS_PER_FRAME: 5, // safety cap so a slow frame cannot spiral
    MAX_FRAME_MS: 250, // clamp huge gaps (tab switch, debugger)

    // ---- Physics -------------------------------------------------------
    GRAVITY: 1,
    GRAVITY_SCALE: 0.001,
    POSITION_ITERATIONS: 10,
    VELOCITY_ITERATIONS: 8,
    SETTLE_STEPS: 150, // silent pre-settle when a level loads (damage off)

    // ---- Slingshot -----------------------------------------------------
    SLING: {
      x: 200, // trunk x
      forkY: 476, // y of the fork tips (164 above the ground)
      backTipX: 172,
      frontTipX: 230,
      pouchX: 201, // resting pouch position (bird sits here)
      pouchY: 490,
      maxPull: 120, // max drag distance in world units
      minPull: 20, // shorter pulls cancel the shot
      maxSpeed: 18, // launch speed at full pull
      grabRadius: 85 // pointer must start this close to grab the bird directly
    },

    // ---- Damage --------------------------------------------------------
    DAMAGE: {
      scale: 2.3, // global damage multiplier
      birdBonus: 1.35, // birds hit harder than debris
      staticMassFactor: 1.6, // mass factor when hitting the ground
      minMassFactor: 0.12,
      maxMassFactor: 2.0
    },

    // ---- Scoring -------------------------------------------------------
    SCORING: {
      birdLeft: 10000, // bonus per unused bird
      damagePerHp: 10 // points per hit point of block damage
    }
  });

  /*
   * Materials. hp: hit points. threshold: impacts slower than this do no
   * damage. absorb: fraction of a bird's speed lost when it smashes through.
   */
  C.MATERIALS = {
    wood: {
      label: 'Wood', density: 0.0011, friction: 0.7, frictionStatic: 1.0, restitution: 0.05,
      hp: 30, threshold: 2.2, points: 500, absorb: 0.34
    },
    stone: {
      label: 'Stone', density: 0.0028, friction: 0.8, frictionStatic: 1.1, restitution: 0.02,
      hp: 72, threshold: 3.0, points: 800, absorb: 0.62
    },
    ice: {
      label: 'Ice', density: 0.0009, friction: 0.45, frictionStatic: 0.7, restitution: 0.05,
      hp: 16, threshold: 1.8, points: 400, absorb: 0.2
    },
    glass: {
      label: 'Glass', density: 0.0008, friction: 0.45, frictionStatic: 0.7, restitution: 0.08,
      hp: 10, threshold: 1.6, points: 300, absorb: 0.12
    },
    tnt: {
      label: 'Boom crate', density: 0.0010, friction: 0.7, frictionStatic: 1.0, restitution: 0.05,
      hp: 8, threshold: 2.4, points: 1000, absorb: 0.1,
      blast: { radius: 150, power: 13, damage: 60 }
    },
    // Steel girders: very heavy and tough. Explosions and Bruno are the answer.
    metal: {
      label: 'Steel', density: 0.0042, friction: 0.55, frictionStatic: 0.9, restitution: 0.04,
      hp: 150, threshold: 4.2, points: 1200, absorb: 0.8
    },
    // Indestructible scenery (hills, ledges). Static.
    terrain: {
      label: 'Terrain', density: 1, friction: 0.9, frictionStatic: 1.2, restitution: 0,
      hp: Infinity, threshold: Infinity, points: 0, absorb: 1
    }
  };

  /*
   * Birds. mult: damage multiplier against a material ("pig" = pigs).
   * Abilities are triggered by a second tap/click (or Space/Enter) in flight.
   */
  C.BIRDS = {
    red: {
      name: 'Pip', radius: 20, density: 0.004, ability: 'none',
      tip: 'Pip is steady and reliable. Drag back, aim, release!',
      mult: {}
    },
    blue: {
      name: 'Trio', radius: 15, density: 0.004, ability: 'split',
      tip: 'Tap mid-flight to split into three. Shatters glass and ice!',
      childRadius: 12, spread: 0.2,
      mult: { glass: 2.4, ice: 2.2, wood: 0.7, stone: 0.5 }
    },
    yellow: {
      name: 'Zip', radius: 19, density: 0.004, ability: 'boost',
      tip: 'Tap mid-flight for a burst of speed. Splinters wood!',
      boost: 2.1, boostMin: 24, boostMax: 31,
      mult: { wood: 2.4, glass: 1.2, stone: 0.6 }
    },
    black: {
      name: 'Boomer', radius: 24, density: 0.005, ability: 'explode',
      tip: 'Tap to explode — or wait, it blows up after landing. Crushes stone!',
      fuseSteps: 100,
      blast: { radius: 175, power: 16, damage: 70 },
      mult: { stone: 2.2, metal: 2.0 }
    },
    white: {
      name: 'Ovo', radius: 22, density: 0.004, ability: 'egg',
      tip: 'Tap to drop an explosive egg straight down!',
      egg: { speed: 13 }, // size and weight: BIRD_PARTS.egg
      blast: { radius: 120, power: 12, damage: 60 },
      mult: {}
    },
    big: {
      name: 'Bruno', radius: 32, density: 0.0085, ability: 'none',
      tip: 'Bruno is big and heavy. Smash straight through!',
      splash: { radius: 110, factor: 0.7, minSpeed: 6 },
      mult: { stone: 1.4, metal: 1.5 }
    }
  };
  // Children spawned by abilities (not placed in levels directly).
  C.BIRD_PARTS = {
    mini: { density: 0.004 }, // size: BIRDS.blue.childRadius
    egg: { radius: 13, density: 0.012 }
  };

  C.PIGS = {
    basic: { name: 'Piglet', radius: 20, hp: 10, threshold: 2.0, density: 0.0015, points: 5000 },
    helmet: { name: 'Helmet pig', radius: 22, hp: 26, threshold: 2.4, density: 0.0016, points: 7000 },
    king: { name: 'King pig', radius: 34, hp: 46, threshold: 2.6, density: 0.0016, points: 12000 }
  };

  // Bird lifecycle (in physics steps).
  C.FLIGHT = {
    restSpeed: 0.35, // below this the bird counts as "stopped"
    restSteps: 45, // stopped this long -> bird is done
    afterImpactSteps: 420, // max steps after first impact
    maxSteps: 900, // max flight time
    reloadSteps: 40, // hop animation for the next bird
    impactAirFriction: 0.02
  };

  C.END = {
    winDelayMin: 60, // wait at least this long after the last pig
    winDelayMax: 200,
    bonusInterval: 26,
    loseDelayMin: 60,
    loseDelayMax: 360,
    lastPigDyingSteps: 26 // last pig lingers (in slow motion) before the poof
  };
})((window.Game = window.Game || {}));
