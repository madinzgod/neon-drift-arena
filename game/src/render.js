// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Bold flat shapes with a translucent halo behind them read as neon glow without
// the cost of shadowBlur; canvas text carries the HUD and the panels. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates nothing.
import { ARENA, ENEMY, FIELD, FONT, LIVES, ORB, PALETTE, PLAYER, SURGE } from './config.js';
import { waveName } from './waves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 780, top: 150, line: 36, bottom: 76 };
const GRID = 64;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function halo(x, y, radius, color, alpha) {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function diamond(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y - r);
    context.lineTo(x + r, y);
    context.lineTo(x, y + r);
    context.lineTo(x - r, y);
    context.closePath();
    context.fill();
  }

  function hexagon(x, y, r, color, rotation) {
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = rotation + (i * Math.PI) / 3;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  }

  function drawEnemy(e, time) {
    const def = ENEMY[e.kind];
    const scale = e.warp > 0 ? 1 - e.warp / 0.45 : 1;
    const r = Math.max(2, e.radius * scale);
    if (e.warp > 0) {
      // Warping in: a growing ring, then the shape.
      context.strokeStyle = def.color;
      context.globalAlpha = 0.7;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(e.x, e.y, e.radius * (1.6 - scale * 0.6), 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    // The dasher flashes white while it telegraphs its lunge (world.js mode 1).
    const telegraph = e.kind === 'dasher' && e.mode === 1;
    const flash = telegraph && Math.floor(time * 12) % 2 === 0;
    halo(e.x, e.y, r * 1.7, def.color, 0.22);
    if (e.kind === 'drifter') {
      diamond(e.x, e.y, r, flash ? '#ffffff' : def.color);
      diamond(e.x, e.y, r * 0.45, '#1a0b1e');
    } else if (e.kind === 'dasher') {
      hexagon(e.x, e.y, r, flash ? '#ffffff' : def.color, time * 0.6);
      hexagon(e.x, e.y, r * 0.45, '#1a0b1e', -time * 0.6);
    } else {
      context.fillStyle = flash ? '#ffffff' : def.color;
      context.fillRect(e.x - r, e.y - r, r * 2, r * 2);
      context.fillStyle = '#1a0b1e';
      context.fillRect(e.x - r * 0.55, e.y - r * 0.55, r * 1.1, r * 1.1);
      context.fillStyle = def.color;
      context.fillRect(e.x - r * 0.22, e.y - r * 0.22, r * 0.44, r * 0.44);
      // Health pips: a bulwark shows how much fight is left in it.
      for (let i = 0; i < 5; i += 1) {
        context.fillStyle = i < e.hp ? '#ffffff' : '#5a1020';
        context.fillRect(e.x - r + 6 + i * ((r * 2 - 12) / 5), e.y + r + 6, (r * 2 - 12) / 5 - 3, 4);
      }
    }
  }

  function drawPlayer(p, time) {
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (p.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) return;
    const nose = PLAYER.radius + 8;
    const back = PLAYER.radius * 0.85;
    const side = PLAYER.radius * 0.8;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    halo(p.x, p.y, PLAYER.radius * 2.1, PALETTE.player, 0.25);
    // Thrust flame, opposite the aim, flickering with speed.
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 40) {
      const flame = 10 + Math.min(16, speed / 30) + Math.sin(time * 40) * 3;
      context.fillStyle = '#ff8a1e';
      context.beginPath();
      context.moveTo(p.x - cos * back + -sin * side * 0.5, p.y - sin * back + cos * side * 0.5);
      context.lineTo(p.x - cos * (back + flame), p.y - sin * (back + flame));
      context.lineTo(p.x - cos * back + sin * side * 0.5, p.y - sin * back - cos * side * 0.5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(p.x + cos * nose, p.y + sin * nose);
    context.lineTo(p.x - cos * back + -sin * side, p.y - sin * back + cos * side);
    context.lineTo(p.x - cos * back * 0.45, p.y - sin * back * 0.45);
    context.lineTo(p.x - cos * back + sin * side, p.y - sin * back - cos * side);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(p.x, p.y, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawField(state, time) {
    // Arena floor: dark violet, a faint grid, a neon frame.
    context.fillStyle = PALETTE.arena;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = ARENA.x; x <= ARENA.x + ARENA.width; x += GRID) {
      context.moveTo(x, ARENA.y);
      context.lineTo(x, ARENA.y + ARENA.height);
    }
    for (let y = ARENA.y; y <= ARENA.y + ARENA.height; y += GRID) {
      context.moveTo(ARENA.x, y);
      context.lineTo(ARENA.x + ARENA.width, y);
    }
    context.stroke();
    context.strokeStyle = PALETTE.frameDim;
    context.lineWidth = 3;
    context.strokeRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    context.strokeStyle = PALETTE.frame;
    context.lineWidth = 2;
    context.globalAlpha = 0.55 + 0.25 * Math.sin(time * 2);
    context.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.width + 8, ARENA.height + 8);
    context.globalAlpha = 1;

    // The surge core pulses gold, impossible to miss.
    const core = state.surgeCore;
    if (core.active) {
      const pulse = 1 + 0.18 * Math.sin(time * 6);
      halo(core.x, core.y, SURGE.radius * 2.6 * pulse, PALETTE.surge, 0.35);
      context.fillStyle = PALETTE.surge;
      context.beginPath();
      context.arc(core.x, core.y, SURGE.radius * pulse, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3a2a00';
      context.font = `700 19px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('x3', core.x, core.y + 7);
    }

    for (const o of state.orbs) {
      if (!o.active) continue;
      const blink = o.life < 1.5 && Math.floor(time * 8) % 2 === 0;
      if (blink) continue;
      halo(o.x, o.y, ORB.radius * 1.8, PALETTE.orb, 0.3);
      context.fillStyle = PALETTE.orb;
      context.beginPath();
      context.arc(o.x, o.y, ORB.radius, 0, Math.PI * 2);
      context.fill();
    }

    for (const b of state.bullets) {
      if (!b.active) continue;
      // A bullet is a short streak along its flight, not a dot: the firing reads at a glance.
      const tail = 0.022;
      const tx = b.x - b.vx * tail;
      const ty = b.y - b.vy * tail;
      context.strokeStyle = PALETTE.bullet;
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(tx, ty);
      context.lineTo(b.x, b.y);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      context.fill();
    }

    for (const e of state.enemies) if (e.active) drawEnemy(e, time);
    drawPlayer(state.player, time);

    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;

    context.textBaseline = 'alphabetic';
    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, p.life / 0.4);
      text(p.text, p.x, p.y, 22, p.color, 'center', true);
    }
    context.globalAlpha = 1;

    // A red flash over the whole arena on a hit.
    if (state.flash > 0) {
      context.globalAlpha = state.flash * 0.35;
      context.fillStyle = PALETTE.danger;
      context.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
      context.globalAlpha = 1;
    }
  }

  function drawShipIcon(x, y, size, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y - size);
    context.lineTo(x - size * 0.8, y + size * 0.7);
    context.lineTo(x, y + size * 0.3);
    context.lineTo(x + size * 0.8, y + size * 0.7);
    context.closePath();
    context.fill();
  }

  function drawHud(state, time) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 36, 22, 32, PALETTE.text, 'left', true);
    text(waveLabel(Math.max(1, state.wave)), FIELD.width / 2, 22, 32, PALETTE.text, 'center', true);
    // Lives: ship icons in the top-right corner, empty slots dimmed.
    const iconSize = 13;
    const gap = 10;
    const firstX = FIELD.width - 36 - LIVES * (iconSize * 2 + gap) + gap;
    text('SHIPS', firstX - 14, 24, 24, PALETTE.muted, 'right', true);
    for (let life = 0; life < LIVES; life += 1) {
      drawShipIcon(
        firstX + life * (iconSize * 2 + gap) + iconSize,
        34,
        iconSize,
        life < state.lives ? PALETTE.player : '#2a2140',
      );
    }
    // Surge timer bar under the score while the multiplier burns.
    if (state.surgeTimer > 0) {
      const width = 220;
      const frac = state.surgeTimer / SURGE.duration;
      const pulse = 0.75 + 0.25 * Math.sin(time * 8);
      context.globalAlpha = pulse;
      context.fillStyle = PALETTE.surge;
      context.fillRect(36, 62, width * frac, 10);
      context.globalAlpha = 1;
      context.strokeStyle = PALETTE.surge;
      context.lineWidth = 2;
      context.strokeRect(36, 62, width, 10);
      text(`SURGE x${SURGE.multiplier}`, 36 + width + 12, 58, 20, PALETTE.surge, 'left', true);
    }
    // Wave banner: big, centred, fades with the timer.
    if (state.waveBanner > 0) {
      context.globalAlpha = Math.min(1, state.waveBanner / 0.6);
      text(waveName(Math.max(1, state.wave)), FIELD.width / 2, 288, 64, PALETTE.text, 'center', true);
      text(state.wave === 1
        ? 'WASD move · mouse aim · hold click to fire'
        : 'CLEAR THE ARENA', FIELD.width / 2, 364, 24, PALETTE.muted, 'center', true);
      context.globalAlpha = 1;
    }
    // First-wave teaching line, pinned to the arena floor.
    if (state.wave <= 1 && state.elapsed < 9 && state.waveState === 'fighting') {
      context.globalAlpha = 0.85;
      text('Grab the gold SURGE CORE for x3 points — but the swarm comes faster',
        FIELD.width / 2, ARENA.y + ARENA.height - 34, 20, PALETTE.surge, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.surge, 'center', true);
  }

  const TITLE_LINES = [
    'One ship. One arena. Endless waves.',
    'WASD / arrows to drift · mouse to aim · hold click or Space to fire',
    'Gold SURGE CORE = x3 points, but the swarm comes faster',
    '',
  ];
  const PAUSED_LINES = ['The swarm will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: the whole field jolts by a few pixels, scaled by the trauma.
    // Derived from the frame time, not Math.random, so a staged shot paints identically.
    const shake = state.shake * state.shake * 9;
    const sx = Math.sin(time * 91.7) * shake;
    const sy = Math.cos(time * 113.3) * shake;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('NEON DRIFT ARENA', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, time);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `WAVE ${Math.max(1, state.wave)} · ${state.kills} KILLS`;
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
