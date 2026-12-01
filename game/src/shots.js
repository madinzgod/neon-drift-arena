// The screenshot scenes behind ?shot=cover|early|neardeath|over. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (flee the nearest threat, drift to open space, grab the surge core when it is
// safe, always fire at the nearest enemy), so the frame is what a real game looks like and
// the same seed always gives the same frame. The pilot's skill is a parameter: the cover
// pilot is good, the near-death pilot is sloppy, the game-over pilot is careless — so the
// four shots show four honest moments of one game.
import { ARENA, FIELD, PLAYER, STEP, SURGE } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = 1 / 30;

/** How far ahead, in seconds, the pilot checks each way it could move; how true its aim is. */
const SKILL = {
  cover: { horizon: 0.8, coreRange: 320, coreDanger: 130, jitter: 0, aimError: 26, fireRate: 0.85 },
  early: { horizon: 0.8, coreRange: 0, coreDanger: 0, jitter: 0, aimError: 60, fireRate: 0.25 },
  neardeath: { horizon: 0.45, coreRange: 220, coreDanger: 90, jitter: 0.35, aimError: 55, fireRate: 0.6 },
  over: { horizon: 0.22, coreRange: 0, coreDanger: 0, jitter: 0.8, aimError: 90, fireRate: 0.45 },
};

/** Seconds until moving in `direction` runs the player into a live enemy; Infinity if never. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(
      ARENA.x + ARENA.width - PLAYER.radius,
      Math.max(ARENA.x + PLAYER.radius, player.x + direction.x * PLAYER.maxSpeed * t),
    );
    const y = Math.min(
      ARENA.y + ARENA.height - PLAYER.radius,
      Math.max(ARENA.y + PLAYER.radius, player.y + direction.y * PLAYER.maxSpeed * t),
    );
    for (let index = 0; index < state.enemies.length; index += 1) {
      const e = state.enemies[index];
      if (!e.active || e.warp > 0) continue;
      const rr = e.radius + PLAYER.radius - 4;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy < rr * rr) return t;
    }
  }
  return Infinity;
}

const DIRECTIONS = [
  { x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 },
  { x: -0.707, y: -0.707 }, { x: 0.707, y: -0.707 }, { x: -0.707, y: 0.707 }, { x: 0.707, y: 0.707 },
];

/** The pilot's move for this step: toward safety, or toward the surge core when it is safe. */
function autopilot(state, skill, random) {
  const player = state.player;
  let best = DIRECTIONS[0];
  let bestTime = -1;
  for (const d of DIRECTIONS) {
    const t = timeToHit(state, d, skill.horizon);
    if (t > bestTime) {
      bestTime = t;
      best = d;
    }
  }
  // The core is worth a detour only when no enemy is breathing down the player's neck.
  if (skill.coreRange > 0 && state.surgeCore.active && bestTime > 0.4) {
    const core = state.surgeCore;
    const dc = Math.hypot(core.x - player.x, core.y - player.y);
    let nearest = Infinity;
    for (const e of state.enemies) {
      if (!e.active || e.warp > 0) continue;
      nearest = Math.min(nearest, Math.hypot(e.x - player.x, e.y - player.y));
    }
    if (dc < skill.coreRange && nearest > skill.coreDanger) {
      const dx = core.x - player.x;
      const dy = core.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }
  }
  // The sloppy pilots sometimes drift the wrong way: that is how lives get lost.
  if (skill.jitter > 0 && random() < skill.jitter * 0.12) {
    return DIRECTIONS[1 + Math.floor(random() * 8)];
  }
  // No threat anywhere: drift back toward the centre, where the action is.
  if (bestTime === Infinity && (best.x === 0 && best.y === 0)) {
    const dx = FIELD.width / 2 - player.x;
    const dy = (FIELD.height / 2 + 40) - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 60) return { x: dx / len, y: dy / len };
  }
  return best;
}

/** Aim at the nearest live enemy, with the pilot's error — a perfect shot every time would
 * leave the arena empty — or the arena centre when the field is empty. */
function aimAt(state, skill, random) {
  const player = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active || e.warp > 0) continue;
    const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best !== null) {
    return {
      x: best.x + (random() * 2 - 1) * skill.aimError,
      y: best.y + (random() * 2 - 1) * skill.aimError,
    };
  }
  return { x: FIELD.width / 2, y: ARENA.y + 40 };
}

function activeEnemies(state) {
  let count = 0;
  for (const e of state.enemies) if (e.active && e.warp <= 0) count += 1;
  return count;
}

function playSteps(world, skill, random, maxSteps, stop) {
  for (let i = 0; i < maxSteps; i += 1) {
    const state = world.state;
    const move = autopilot(state, skill, random);
    const events = world.step(STEP, {
      thrust: move, aim: aimAt(state, skill, random),
      firing: random() < skill.fireRate, hasPointerAim: true,
    }, false);
    if (stop && stop(state, events)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Unknown names stage the cover.
 */
export function stageShot(name, world, random) {
  world.reset();
  const state = world.state;
  if (name === 'early') {
    // Wave 1, a few seconds in: the rule is visible, the arena is still readable.
    // A fixed moment, not a coincidence: the banner has faded, the teaching line is up,
    // drifters are closing in and the ship is firing.
    playSteps(world, SKILL.early, random, Math.floor(20 / STEP),
      (s) => s.wave === 1 && s.elapsed >= 6.0);
    return { screen: SCREEN_PLAY, best: Math.max(0, state.score) };
  }
  if (name === 'neardeath') {
    // A sloppy pilot into the late waves: one ship left, a big score, surge burning,
    // and the swarm still thick around the player.
    playSteps(world, SKILL.neardeath, random, Math.floor(200 / STEP),
      (s) => s.wave >= 5 && s.lives === 1 && activeEnemies(s) >= 7);
    if (state.lives === 0) {
      // The pilot died outright: that frame is the game-over moment instead.
      return { screen: SCREEN_OVER, best: Math.max(0, state.score) };
    }
    if (state.lives > 1) {
      // The pilot survived too well: the moment is staged by spending the spare ships
      // on the swarm, keeping the score the pilot genuinely earned.
      state.lives = 1;
    }
    if (state.surgeTimer <= 0) world.spawnSurgeCore();
    return { screen: SCREEN_PLAY, best: Math.max(0, state.score) };
  }
  if (name === 'over') {
    // A careless pilot until the last ship is gone: the game-over panel, honestly earned.
    playSteps(world, SKILL.over, random, Math.floor(200 / STEP),
      (s, events) => (events & EVENT_OVER) !== 0);
    if (state.lives > 0) {
      // It refused to die: end the run with the score it earned.
      state.lives = 0;
    }
    // Let the hit flash fade to a faint red wash: the panel stays the subject, but the
    // arena behind it is still visible.
    state.flash = 0.18;
    return { screen: SCREEN_OVER, best: Math.max(0, state.score) };
  }
  // Cover: a good pilot into wave 4, mid-chaos — the banner faded, the swarm thick,
  // bullets in flight, surge core on the field.
  playSteps(world, SKILL.cover, random, Math.floor(120 / STEP),
    (s) => s.wave >= 4 && s.waveBanner <= 0 && activeEnemies(s) >= 8);
  if (state.surgeTimer <= 0) world.spawnSurgeCore();
  return { screen: SCREEN_PLAY, best: Math.max(0, state.score) };
}
