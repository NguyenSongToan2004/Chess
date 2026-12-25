import { PieceType } from '../types/chess';

export type SoundKind =
  | 'lightning'
  | 'stomp'
  | 'fire'
  | 'laser'
  | 'slash'
  | 'royal'
  | 'kingkill'
  | 'spy'
  | 'tick'
  | 'emote'
  | 'move'
  | 'flip'
  | 'capture'
  | 'check';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  public ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playNoise(ctx: AudioContext, start: number, duration: number, freq: number, gainVal: number) {
    const size = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(start);
  }

  public play(kind: SoundKind) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'lightning') {
      this.playNoise(ctx, now, 0.34, 1800, 0.22);
      this.playNoise(ctx, now + 0.03, 0.42, 240, 0.25);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'stomp') {
      this.playNoise(ctx, now + 0.05, 0.32, 180, 0.32);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now + 0.04);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
      g.gain.setValueAtTime(0.36, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 0.04);
      osc.stop(now + 0.35);
    } else if (kind === 'fire') {
      this.playNoise(ctx, now, 0.28, 520, 0.24);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (kind === 'laser') {
      [660, 990].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.18 + i * 0.03);
        g.gain.setValueAtTime(0.11, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24 + i * 0.03);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.03);
        osc.stop(now + 0.25 + i * 0.03);
      });
    } else if (kind === 'slash') {
      this.playNoise(ctx, now, 0.12, 3400, 0.14);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'royal') {
      [392, 494, 587].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        g.gain.setValueAtTime(0.11, now + idx * 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.28);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.3);
      });
    } else if (kind === 'kingkill') {
      this.playNoise(ctx, now, 0.55, 220, 0.35);
      this.playNoise(ctx, now + 0.04, 0.4, 1900, 0.24);
      [261.6, 329.6, 392.0, 523.2, 659.2].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + 0.12 + idx * 0.075);
        g.gain.setValueAtTime(0.15, now + 0.12 + idx * 0.075);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + idx * 0.075 + 0.65);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + 0.12 + idx * 0.075);
        o.stop(now + 0.12 + idx * 0.075 + 0.68);
      });
    } else if (kind === 'spy') {
      [370, 349, 311].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, now + idx * 0.08);
        g.gain.setValueAtTime(0.11, now + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + idx * 0.08);
        o.stop(now + idx * 0.08 + 0.24);
      });
    } else if (kind === 'tick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (kind === 'emote') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'move') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (kind === 'flip') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.13);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === 'capture') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.11);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (kind === 'check') {
      this.playNoise(ctx, now, 0.22, 1600, 0.16);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.setValueAtTime(420, now + 0.09);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  public playElemental(
    vfxEnabled: boolean,
    pieceType: PieceType,
    isCapture: boolean,
    isPromo: boolean,
    enemyInCheck: boolean,
    justRevealed: boolean
  ) {
    if (!vfxEnabled) {
      if (enemyInCheck) this.play('check');
      else if (justRevealed) this.play('flip');
      else if (isCapture) this.play('capture');
      else this.play('move');
      return;
    }
    if (isPromo) {
      this.play('royal');
      this.play('lightning');
      return;
    }
    if (enemyInCheck) {
      this.play('lightning');
      this.play('check');
      return;
    }
    if (pieceType === 'Q') this.play('lightning');
    else if (pieceType === 'R') this.play('fire');
    else if (pieceType === 'B') this.play('laser');
    else if (pieceType === 'N') this.play('stomp');
    else if (pieceType === 'K') this.play('royal');
    else this.play(isCapture ? 'capture' : 'slash');

    if (justRevealed) setTimeout(() => this.play('flip'), 90);
  }
}

export const soundEngine = new SoundEngine();
