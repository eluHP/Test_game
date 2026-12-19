let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainLevel = 0.12,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      startTime + durationSec
    );

    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec);
  } catch {
    // Ignore audio context restrictions
  }
}

export function playThrowSfx(enabled = true): void {
  if (!enabled) return;
  playTone(320, 620, 0.12, 'triangle', 0.1);
}

export function playHitSfx(enabled = true): void {
  if (!enabled) return;
  playTone(523.25, 659.25, 0.1, 'triangle', 0.12, 0.08);
  playTone(659.25, 783.99, 0.14, 'sine', 0.12, 0.17);
}

export function playComboSfx(enabled = true): void {
  if (!enabled) return;
  playTone(523.25, 523.25, 0.09, 'triangle', 0.13, 0.05);
  playTone(659.25, 659.25, 0.09, 'triangle', 0.13, 0.13);
  playTone(783.99, 1046.5, 0.22, 'sine', 0.15, 0.21);
}

export function playNearSfx(enabled = true): void {
  if (!enabled) return;
  playTone(420, 310, 0.14, 'sine', 0.1, 0.08);
}

export function playMissSfx(enabled = true): void {
  if (!enabled) return;
  playTone(260, 130, 0.2, 'sawtooth', 0.07, 0.06);
}

export function playWinSfx(enabled = true): void {
  if (!enabled) return;
  playTone(523.25, 523.25, 0.11, 'triangle', 0.14, 0);
  playTone(659.25, 659.25, 0.11, 'triangle', 0.14, 0.12);
  playTone(783.99, 783.99, 0.11, 'triangle', 0.14, 0.24);
  playTone(1046.5, 1046.5, 0.28, 'sine', 0.16, 0.36);
}

export function playPanicSfx(enabled = true): void {
  if (!enabled) return;
  playTone(480, 210, 0.25, 'square', 0.08, 0);
  playTone(420, 160, 0.28, 'square', 0.08, 0.22);
}
