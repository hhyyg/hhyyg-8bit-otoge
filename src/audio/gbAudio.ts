import type { ChiptunePattern, DrumHit, JudgmentType } from '../types/game';

/**
 * Authentic 4-channel Game Boy DMG style Web Audio chiptune synthesizer
 * (Pulse 1 Lead, Pulse 2 Harmony, Triangle/Wave Bass, LFSR-like Noise Percussion).
 */
class GameBoyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pulse25Wave: PeriodicWave | null = null;
  private pulse125Wave: PeriodicWave | null = null;
  private muted = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.38;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.pulse25Wave = this.createPulseWave(this.ctx, 0.25);
      this.pulse125Wave = this.createPulseWave(this.ctx, 0.125);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public get currentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.38, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /** Build Fourier series for Game Boy duty-cycle pulse wave (12.5% or 25%). */
  private createPulseWave(ctx: AudioContext, duty: number): PeriodicWave {
    const harmonics = 32;
    const real = new Float32Array(harmonics);
    const imag = new Float32Array(harmonics);
    for (let n = 1; n < harmonics; n++) {
      real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      imag[n] = 0;
    }
    return ctx.createPeriodicWave(real, imag);
  }

  /** Build crunchy 8-bit Game Boy LFSR-style stepped noise buffer. */
  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Stepped sample-and-hold noise mimics DMG 7-bit/15-bit LFSR crunch
    let lfsr = 0x7fff;
    let hold = 0;
    for (let i = 0; i < length; i++) {
      if (i % 4 === 0) {
        const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (bit << 14);
        hold = (lfsr & 1) ? 1 : -1;
      }
      data[i] = hold;
    }
    return buffer;
  }

  /** Play a single pulse/wave tone scheduled precisely at `when`. */
  private playTone(
    freq: number,
    when: number,
    duration: number,
    volume: number,
    channel: 'pulse25' | 'pulse125' | 'square' | 'triangle',
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (channel === 'pulse25' && this.pulse25Wave) {
      osc.setPeriodicWave(this.pulse25Wave);
    } else if (channel === 'pulse125' && this.pulse125Wave) {
      osc.setPeriodicWave(this.pulse125Wave);
    } else {
      osc.type = channel === 'triangle' ? 'triangle' : 'square';
    }

    osc.frequency.setValueAtTime(freq, when);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), when + duration);
    }

    // Crisp Game Boy envelope (instant attack, stepped decay)
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.22), when + duration);
    gain.gain.linearRampToValueAtTime(0.0001, when + duration + 0.012);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  /** Play Game Boy Channel 4 noise / pitch-drop drums. */
  private playDrum(hit: DrumHit, when: number): void {
    if (!hit) return;
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.noiseBuffer) return;

    if (hit === 'K') {
      // Punchy 8-bit pitch-drop kick
      this.playTone(150, when, 0.095, 0.42, 'triangle', 42);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (hit === 'S') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, when);
      filter.Q.setValueAtTime(0.8, when);
      gain.gain.setValueAtTime(0.24, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);
      // Add subtle snare body tone
      this.playTone(220, when, 0.045, 0.14, 'triangle', 120);
    } else if (hit === 'O') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(4800, when);
      gain.gain.setValueAtTime(0.14, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
    } else {
      // Closed Hi-Hat 'H'
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6200, when);
      gain.gain.setValueAtTime(0.1, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.038);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(when);
    src.stop(when + 0.16);
  }

  /** Schedule one 16th-note step of a stage's 4-channel Game Boy BGM. */
  public scheduleMusicStep(
    music: ChiptunePattern,
    stepIndex: number,
    when: number,
    stepDuration: number
  ): void {
    const melNote = music.melody[stepIndex % music.melody.length];
    if (melNote !== null) {
      this.playTone(this.midiToFreq(melNote), when, stepDuration * 1.45, 0.19, 'pulse25');
    }

    const harNote = music.harmony[stepIndex % music.harmony.length];
    if (harNote !== null) {
      this.playTone(this.midiToFreq(harNote), when, stepDuration * 1.15, 0.1, 'pulse125');
    }

    const bassNote = music.bass[stepIndex % music.bass.length];
    if (bassNote !== null) {
      this.playTone(this.midiToFreq(bassNote), when, stepDuration * 1.5, 0.24, 'triangle');
    }

    const drum = music.drums[stepIndex % music.drums.length];
    if (drum) {
      this.playDrum(drum, when);
    }
  }

  /**
   * Schedule one 16th-note step of the Endless Mode progressive chiptune loop.
   * soundLevel (1..6) progressively unlocks richer 8-bit layers every 4 measures.
   * transposeSemitones lifts the entire song key at milestone BPMs!
   */
  public scheduleEndlessStep(
    loop: {
      length: number;
      motif: (number | null)[];
      lead: (number | null)[];
      harmony: (number | null)[];
      arp: (number | null)[];
      bassBase: (number | null)[];
      bassExtra: (number | null)[];
      chordStab: (number | null)[];
      drumsBase: DrumHit[];
      drumsFull: DrumHit[];
      drumsHyper: DrumHit[];
    },
    stepIndex: number,
    soundLevel: number,
    when: number,
    stepDuration: number,
    transposeSemitones = 0
  ): void {
    const idx = ((stepIndex % loop.length) + loop.length) % loop.length;
    const tr = transposeSemitones;

    // Layer 1: Minimal base bass + sparse motif + minimal drums
    const bassNote = loop.bassBase[idx];
    if (bassNote !== null) {
      this.playTone(this.midiToFreq(bassNote + tr), when, stepDuration * 1.6, 0.23, 'triangle');
    }

    if (soundLevel === 1) {
      const motifNote = loop.motif[idx];
      if (motifNote !== null) {
        this.playTone(this.midiToFreq(motifNote + tr), when, stepDuration * 1.5, 0.16, 'pulse25');
      }
      const d = loop.drumsBase[idx];
      if (d) this.playDrum(d, when);
      return;
    }

    // Layer 2+: Full catchy 8-bit Pulse-1 lead + full snare/kick drums
    const leadNote = loop.lead[idx];
    if (leadNote !== null) {
      this.playTone(this.midiToFreq(leadNote + tr), when, stepDuration * 1.4, 0.17, 'pulse25');
    }

    const drumTrack = soundLevel >= 5 ? loop.drumsHyper : loop.drumsFull;
    const drum = drumTrack[idx];
    if (drum) {
      this.playDrum(drum, when);
    }

    // Layer 3+: Pulse-2 counter-harmony
    if (soundLevel >= 3) {
      const harNote = loop.harmony[idx];
      if (harNote !== null) {
        this.playTone(this.midiToFreq(harNote + tr), when, stepDuration * 1.2, 0.095, 'pulse125');
      }
    }

    // Layer 4+: Rapid 16th-note Game Boy arpeggio sparkle
    if (soundLevel >= 4) {
      const arpNote = loop.arp[idx];
      if (arpNote !== null) {
        this.playTone(this.midiToFreq(arpNote + tr), when, stepDuration * 0.72, 0.075, 'pulse125');
      }
    }

    // Layer 5+: High-octave Pulse lead doubling on accented beats
    if (soundLevel >= 5 && leadNote !== null && idx % 2 === 0) {
      this.playTone(this.midiToFreq(leadNote + tr + 12), when, stepDuration * 0.9, 0.065, 'square');
    }

    // Layer 6+: Syncopated octave bass + high 8-bit chord stabs
    if (soundLevel >= 6) {
      const extraBass = loop.bassExtra[idx];
      if (extraBass !== null) {
        this.playTone(this.midiToFreq(extraBass + tr), when, stepDuration * 0.9, 0.16, 'triangle');
      }
      const stab = loop.chordStab[idx];
      if (stab !== null) {
        this.playTone(this.midiToFreq(stab + tr), when, stepDuration * 0.85, 0.07, 'pulse25');
      }
    }
  }

  /** Bright quick 8-bit arpeggio chime when Endless Mode levels up its sound layer. */
  public playLevelUpChime(when: number): void {
    this.playTone(this.midiToFreq(79), when, 0.045, 0.13, 'pulse25');
    this.playTone(this.midiToFreq(84), when + 0.045, 0.055, 0.14, 'pulse25');
  }

  /** Joyful 8-bit rising reward flourish ("ちゃらちゃらちゃら〜♪") for every +5 BPM milestone. */
  public playCoinChime(when?: number, transposeSemitones = 0): void {
    const ctx = this.ensureContext();
    const t = when ?? ctx.currentTime;
    const tr = transposeSemitones;
    // Bright Eb-major flourish aligned with Endless Mode's Cm/Eb key (transposes with key-ups!)
    const flourish = [
      { m: 75, dt: 0.0, dur: 0.052, vol: 0.22 }, // Eb5
      { m: 79, dt: 0.048, dur: 0.052, vol: 0.22 }, // G5
      { m: 82, dt: 0.096, dur: 0.052, vol: 0.23 }, // Bb5
      { m: 79, dt: 0.144, dur: 0.052, vol: 0.22 }, // G5
      { m: 82, dt: 0.192, dur: 0.052, vol: 0.24 }, // Bb5
      { m: 87, dt: 0.24, dur: 0.06, vol: 0.25 }, // Eb6
      { m: 91, dt: 0.295, dur: 0.28, vol: 0.25 }, // G6 (ringing finale)
    ];
    for (const n of flourish) {
      this.playTone(this.midiToFreq(n.m + tr), t + n.dt, n.dur, n.vol, 'pulse25');
    }
    // Soft sparkling harmony on the final sustained chime
    this.playTone(this.midiToFreq(87 + tr), t + 0.295, 0.25, 0.11, 'pulse125');
  }

  /** Crisp 8-bit Game Boy metronome click (accent on beat 1). */
  public playMetronomeClick(when: number, accent: boolean): void {
    const freq = accent ? 1320 : 880;
    this.playTone(freq, when, 0.045, accent ? 0.24 : 0.15, 'square');
  }

  /** Instant tactile 8-bit tap response SFX with progressive PERFECT streak sparkle. */
  public playTapFeedback(judgment: JudgmentType | 'NEUTRAL', perfectStreak = 0): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (judgment === 'PERFECT!') {
      // Escalate harmonic sparkle cleanly as consecutive PERFECT hits build up
      if (perfectStreak >= 16) {
        // Tier 3 (Zone!): crisp sparkling 4-note crystal flourish + high shimmer
        this.playTone(1046.5, now, 0.036, 0.24, 'pulse25'); // C6
        this.playTone(1318.51, now + 0.024, 0.038, 0.22, 'pulse25'); // E6
        this.playTone(1567.98, now + 0.046, 0.055, 0.23, 'pulse25'); // G6
        this.playTone(2093.0, now + 0.064, 0.095, 0.16, 'pulse125'); // C7 crystal tail
      } else if (perfectStreak >= 8) {
        // Tier 2: bright 3-note crystal chime (C6 -> G6 -> C7)
        this.playTone(1046.5, now, 0.04, 0.25, 'pulse25');
        this.playTone(1567.98, now + 0.032, 0.055, 0.22, 'pulse25');
        this.playTone(2093.0, now + 0.058, 0.085, 0.14, 'pulse125');
      } else if (perfectStreak >= 4) {
        // Tier 1: dual chime + subtle high octave sparkle
        this.playTone(1046.5, now, 0.045, 0.25, 'pulse25');
        this.playTone(1567.98, now + 0.036, 0.075, 0.22, 'pulse25');
        this.playTone(2093.0, now + 0.038, 0.065, 0.09, 'pulse125');
      } else {
        // Tier 0: classic crisp dual-blip Game Boy hit chime
        this.playTone(1046.5, now, 0.045, 0.25, 'pulse25');
        this.playTone(1567.98, now + 0.038, 0.075, 0.22, 'pulse25');
      }
    } else if (judgment === 'GOOD!') {
      this.playTone(880, now, 0.06, 0.2, 'pulse25');
    } else if (judgment === 'MISS') {
      // Low 8-bit buzz
      this.playTone(155, now, 0.11, 0.22, 'square', 98);
    } else {
      // Subtle muted click if tapping during count-in / empty space
      this.playTone(320, now, 0.03, 0.1, 'triangle', 200);
    }
  }

  /** Menu select blip */
  public playUiBlip(confirm = false): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    if (confirm) {
      this.playTone(784, now, 0.045, 0.18, 'pulse25');
      this.playTone(1174.66, now + 0.045, 0.08, 0.18, 'pulse25');
    } else {
      this.playTone(660, now, 0.035, 0.14, 'square');
    }
  }

  /** Classic 8-bit Game Boy Stage Clear fanfare! */
  public playClearFanfare(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.04;
    const notes = [
      { m: 72, t: 0.0, d: 0.1 },
      { m: 76, t: 0.1, d: 0.1 },
      { m: 79, t: 0.2, d: 0.1 },
      { m: 84, t: 0.3, d: 0.22 },
      { m: 79, t: 0.52, d: 0.1 },
      { m: 84, t: 0.62, d: 0.38 },
    ];
    for (const n of notes) {
      this.playTone(this.midiToFreq(n.m), now + n.t, n.d, 0.22, 'pulse25');
      this.playTone(this.midiToFreq(n.m - 12), now + n.t, n.d, 0.12, 'triangle');
    }
  }

  /** Classic 8-bit descending Game Over jingle */
  public playGameOverJingle(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.04;
    const notes = [
      { m: 67, t: 0.0, d: 0.16 },
      { m: 66, t: 0.18, d: 0.16 },
      { m: 65, t: 0.36, d: 0.16 },
      { m: 64, t: 0.54, d: 0.42 },
    ];
    for (const n of notes) {
      this.playTone(this.midiToFreq(n.m), now + n.t, n.d, 0.2, 'pulse25', this.midiToFreq(n.m - 1));
    }
  }
}

export const gbAudio = new GameBoyAudioEngine();
