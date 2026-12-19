export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private ambientTimer = 0;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const length = this.ctx.sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    } catch {
      this.ctx = null;
    }
  }

  private getReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playGunshot(options: { suppressed: boolean; heavy: boolean; enemy?: boolean }): void {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Noise crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = options.suppressed ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(
      (options.suppressed ? 1400 : options.heavy ? 950 : 2100) * pitchJitter,
      now
    );
    filter.Q.value = options.suppressed ? 1.8 : 0.7;

    const gain = ctx.createGain();
    const vol = (options.enemy ? 0.14 : 0.34) * (options.suppressed ? 0.45 : options.heavy ? 1.25 : 1.0);
    gain.gain.setValueAtTime(Math.min(0.65, vol), now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + (options.suppressed ? 0.09 : options.heavy ? 0.42 : 0.2)
    );

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + (options.heavy ? 0.45 : 0.24));

    // Low punch oscillator
    const osc = ctx.createOscillator();
    osc.type = options.heavy ? 'sawtooth' : 'triangle';
    const baseFreq = (options.heavy ? 115 : options.suppressed ? 160 : 185) * pitchJitter;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + (options.heavy ? 0.22 : 0.09));

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(options.enemy ? 0.08 : options.suppressed ? 0.14 : 0.26, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + (options.heavy ? 0.24 : 0.1));

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (options.heavy ? 0.26 : 0.12));

    // Mountain valley echo tail for unsuppressed shots
    if (!options.suppressed && !options.enemy) {
      const echo = ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const eFilter = ctx.createBiquadFilter();
      eFilter.type = 'bandpass';
      eFilter.frequency.setValueAtTime(520, now + 0.18);
      const eGain = ctx.createGain();
      eGain.gain.setValueAtTime(0.001, now);
      eGain.gain.setValueAtTime(options.heavy ? 0.11 : 0.045, now + 0.18);
      eGain.gain.exponentialRampToValueAtTime(0.001, now + (options.heavy ? 0.85 : 0.52));
      echo.connect(eFilter);
      eFilter.connect(eGain);
      eGain.connect(ctx.destination);
      echo.start(now + 0.17);
      echo.stop(now + 0.9);
    }
  }

  public playHitMarker(kill: boolean, headshot: boolean): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = headshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(headshot ? 1980 : kill ? 1320 : 1080, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 920 : 420, now + (kill ? 0.11 : 0.05));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kill ? 0.18 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (kill ? 0.12 : 0.055));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playExplosion(): void {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.9);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 1.2);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(90, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.45, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(sGain);
    sGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.72);
  }

  public playReload(): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.18, 0.42].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 2 ? 680 : 420 + idx * 120, now + offset);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playFootstep(sprinting: boolean): void {
    const ctx = this.getReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprinting ? 380 + Math.random() * 140 : 280 + Math.random() * 90;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.055 : 0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  }

  public playNvgToggle(on: boolean): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 520 : 1400, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 3100 : 320, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRadioChirp(): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(1520, now + 0.045);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playVictory(): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Rast/Bayati inspired heroic triad cadence
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.16);
      gain.gain.linearRampToValueAtTime(0.12, now + i * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.9);
    });
  }

  public playDefeat(): void {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [220, 196, 164.81];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      osc.frequency.setValueAtTime(freq, now + i * 0.24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now + i * 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.24 + 0.7);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.24);
      osc.stop(now + i * 0.24 + 0.75);
    });
  }

  public playAmbientPulse(dt: number, activeCombat: boolean): void {
    if (this.muted || !activeCombat) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 2.4;
      const ctx = this.getReady();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Subtle low naghara-style tension drum heartbeat
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
