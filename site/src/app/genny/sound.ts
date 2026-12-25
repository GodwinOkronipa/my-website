/**
 * Pure Web Audio API soundscape for /genny.
 * Zero external audio files; gracefully no-ops if AudioContext is unavailable.
 */

let audioCtx: AudioContext | null = null;
let isMuted = false;

function getCtx(): AudioContext | null {
  if (isMuted || typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundMuted(muted: boolean) {
  isMuted = muted;
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, audioCtx.currentTime, 0.08);
  }
  if (muted) {
    stopMusicBox();
  } else if (musicWanted) {
    startMusicBox();
  }
}

/* =========================================================
   MUSIC BOX — "We Wish You a Merry Christmas" (public domain)
   Soft, looping, synthesized comb-tine timbre.
   ========================================================= */

let masterGain: GainNode | null = null;
let musicTimer: number | null = null;
let musicWanted = false;
let nextNoteTime = 0;
let noteIndex = 0;

const N: Record<string, number> = {
  D4: 293.66, E4: 329.63, "F#4": 369.99, G4: 392.0, A4: 440.0,
  B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, "F#5": 739.99,
  G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5, G3: 196.0,
  C4: 261.63, D3: 146.83, E3: 164.81,
};

// [note (one octave up for music-box sparkle), beats, optional bass]
const MELODY: [string, number, string?][] = [
  ["D5", 1],
  ["G5", 1, "G3"], ["G5", 0.5], ["A5", 0.5], ["G5", 0.5], ["F#5", 0.5],
  ["E5", 1, "C4"], ["E5", 1], ["E5", 1],
  ["A5", 1, "D3"], ["A5", 0.5], ["B5", 0.5], ["A5", 0.5], ["G5", 0.5],
  ["F#5", 1, "D4"], ["D5", 1], ["D5", 1],
  ["B5", 1, "E3"], ["B5", 0.5], ["C6", 0.5], ["B5", 0.5], ["A5", 0.5],
  ["G5", 1, "C4"], ["E5", 1], ["D5", 0.5], ["D5", 0.5],
  ["E5", 1, "D3"], ["A5", 1], ["F#5", 1],
  ["G5", 3, "G3"],
  ["D5", 0], // rest marker handled by beats = 0 → breath
];

const BEAT = 0.44; // seconds per beat

function getMaster(ctx: AudioContext): GainNode {
  if (!masterGain) {
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 1;
    masterGain.connect(ctx.destination);
  }
  return masterGain;
}

function playTine(ctx: AudioContext, freq: number, t: number, vol: number, decay: number) {
  const out = getMaster(ctx);
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5200;

  const fundamental = ctx.createOscillator();
  fundamental.type = "sine";
  fundamental.frequency.value = freq;

  // Inharmonic metallic partial characteristic of music-box tines
  const partial = ctx.createOscillator();
  partial.type = "sine";
  partial.frequency.value = freq * 4.2;
  const pg = ctx.createGain();
  pg.gain.setValueAtTime(vol * 0.35, t);
  pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

  fundamental.connect(g);
  partial.connect(pg);
  pg.connect(lp);
  g.connect(lp);
  lp.connect(out);

  fundamental.start(t);
  partial.start(t);
  fundamental.stop(t + decay + 0.05);
  partial.stop(t + 0.25);
}

function scheduleMusic() {
  const ctx = audioCtx;
  if (!ctx || isMuted) return;
  while (nextNoteTime < ctx.currentTime + 0.6) {
    const [note, beats, bass] = MELODY[noteIndex];
    if (beats > 0) {
      playTine(ctx, N[note], nextNoteTime, 0.05, 1.6);
      if (bass) playTine(ctx, N[bass] * 2, nextNoteTime, 0.022, 2.2);
      nextNoteTime += beats * BEAT;
    } else {
      nextNoteTime += BEAT * 3; // gentle pause before looping
    }
    noteIndex = (noteIndex + 1) % MELODY.length;
  }
}

export function startMusicBox() {
  musicWanted = true;
  const ctx = getCtx();
  if (!ctx || musicTimer !== null) return;
  nextNoteTime = ctx.currentTime + 0.9;
  noteIndex = 0;
  scheduleMusic();
  musicTimer = window.setInterval(scheduleMusic, 150);
}

export function stopMusicBox() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function getSoundMuted(): boolean {
  return isMuted;
}

function playBellNote(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  gainPeak: number
) {
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, startTime);

  // Soft octave-up celesta shimmer
  harmonic.type = "triangle";
  harmonic.frequency.setValueAtTime(freq * 2, startTime);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.18, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  harmonic.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(getMaster(ctx));

  osc.start(startTime);
  harmonic.start(startTime);
  osc.stop(startTime + duration + 0.05);
  harmonic.stop(startTime + duration + 0.05);
}

/** Warm, magical celesta arpeggio when the gift box opens. */
export function playBoxOpenChime() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  // Fmaj9 shimmer: F4, A4, C5, E5, G5, C6
  const notes = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playBellNote(ctx, freq, now + i * 0.065, 1.4 - i * 0.08, 0.055 - i * 0.005);
  });
}

/** Soft, crisp papery whoosh + gentle chime when unfolding stationery. */
export function playPaperUnfold() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Filtered noise for tactile paper slide
  const bufferSize = Math.floor(ctx.sampleRate * 0.28);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.exponentialRampToValueAtTime(2800, now + 0.25);
  filter.Q.value = 1.4;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.045, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(getMaster(ctx));
  noise.start(now);

  // Delicate high bell accent
  playBellNote(ctx, 880, now + 0.08, 0.9, 0.025);
  playBellNote(ctx, 1174.66, now + 0.16, 1.0, 0.022);
}

/** Sparkle chime when the digital dust P.S. is fully revealed. */
export function playDustRevealChime() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [783.99, 987.77, 1174.66, 1567.98];
  notes.forEach((freq, i) => {
    playBellNote(ctx, freq, now + i * 0.055, 0.85, 0.03);
  });
}
