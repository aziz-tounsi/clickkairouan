interface SoundStats {
  unlockedCount: number;
  scratchTicks: number;
  confirmPlays: number;
  printStarts: number;
  printStops: number;
  tearPlays: number;
}

declare global {
  interface Window {
    __ckSoundStats?: SoundStats;
  }
}

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
let lastScratchAt = 0;

function bumpStat(key: keyof SoundStats): void {
  if (typeof window === 'undefined') return;
  if (!window.__ckSoundStats) {
    window.__ckSoundStats = {
      unlockedCount: 0,
      scratchTicks: 0,
      confirmPlays: 0,
      printStarts: 0,
      printStops: 0,
      tearPlays: 0,
    };
  }
  window.__ckSoundStats[key] += 1;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedCtx && sharedCtx.state !== 'closed') return sharedCtx;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    sharedCtx = new Ctx({ latencyHint: 'interactive' });
  } catch {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuf;
  }
  try {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-tinted white noise gives authentic paper fiber friction rather than harsh hiss
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.055;
      b1 = 0.985 * b1 + white * 0.095;
      b2 = 0.95 * b2 + white * 0.14;
      data[i] = Math.max(-1, Math.min(1, white * 0.65 + (b0 + b1 + b2) * 0.9));
    }
    sharedNoiseBuf = buffer;
    return buffer;
  } catch {
    return null;
  }
}

/**
 * Synchronously unlocks and primes WebAudio inside a user gesture (`pointerdown` / `touchstart`)
 * so iOS Safari allows both immediate drag-scratch effects and subsequent ReceiptScreen print audio.
 */
export function unlockSoundEngine(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  bumpStat('unlockedCount');
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(1, now);
    gain.gain.setValueAtTime(0.0001, now);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.012);
    void getNoiseBuffer(ctx);
    return true;
  } catch {
    return false;
  }
}

/**
 * Synthesizes crisp textured paper-scratching friction as the user slides
 * the Confirm Order control across textured cardstock/receipt paper.
 */
export function playPaperScratchTick(
  intensity = 0.72,
  progressNorm = 0.5,
  minIntervalMs = 34
): boolean {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowMs - lastScratchAt < minIntervalMs) return false;
  lastScratchAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const noiseBuf = getNoiseBuffer(ctx);
  if (!noiseBuf) return false;

  bumpStat('scratchTicks');
  try {
    const now = ctx.currentTime;
    const dur = 0.036;
    const clampedProgress = Math.max(0, Math.min(1, progressNorm));
    const offset = Math.random() * Math.max(0.1, noiseBuf.duration - dur - 0.05);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    // Main papery fiber body
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100 + clampedProgress * 1950 + Math.random() * 260, now);
    bp.Q.setValueAtTime(1.5, now);

    // Subtle high-frequency grit crispness
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4200, now);

    const gain = ctx.createGain();
    const peak = Math.max(0.03, Math.min(0.28, intensity * 0.22));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);

    src.start(now, offset, dur);
    return true;
  } catch {
    return false;
  }
}

/**
 * Satisfying crisp paper-latch finish when the Confirm Order slide completes.
 */
export function playPaperScratchConfirm(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const noiseBuf = getNoiseBuffer(ctx);
  bumpStat('confirmPlays');
  try {
    const now = ctx.currentTime;
    if (noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(4600, now + 0.085);
      bp.Q.setValueAtTime(1.3, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now, Math.random() * 0.5, 0.095);
    }

    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(155, now + 0.015);
    thump.frequency.exponentialRampToValueAtTime(58, now + 0.095);
    tGain.gain.setValueAtTime(0.0001, now + 0.015);
    tGain.gain.exponentialRampToValueAtTime(0.18, now + 0.025);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    thump.connect(tGain);
    tGain.connect(ctx.destination);
    thump.start(now + 0.015);
    thump.stop(now + 0.12);
  } catch {
    // ignore WebAudio failures
  }
}

/**
 * Synthesizes an authentic thermal POS receipt printer feed (stepper-motor micro chatter +
 * thermal head burr + rolling paper friction) for ~820ms and returns a stop cleanup function.
 */
export function startThermalPrintSound(durationMs = 820): () => void {
  const ctx = getAudioContext();
  if (!ctx) return () => {};
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const noiseBuf = getNoiseBuffer(ctx);
  bumpStat('printStarts');

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, ctx.currentTime);
  master.connect(ctx.destination);

  const activeSources: AudioScheduledSourceNode[] = [];
  let stopped = false;

  try {
    const now = ctx.currentTime;
    const totalSec = Math.max(0.3, durationMs / 1000);

    // 1. Continuous soft paper-roll slide bed
    if (noiseBuf) {
      const rollSrc = ctx.createBufferSource();
      rollSrc.buffer = noiseBuf;
      rollSrc.loop = true;

      const rollBp = ctx.createBiquadFilter();
      rollBp.type = 'bandpass';
      rollBp.frequency.setValueAtTime(2150, now);
      rollBp.Q.setValueAtTime(1.2, now);

      const rollGain = ctx.createGain();
      rollGain.gain.setValueAtTime(0.0001, now);
      rollGain.gain.exponentialRampToValueAtTime(0.085, now + 0.04);
      rollGain.gain.setValueAtTime(0.075, now + Math.max(0.08, totalSec - 0.1));
      rollGain.gain.exponentialRampToValueAtTime(0.0001, now + totalSec);

      rollSrc.connect(rollBp);
      rollBp.connect(rollGain);
      rollGain.connect(master);
      rollSrc.start(now, 0, totalSec);
      activeSources.push(rollSrc);
    }

    // 2. Stepped thermal printhead bursts & stepper-motor ratchet ticks (realistic line-feed rhythm)
    const stepOffsetsSec = [
      0.0, 0.046, 0.092, 0.145, 0.19, 0.24, 0.295, 0.34,
      0.39, 0.445, 0.5, 0.555, 0.61, 0.665, 0.72,
    ];
    for (let i = 0; i < stepOffsetsSec.length; i++) {
      const t = stepOffsetsSec[i];
      if (t >= totalSec - 0.05) break;
      const startAt = now + t;

      // Motor tooth pulse (characteristic warm mechanical printer buzz)
      const motorOsc = ctx.createOscillator();
      const motorBp = ctx.createBiquadFilter();
      const motorGain = ctx.createGain();
      motorOsc.type = 'sawtooth';
      const baseFreq = 285 + (i % 3) * 32 + Math.random() * 14;
      motorOsc.frequency.setValueAtTime(baseFreq, startAt);
      motorOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, startAt + 0.028);

      motorBp.type = 'bandpass';
      motorBp.frequency.setValueAtTime(1150 + (i % 4) * 180, startAt);
      motorBp.Q.setValueAtTime(1.8, startAt);

      motorGain.gain.setValueAtTime(0.0001, startAt);
      motorGain.gain.exponentialRampToValueAtTime(0.065, startAt + 0.005);
      motorGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.036);

      motorOsc.connect(motorBp);
      motorBp.connect(motorGain);
      motorGain.connect(master);
      motorOsc.start(startAt);
      motorOsc.stop(startAt + 0.04);
      activeSources.push(motorOsc);

      // Printhead micro burr
      if (noiseBuf) {
        const headSrc = ctx.createBufferSource();
        headSrc.buffer = noiseBuf;
        const headHp = ctx.createBiquadFilter();
        headHp.type = 'bandpass';
        headHp.frequency.setValueAtTime(3200 + (i % 3) * 450, startAt);
        headHp.Q.setValueAtTime(2.1, startAt);

        const headGain = ctx.createGain();
        headGain.gain.setValueAtTime(0.0001, startAt);
        headGain.gain.exponentialRampToValueAtTime(0.11, startAt + 0.003);
        headGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.028);

        headSrc.connect(headHp);
        headHp.connect(headGain);
        headGain.connect(master);
        headSrc.start(startAt, (i * 0.09) % 1.1, 0.03);
        activeSources.push(headSrc);
      }
    }

    // 3. Final crisp paper-stop latch click at end of feed
    const endAt = now + Math.max(0.1, totalSec - 0.045);
    const latchOsc = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latchOsc.type = 'triangle';
    latchOsc.frequency.setValueAtTime(420, endAt);
    latchOsc.frequency.exponentialRampToValueAtTime(140, endAt + 0.035);
    latchGain.gain.setValueAtTime(0.0001, endAt);
    latchGain.gain.exponentialRampToValueAtTime(0.09, endAt + 0.004);
    latchGain.gain.exponentialRampToValueAtTime(0.0001, endAt + 0.04);
    latchOsc.connect(latchGain);
    latchGain.connect(master);
    latchOsc.start(endAt);
    latchOsc.stop(endAt + 0.045);
    activeSources.push(latchOsc);
  } catch {
    // ignore WebAudio scheduling failure
  }

  return () => {
    if (stopped) return;
    stopped = true;
    bumpStat('printStops');
    try {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value || 1, t);
      master.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      window.setTimeout(() => {
        for (const node of activeSources) {
          try {
            node.stop();
          } catch {
            // already stopped
          }
        }
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }, 45);
    } catch {
      // ignore
    }
  };
}

/**
 * Crisp serrated paper tear sound effect when detaching the thermal receipt from the printer bezel.
 */
export function playPaperTearSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const noiseBuf = getNoiseBuffer(ctx);
  if (!noiseBuf) return;

  bumpStat('tearPlays');
  try {
    const now = ctx.currentTime;
    const dur = 0.165;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1750, now);
    bp.frequency.exponentialRampToValueAtTime(5200, now + dur);
    bp.Q.setValueAtTime(1.35, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.018);
    gain.gain.setValueAtTime(0.18, now + 0.075);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.4, dur);
  } catch {
    // ignore WebAudio failure
  }
}
