// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// Neon Drift Arena: a one-screen wave-survival arena. The player drifts in the centre
// arena, enemies warp in from the edges, and a gold SURGE CORE doubles down on risk.

export const FIELD = { width: 1280, height: 720 };

/** The arena walls: everything plays inside this frame, with a margin for the HUD. */
export const ARENA = { x: 36, y: 84, width: 1208, height: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 18,
  accel: 2600,
  maxSpeed: 430,
  drag: 3.2,
  fireInterval: 0.13,
  bulletSpeed: 920,
  bulletRadius: 6,
  invulnerable: 2.0,
};

export const LIVES = 3;

/** Enemy kinds: big bold shapes, each with its own way of hunting the player. */
export const ENEMY = {
  drifter: { radius: 26, speed: 105, hp: 1, score: 50, color: '#ff3df0' },
  dasher: { radius: 23, speed: 80, dashSpeed: 520, hp: 2, score: 100, color: '#ff8a1e' },
  bulwark: { radius: 40, speed: 52, hp: 5, score: 150, color: '#ff2e4d' },
};

/** Seconds an enemy takes to materialise after warping in (no collision while warping). */
export const WARP_TIME = 0.45;

/** Wave n fields this many enemies, spawned on this interval; both grow with n. */
export const WAVE = {
  baseCount: 6,
  perWave: 4,
  spawnInterval: 0.7,
  intervalScale: 0.9,
  minInterval: 0.28,
  speedScale: 0.07,
  breather: 3.0,
  clearBonus: 250,
};

/** The SURGE CORE: grab it and every point is worth x3 for a while — but while it burns,
 * enemies warp in half again as fast. Risk, priced in the open. */
export const SURGE = {
  radius: 18,
  duration: 8,
  multiplier: 3,
  spawnInterval: 14,
  spawnFaster: 0.55,
};

/** A kill also drops a score orb worth this much (times the multiplier) when collected. */
export const ORB = { radius: 9, value: 25, life: 6 };

/** How many bullets, enemies, particles and popups can exist at once; pools are fixed at boot. */
export const POOL = { bullets: 96, enemies: 48, particles: 320, popups: 24, orbs: 32 };

export const PALETTE = {
  backdrop: '#07040f',
  arena: '#0d0820',
  grid: '#1a1240',
  frame: '#7b5cff',
  frameDim: '#2c1f66',
  player: '#22e6ff',
  playerCore: '#eafcff',
  bullet: '#b6ff3d',
  surge: '#ffd21e',
  orb: '#7dff5e',
  text: '#f2efff',
  muted: '#9b8fd0',
  panel: '#140d2e',
  panelEdge: '#4a34a8',
  danger: '#ff2e4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-drift-arena.best';
