import type { AudioMode } from '../types';

/**
 * Zero-dependency Web Audio API engine providing:
 * - 'off': silent
 * - 'fireplace': cozy crackling hearth fire (warm low rumble + random wood pops/crackles)
 * - 'music': gentle warm ambient electric-piano chord progression loop
 */
export class AmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mode: AudioMode = 'off';

  private fireNodes: AudioNode[] = [];
  private fireCrackleTimer: number | null = null;

  private musicTimer: number | null = null;
  private musicGain: GainNode | null = null;
  private chordIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMode(next: AudioMode): void {
    if (next === this.mode) return;
    this.mode = next;
    this.stopFireplace();
    this.stopMusic();

    if (next === 'off') return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (next === 'fireplace') {
      this.startFireplace(ctx, this.masterGain);
    } else if (next === 'music') {
      this.startMusic(ctx, this.masterGain);
    }
  }

  private startFireplace(ctx: AudioContext, dest: AudioNode): void {
    // 2-second looping brown-ish noise buffer for warm hearth rumble
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.025 * white) / 1.025;
      last = data[i];
      data[i] *= 3.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.001;
    rumbleGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 0.6);

    noise.connect(lp);
    lp.connect(rumbleGain);
    rumbleGain.connect(dest);
    noise.start();

    this.fireNodes = [noise, lp, rumbleGain];

    // Subtle mid-band hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = buffer;
    hiss.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.8;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.06;
    hiss.connect(bp);
    bp.connect(hissGain);
    hissGain.connect(dest);
    hiss.start();
    this.fireNodes.push(hiss, bp, hissGain);

    // Random wood crackles and pops
    const scheduleCrackle = () => {
      if (this.mode !== 'fireplace' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const popLen = Math.floor(this.ctx.sampleRate * (0.008 + Math.random() * 0.022));
      const popBuf = this.ctx.createBuffer(1, popLen, this.ctx.sampleRate);
      const pd = popBuf.getChannelData(0);
      for (let i = 0; i < popLen; i++) {
        pd[i] = (Math.random() * 2 - 1) * Math.exp((-i / popLen) * 6);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = popBuf;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1100 + Math.random() * 1900;

      const g = this.ctx.createGain();
      g.gain.value = 0.08 + Math.random() * 0.16;

      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      const delay = 140 + Math.random() * 680;
      this.fireCrackleTimer = window.setTimeout(scheduleCrackle, delay);
    };
    scheduleCrackle();
  }

  private stopFireplace(): void {
    if (this.fireCrackleTimer !== null) {
      window.clearTimeout(this.fireCrackleTimer);
      this.fireCrackleTimer = null;
    }
    this.fireNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {}
    });
    this.fireNodes = [];
  }

  private startMusic(ctx: AudioContext, dest: AudioNode): void {
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.48;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1650;
    this.musicGain.connect(lp);
    lp.connect(dest);

    // Warm lo-fi maj7 / min7 ambient progression (Fmaj7 - Em7 - Dm7 - Cmaj7)
    const chords: number[][] = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];

    const playChord = () => {
      if (this.mode !== 'music' || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const notes = chords[this.chordIndex % chords.length];
      this.chordIndex++;

      notes.forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = (Math.random() - 0.5) * 6;

        const g = this.ctx!.createGain();
        const peak = i === 0 ? 0.14 : 0.085;
        const start = now + i * 0.12;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(peak, start + 0.55);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 4.4);

        osc.connect(g);
        g.connect(this.musicGain!);
        osc.start(start);
        osc.stop(start + 4.6);
      });

      this.musicTimer = window.setTimeout(playChord, 4200);
    };

    playChord();
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {}
      this.musicGain = null;
    }
  }

  /** Realistic dual-tone double-honk car horn ("beep-beep!") */
  public playCarHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const pulses = [0, 0.17];
    pulses.forEach((offset) => {
      const start = now + offset;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 1.1;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.28, start + 0.015);
      g.gain.setValueAtTime(0.26, start + 0.095);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.125);

      bp.connect(g);
      g.connect(this.masterGain!);

      [440, 554.37].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.connect(bp);
        osc.start(start);
        osc.stop(start + 0.14);
      });
    });
  }

  /** Warm pentatonic chime note for indoor mini-games */
  public playChimeNote(freq: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    g.connect(this.masterGain);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.28;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.6);
    o2.stop(now + 0.6);
  }

  /** Short warm whoosh burst when stoking the fireplace in the mini-game */
  public playFireWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.26);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, now);
    lp.frequency.exponentialRampToValueAtTime(1200, now + 0.09);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.26);
    const g = ctx.createGain();
    g.gain.value = 0.34;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public dispose(): void {
    this.mode = 'off';
    this.stopFireplace();
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
