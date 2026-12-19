import type { TowerType } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private lastShotAt = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playBuild(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'triangle', 320, 640, 0.11, 0.08, now);
    this.tone(ctx, 'sine', 640, 960, 0.09, 0.06, now + 0.06);
  }

  public playUpgrade(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'triangle', 440, 660, 0.09, 0.07, now);
    this.tone(ctx, 'triangle', 660, 880, 0.09, 0.07, now + 0.07);
    this.tone(ctx, 'sine', 880, 1320, 0.14, 0.08, now + 0.14);
  }

  public playSell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sine', 540, 260, 0.12, 0.07, now);
  }

  public playError(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 180, 130, 0.12, 0.06, now);
  }

  public playShot(type: TowerType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastShotAt < 45) return; // avoid ear fatigue during heavy bursts
    this.lastShotAt = nowMs;
    const now = ctx.currentTime;

    switch (type) {
      case 'cdn':
        this.tone(ctx, 'sine', 920, 420, 0.06, 0.032, now);
        break;
      case 'waf':
        this.tone(ctx, 'square', 680, 280, 0.05, 0.024, now);
        break;
      case 'redis':
        this.tone(ctx, 'triangle', 1080, 1460, 0.07, 0.03, now);
        break;
      case 'limiter':
        this.tone(ctx, 'sine', 240, 140, 0.14, 0.045, now);
        break;
      case 'kafka':
        this.tone(ctx, 'sawtooth', 260, 95, 0.15, 0.045, now);
        break;
      case 'shard':
        this.tone(ctx, 'sawtooth', 520, 140, 0.16, 0.05, now);
        this.tone(ctx, 'sine', 160, 80, 0.18, 0.05, now);
        break;
    }
  }

  public playDbHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 220, 110, 0.18, 0.09, now);
    this.tone(ctx, 'square', 150, 90, 0.2, 0.06, now + 0.08);
  }

  public playWaveStart(isBoss: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isBoss) {
      this.tone(ctx, 'sawtooth', 160, 120, 0.28, 0.09, now);
      this.tone(ctx, 'sawtooth', 160, 95, 0.34, 0.09, now + 0.3);
    } else {
      this.tone(ctx, 'triangle', 380, 560, 0.12, 0.06, now);
      this.tone(ctx, 'triangle', 560, 760, 0.16, 0.06, now + 0.1);
    }
  }

  public playWaveClear(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(ctx, 'triangle', freq, freq, 0.14, 0.06, now + i * 0.075);
    });
  }

  public playCircuitBreaker(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sine', 880, 220, 0.28, 0.09, now);
    this.tone(ctx, 'triangle', 440, 110, 0.36, 0.08, now + 0.05);
    this.tone(ctx, 'sine', 1200, 600, 0.2, 0.05, now + 0.12);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const sound = new SoundEngine();
