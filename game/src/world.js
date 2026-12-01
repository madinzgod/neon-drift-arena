// The game's rules and state, with no drawing and no browser in it: the drifting player,
// the pools of bullets, enemies, particles and pickups, wave spawning, collisions, score,
// lives and the surge multiplier. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import { ARENA, ENEMY, FIELD, LIVES, ORB, PLAYER, POOL, SURGE, WARP_TIME, WAVE } from './config.js';
import { waveInterval, waveQueue, waveSpeed } from './waves.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_OVER = 4;
export const EVENT_PICKUP = 8;
export const EVENT_SURGE = 16;
export const EVENT_WAVE = 32;
export const EVENT_CLEAR = 64;

const DASHER_SEEK = 0;
const DASHER_TELEGRAPH = 1;
const DASHER_DASH = 2;
const DASHER_RECOVER = 3;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 40,
    vx: 0, vy: 0, angle: -Math.PI / 2, fireTimer: 0, invulnerable: 0,
  };
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const enemies = [];
  for (let i = 0; i < POOL.enemies; i += 1) {
    enemies.push({
      active: false, kind: 'drifter', x: 0, y: 0, vx: 0, vy: 0,
      hp: 1, radius: 20, warp: 0, mode: DASHER_SEEK, modeTimer: 0, dashX: 0, dashY: 0,
    });
  }
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }
  const popups = [];
  for (let i = 0; i < POOL.popups; i += 1) popups.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });
  const orbs = [];
  for (let i = 0; i < POOL.orbs; i += 1) orbs.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const surgeCore = { active: false, x: 0, y: 0, life: 0 };

  const state = {
    player, bullets, enemies, particles, popups, orbs, surgeCore,
    score: 0, lives: LIVES, wave: 0, mult: 1, surgeTimer: 0,
    shake: 0, flash: 0, elapsed: 0, kills: 0,
    waveState: 'breather', waveTimer: 1.2, spawnQueue: [], spawnTimer: 0,
    surgeSpawnTimer: SURGE.spawnInterval, waveBanner: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 40;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.fireTimer = 0;
    player.invulnerable = 0;
    for (const b of bullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    for (const o of orbs) o.active = false;
    surgeCore.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 0;
    state.mult = 1;
    state.surgeTimer = 0;
    state.shake = 0;
    state.flash = 0;
    state.elapsed = 0;
    state.kills = 0;
    state.waveState = 'breather';
    state.waveTimer = 1.2;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.surgeSpawnTimer = SURGE.spawnInterval;
    state.waveBanner = 0;
  }

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = 0.35 + random() * 0.45;
      p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.8);
      p.color = color;
    }
  }

  function popup(x, y, text, color) {
    const p = free(popups);
    if (p === null) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.text = text;
    p.life = 0.9;
    p.color = color;
  }

  function spawnEnemy(kind) {
    const e = free(enemies);
    if (e === null) return;
    const def = ENEMY[kind];
    // Warp in from a random edge, just inside the arena walls.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { e.x = ARENA.x + 40 + random() * (ARENA.width - 80); e.y = ARENA.y + 40; }
    else if (edge === 1) { e.x = ARENA.x + 40 + random() * (ARENA.width - 80); e.y = ARENA.y + ARENA.height - 40; }
    else if (edge === 2) { e.x = ARENA.x + 40; e.y = ARENA.y + 40 + random() * (ARENA.height - 80); }
    else { e.x = ARENA.x + ARENA.width - 40; e.y = ARENA.y + 40 + random() * (ARENA.height - 80); }
    e.active = true;
    e.kind = kind;
    e.hp = def.hp;
    e.radius = def.radius;
    e.vx = 0;
    e.vy = 0;
    e.warp = WARP_TIME;
    e.mode = DASHER_SEEK;
    e.modeTimer = 1.2 + random() * 1.4;
    burst(e.x, e.y, def.color, 6, 120, 3);
  }

  function spawnSurgeCore() {
    if (surgeCore.active) return;
    // Away from the player, so reaching it is a real decision.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 8; tries += 1) {
      x = ARENA.x + 60 + random() * (ARENA.width - 120);
      y = ARENA.y + 60 + random() * (ARENA.height - 120);
      if (dist2(x, y, player.x, player.y) > 260 * 260) break;
    }
    surgeCore.active = true;
    surgeCore.x = x;
    surgeCore.y = y;
    surgeCore.life = 10;
  }

  function dropOrb(x, y) {
    const o = free(orbs);
    if (o === null) return;
    const angle = random() * Math.PI * 2;
    o.active = true;
    o.x = x;
    o.y = y;
    o.vx = Math.cos(angle) * 90;
    o.vy = Math.sin(angle) * 90;
    o.life = ORB.life;
  }

  function killEnemy(e, events) {
    e.active = false;
    state.kills += 1;
    const def = ENEMY[e.kind];
    const gained = def.score * state.mult;
    state.score += gained;
    burst(e.x, e.y, def.color, e.kind === 'bulwark' ? 26 : 14, 260, 4);
    burst(e.x, e.y, '#ffffff', 5, 180, 2);
    popup(e.x, e.y - e.radius, `+${gained}`, state.mult > 1 ? SURGE_COLOR : '#ffffff');
    state.shake = Math.min(1, state.shake + (e.kind === 'bulwark' ? 0.55 : 0.3));
    if (e.kind === 'bulwark') {
      // A bulwark cracks into two drifters.
      for (let i = 0; i < 2; i += 1) {
        const d = free(enemies);
        if (d === null) break;
        d.active = true;
        d.kind = 'drifter';
        d.hp = 1;
        d.radius = ENEMY.drifter.radius;
        d.x = e.x + (i === 0 ? -26 : 26);
        d.y = e.y;
        d.vx = 0;
        d.vy = 0;
        d.warp = WARP_TIME * 0.6;
        d.mode = DASHER_SEEK;
        d.modeTimer = 1;
      }
    } else if (random() < 0.3) {
      dropOrb(e.x, e.y);
    }
    return events | EVENT_KILL;
  }

  const SURGE_COLOR = '#ffd21e';

  function startWave(events) {
    state.wave += 1;
    state.spawnQueue = waveQueue(state.wave, random);
    state.spawnTimer = 0.4;
    state.waveState = 'fighting';
    state.waveBanner = 2.2;
    return events | EVENT_WAVE;
  }

  function moveEnemy(e, dt) {
    const def = ENEMY[e.kind];
    const speed = def.speed * waveSpeed(state.wave);
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const len = Math.hypot(dx, dy) || 1;
    if (e.kind === 'drifter') {
      e.vx = (dx / len) * speed;
      e.vy = (dy / len) * speed;
    } else if (e.kind === 'bulwark') {
      e.vx = (dx / len) * speed;
      e.vy = (dy / len) * speed;
    } else {
      // Dasher: stalk, telegraph, dash, recover — in a loop.
      e.modeTimer -= dt;
      if (e.mode === DASHER_SEEK) {
        e.vx = (dx / len) * speed;
        e.vy = (dy / len) * speed;
        if (e.modeTimer <= 0) {
          e.mode = DASHER_TELEGRAPH;
          e.modeTimer = 0.45;
          e.vx = 0;
          e.vy = 0;
        }
      } else if (e.mode === DASHER_TELEGRAPH) {
        e.vx = 0;
        e.vy = 0;
        if (e.modeTimer <= 0) {
          e.mode = DASHER_DASH;
          e.modeTimer = 0.55;
          e.dashX = dx / len;
          e.dashY = dy / len;
        }
      } else if (e.mode === DASHER_DASH) {
        e.vx = e.dashX * def.dashSpeed;
        e.vy = e.dashY * def.dashSpeed;
        if (e.modeTimer <= 0) {
          e.mode = DASHER_RECOVER;
          e.modeTimer = 0.9;
        }
      } else {
        e.vx *= 0.9;
        e.vy *= 0.9;
        if (e.modeTimer <= 0) {
          e.mode = DASHER_SEEK;
          e.modeTimer = 1.2 + random() * 1.4;
        }
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // Enemies stay inside the arena; they slide along the walls.
    if (e.x < ARENA.x + e.radius) { e.x = ARENA.x + e.radius; e.vx = Math.abs(e.vx) * 0.5; }
    if (e.x > ARENA.x + ARENA.width - e.radius) { e.x = ARENA.x + ARENA.width - e.radius; e.vx = -Math.abs(e.vx) * 0.5; }
    if (e.y < ARENA.y + e.radius) { e.y = ARENA.y + e.radius; e.vy = Math.abs(e.vy) * 0.5; }
    if (e.y > ARENA.y + ARENA.height - e.radius) { e.y = ARENA.y + ARENA.height - e.radius; e.vy = -Math.abs(e.vy) * 0.5; }
  }

  /** The nearest live enemy to the player, or null. Used for keyboard-only aiming. */
  function nearestEnemy() {
    let best = null;
    let bestD = Infinity;
    for (const e of enemies) {
      if (!e.active || e.warp > 0) continue;
      const d = dist2(e.x, e.y, player.x, player.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /**
   * One fixed step. `input` is { thrust: {x, y}, aim: {x, y}, firing, hasPointerAim }.
   * With `harmless` set (the title screen's backdrop) things drift but nothing scores
   * and nothing can hurt the player.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.5);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // The surge multiplier burns down in real time.
    if (state.surgeTimer > 0) {
      state.surgeTimer -= dt;
      state.mult = SURGE.multiplier;
      if (state.surgeTimer <= 0) state.mult = 1;
    }

    // --- Player: thrust, drag, walls, aim, fire.
    player.vx += input.thrust.x * PLAYER.accel * dt;
    player.vy += input.thrust.y * PLAYER.accel * dt;
    const drag = Math.max(0, 1 - PLAYER.drag * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (player.x < ARENA.x + PLAYER.radius) { player.x = ARENA.x + PLAYER.radius; player.vx = Math.abs(player.vx) * 0.4; }
    if (player.x > ARENA.x + ARENA.width - PLAYER.radius) { player.x = ARENA.x + ARENA.width - PLAYER.radius; player.vx = -Math.abs(player.vx) * 0.4; }
    if (player.y < ARENA.y + PLAYER.radius) { player.y = ARENA.y + PLAYER.radius; player.vy = Math.abs(player.vy) * 0.4; }
    if (player.y > ARENA.y + ARENA.height - PLAYER.radius) { player.y = ARENA.y + ARENA.height - PLAYER.radius; player.vy = -Math.abs(player.vy) * 0.4; }

    const aimTarget = input.hasPointerAim ? input.aim : nearestEnemy();
    const ax = aimTarget ? aimTarget.x : input.aim.x;
    const ay = aimTarget ? aimTarget.y : input.aim.y;
    player.angle = Math.atan2(ay - player.y, ax - player.x);

    player.fireTimer -= dt;
    if (input.firing && player.fireTimer <= 0 && !harmless) {
      const b = free(bullets);
      if (b !== null) {
        b.active = true;
        const nose = PLAYER.radius + 6;
        b.x = player.x + Math.cos(player.angle) * nose;
        b.y = player.y + Math.sin(player.angle) * nose;
        b.vx = Math.cos(player.angle) * PLAYER.bulletSpeed + player.vx * 0.35;
        b.vy = Math.sin(player.angle) * PLAYER.bulletSpeed + player.vy * 0.35;
        player.fireTimer = PLAYER.fireInterval;
        // A little muzzle flash and a kick backwards: the gun has weight.
        burst(b.x, b.y, '#b6ff3d', 2, 60, 2);
        player.vx -= Math.cos(player.angle) * 14;
        player.vy -= Math.sin(player.angle) * 14;
      }
    }

    // --- Bullets fly, and die on the walls.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < ARENA.x || b.x > ARENA.x + ARENA.width || b.y < ARENA.y || b.y > ARENA.y + ARENA.height) {
        burst(b.x, b.y, '#b6ff3d', 2, 80, 2);
        b.active = false;
      }
    }

    // --- Waves: breather, then the queue warps in, then the clear bonus.
    if (!harmless) {
      if (state.waveState === 'breather') {
        state.waveTimer -= dt;
        if (state.waveTimer <= 0) events = startWave(events);
      } else {
        let interval = waveInterval(state.wave);
        if (state.surgeTimer > 0) interval *= SURGE.spawnFaster;
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
          // From wave 3 the swarm warps in two at a time: the arena fills faster
          // than one ship can clear it, which is the whole point of a wave.
          const batch = state.wave >= 3 ? 2 : 1;
          for (let n = 0; n < batch && state.spawnQueue.length > 0; n += 1) {
            spawnEnemy(state.spawnQueue.shift());
          }
          state.spawnTimer += interval;
        }
        let alive = state.spawnQueue.length;
        for (const e of enemies) if (e.active) alive += 1;
        if (state.spawnQueue.length === 0 && alive === 0) {
          const bonus = WAVE.clearBonus * state.wave * state.mult;
          state.score += bonus;
          popup(player.x, player.y - 40, `WAVE ${state.wave} CLEAR +${bonus}`, SURGE_COLOR);
          state.waveState = 'breather';
          state.waveTimer = WAVE.breather;
          events |= EVENT_CLEAR;
        }
      }
      // A surge core appears on a timer, whether or not the last one was taken.
      state.surgeSpawnTimer -= dt;
      if (state.surgeSpawnTimer <= 0) {
        spawnSurgeCore();
        state.surgeSpawnTimer = SURGE.spawnInterval;
      }
    }
    if (surgeCore.active) {
      surgeCore.life -= dt;
      if (surgeCore.life <= 0) surgeCore.active = false;
    }

    // --- Enemies move and hunt.
    for (const e of enemies) {
      if (!e.active) continue;
      if (e.warp > 0) {
        e.warp -= dt;
        continue;
      }
      moveEnemy(e, dt);
    }

    // --- Bullets hit enemies.
    for (const b of bullets) {
      if (!b.active) continue;
      for (const e of enemies) {
        if (!e.active || e.warp > 0) continue;
        const rr = e.radius + PLAYER.bulletRadius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.active = false;
          e.hp -= 1;
          burst(b.x, b.y, ENEMY[e.kind].color, 4, 160, 3);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
    }

    // --- Enemies hit the player; the player collects orbs and the surge core.
    if (!harmless && player.invulnerable === 0) {
      for (const e of enemies) {
        if (!e.active || e.warp > 0) continue;
        const rr = e.radius + PLAYER.radius - 4;
        if (dist2(e.x, e.y, player.x, player.y) < rr * rr) {
          e.active = false;
          burst(e.x, e.y, ENEMY[e.kind].color, 16, 240, 4);
          state.lives -= 1;
          state.shake = 1;
          state.flash = 0.6;
          player.invulnerable = PLAYER.invulnerable;
          player.vx = 0;
          player.vy = 0;
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            burst(player.x, player.y, '#22e6ff', 40, 380, 5);
            events |= EVENT_OVER;
          }
          break;
        }
      }
    }
    if (!harmless) {
      for (const o of orbs) {
        if (!o.active) continue;
        o.life -= dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vx *= 0.94;
        o.vy *= 0.94;
        if (o.life <= 0) { o.active = false; continue; }
        const rr = ORB.radius + PLAYER.radius + 6;
        if (dist2(o.x, o.y, player.x, player.y) < rr * rr) {
          o.active = false;
          const gained = ORB.value * state.mult;
          state.score += gained;
          popup(o.x, o.y - 14, `+${gained}`, '#7dff5e');
          events |= EVENT_PICKUP;
        }
      }
      if (surgeCore.active) {
        const rr = SURGE.radius + PLAYER.radius + 4;
        if (dist2(surgeCore.x, surgeCore.y, player.x, player.y) < rr * rr) {
          surgeCore.active = false;
          state.surgeTimer = SURGE.duration;
          state.mult = SURGE.multiplier;
          popup(player.x, player.y - 34, 'SURGE x3!', SURGE_COLOR);
          burst(player.x, player.y, SURGE_COLOR, 22, 300, 4);
          state.shake = Math.min(1, state.shake + 0.25);
          events |= EVENT_SURGE;
        }
      }
    }

    // --- Particles and popups age out.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 34 * dt;
      if (p.life <= 0) p.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step, nearestEnemy, spawnSurgeCore };
}
