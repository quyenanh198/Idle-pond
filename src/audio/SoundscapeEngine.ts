import type { AudioVolumes, WeatherMode } from '../engine/types';

/**
 * Pure Web Audio API procedural soundscape engine (no external MP3 files).
 * Synthesizes:
 * - Soothing flowing pond stream (pink noise + modulated bandpass filter)
 * - Gentle rain bed (soft filtered white noise + occasional droplet ping)
 * - Water plop SFX on pointer taps/feeding
 * - Frog splash SFX on leaping
 * - Soft pentatonic zen chime on hatching/breeding/purchases
 */
export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private chimesGain: GainNode | null = null;

  private initialized = false;
  private weather: WeatherMode = 'clear';
  private volumes: AudioVolumes = {
    muted: false,
    master: 0.72,
    water: 0.65,
    rain: 0.55,
    sfx: 0.75,
    chimes: 0.65,
  };

  private init(): void {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.waterGain = ctx.createGain();
      this.rainGain = ctx.createGain();
      this.sfxGain = ctx.createGain();
      this.chimesGain = ctx.createGain();

      this.waterGain.connect(this.masterGain);
      this.rainGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.chimesGain.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // 1. Pink noise buffer for natural flowing stream
      const pinkBuf = this.createNoiseBuffer(ctx, 4, true);
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = pinkBuf;
      waterSrc.loop = true;

      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 460;
      waterFilter.Q.value = 0.7;

      // Slow organic LFO modulating stream resonance
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoAmt = ctx.createGain();
      lfoAmt.gain.value = 140;
      lfo.connect(lfoAmt);
      lfoAmt.connect(waterFilter.frequency);
      lfo.start();

      const waterTrim = ctx.createGain();
      waterTrim.gain.value = 0.24;
      waterSrc.connect(waterFilter);
      waterFilter.connect(waterTrim);
      waterTrim.connect(this.waterGain);
      waterSrc.start();

      // 2. Soft rain bed (filtered white noise)
      const whiteBuf = this.createNoiseBuffer(ctx, 3, false);
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = whiteBuf;
      rainSrc.loop = true;

      const rainHighPass = ctx.createBiquadFilter();
      rainHighPass.type = 'highpass';
      rainHighPass.frequency.value = 950;
      const rainLowPass = ctx.createBiquadFilter();
      rainLowPass.type = 'lowpass';
      rainLowPass.frequency.value = 3400;

      const rainTrim = ctx.createGain();
      rainTrim.gain.value = 0.16;
      rainSrc.connect(rainHighPass);
      rainHighPass.connect(rainLowPass);
      rainLowPass.connect(rainTrim);
      rainTrim.connect(this.rainGain);
      rainSrc.start();

      this.initialized = true;
      this.applyVolumes();
    } catch {
      // Audio unavailable
    }
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    seconds: number,
    pink: boolean,
  ): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (!pink) {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    // Paul Kellet pink noise approximation
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  unlock(): void {
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setVolumes(volumes: AudioVolumes): void {
    this.volumes = volumes;
    this.applyVolumes();
  }

  setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.waterGain || !this.rainGain || !this.sfxGain || !this.chimesGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = this.volumes.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(master, now, 0.15);
    this.waterGain.gain.setTargetAtTime(this.volumes.water, now, 0.2);
    this.rainGain.gain.setTargetAtTime(
      this.weather === 'rain' ? this.volumes.rain : 0,
      now,
      0.5,
    );
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.1);
    this.chimesGain.gain.setTargetAtTime(this.volumes.chimes, now, 0.1);
  }

  playWaterPlop(strength = 0.7): void {
    if (!this.ctx || !this.sfxGain || this.volumes.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 260 + Math.random() * 140;
    osc.frequency.setValueAtTime(baseFreq * 0.75, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.09);

    const vol = Math.min(0.16, 0.08 * strength);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playFrogSplash(): void {
    if (!this.ctx || !this.sfxGain || this.volumes.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Soft bubble plop + brief noise splash burst
    this.playWaterPlop(1.3);

    const buf = this.createNoiseBuffer(this.ctx, 0.28, false);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.27);
  }

  playZenChime(): void {
    if (!this.ctx || !this.chimesGain || this.volumes.muted) return;
    if (this.ctx.state !== 'running') return;

    // Japanese Hirajoshi-inspired pentatonic frequencies
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const notes = [scale[Math.floor(Math.random() * 3)], scale[3 + Math.floor(Math.random() * 3)]];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.chimesGain) return;
      const start = this.ctx.currentTime + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

      osc.connect(gain);
      gain.connect(this.chimesGain);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  destroy(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
