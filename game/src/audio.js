// Sound, synthesised live with WebAudio oscillators — no audio files, no network.
// The context is created on the first user gesture (browsers block audio before that);
// every effect is a short envelope over one or two oscillators, and nothing allocates
// per call beyond the nodes themselves.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    // One second of white noise, reused by every explosion.
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return context;
  }

  /** Resume the context after a user gesture; safe to call any time. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(type, from, to, seconds, volume, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume, lowpass) {
    const ctx = ensure();
    if (ctx === null || muted || noiseBuffer === null) return;
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass, start);
    filter.frequency.exponentialRampToValueAtTime(120, start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    muted() {
      return muted;
    },
    shoot() {
      tone('square', 920, 420, 0.07, 0.05);
    },
    explode() {
      noise(0.28, 0.22, 2400);
      tone('sawtooth', 220, 40, 0.25, 0.12);
    },
    hit() {
      noise(0.18, 0.18, 1600);
      tone('sawtooth', 160, 50, 0.2, 0.14);
    },
    pickup() {
      tone('sine', 660, 660, 0.09, 0.12);
      tone('sine', 880, 880, 0.09, 0.12, 0.08);
      tone('sine', 1320, 1320, 0.16, 0.12, 0.16);
    },
    surge() {
      tone('triangle', 440, 880, 0.18, 0.14);
      tone('triangle', 660, 1320, 0.22, 0.12, 0.1);
    },
    wave() {
      tone('triangle', 330, 660, 0.16, 0.1);
      tone('triangle', 495, 990, 0.2, 0.1, 0.12);
    },
    over() {
      tone('sawtooth', 392, 392, 0.22, 0.1);
      tone('sawtooth', 311, 311, 0.22, 0.1, 0.2);
      tone('sawtooth', 233, 180, 0.5, 0.12, 0.4);
    },
  };
}
