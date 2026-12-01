// What each wave is made of. A wave is a shuffled queue of enemy kinds; later waves are
// bigger, faster and heavier on dashers and bulwarks, so the escalation reads in a still
// frame as well as in play: wave 1 is a handful of drifters, wave 6 is a mixed swarm.
import { ENEMY, WAVE } from './config.js';

const KINDS = ['drifter', 'dasher', 'bulwark'];

/** The spawn queue for wave `n`: kinds in the order they warp in. */
export function waveQueue(n, random) {
  const count = WAVE.baseCount + WAVE.perWave * (n - 1);
  const queue = [];
  for (let i = 0; i < count; i += 1) {
    // Dashers join from wave 2, bulwarks from wave 3; their share grows with the wave.
    const roll = random();
    const dasherChance = n < 2 ? 0 : Math.min(0.38, 0.12 + 0.04 * n);
    const bulwarkChance = n < 3 ? 0 : Math.min(0.22, 0.05 + 0.02 * n);
    if (roll < bulwarkChance) queue.push('bulwark');
    else if (roll < bulwarkChance + dasherChance) queue.push('dasher');
    else queue.push('drifter');
  }
  // Shuffle so the kinds arrive mixed, not in blocks.
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  return queue;
}

/** Seconds between spawns in wave `n`. */
export function waveInterval(n) {
  return Math.max(WAVE.minInterval, WAVE.spawnInterval * WAVE.intervalScale ** (n - 1));
}

/** How much faster enemies move in wave `n`. */
export function waveSpeed(n) {
  return 1 + WAVE.speedScale * (n - 1);
}

/** The name shown on the wave banner, so each wave has an identity. */
export function waveName(n) {
  return `WAVE ${n}`;
}

export { ENEMY, KINDS };
