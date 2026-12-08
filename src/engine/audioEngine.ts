import type { SoundscapeId } from '../constants/artworkDetails';

/**
 * Procedural Web Audio ambient music engine — zero external MP3 dependencies.
 * Each soundscape synthesizes a calm, distinct musical atmosphere, and each
 * artwork shifts the root pitch deterministically so every piece feels unique.
 */

// Gentle pentatonic & regional scales in semitones
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16];
const HIRAJOSHI = [0, 2, 3, 7, 8, 12, 14, 15]; // Japan (Koto)
const HIJAZ_SOFT = [0, 1, 5, 7, 8, 12, 13, 17]; // Morocco (Oud fifths)
const RAGA_KALYAN = [0, 2, 4, 6, 7, 9, 11, 12]; // India (Tanpura / Sitar)
const AEGEAN_MODE = [0, 2, 4, 5, 7, 9, 12, 14]; // Greece (Lyre)
// Soothing root frequencies (C3..A3 range)
const ROOTS = [130.81, 146.83, 164.81, 174.61, 196.0, 220.0, 155.56];

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function semi(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(2, semitones / 12);
}

interface ActiveLayer {
  gain: GainNode;
  stopNodes: (() => void)[];
  timers: number[];
}

class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private brownBuf: AudioBuffer | null = null;
  private whiteBuf: AudioBuffer | null = null;
  private layer: ActiveLayer | null = null;
  private stopTimer: number | null = null;

  private playing = false;
  private scene: SoundscapeId = 'gentle-rain';
  private seedKey = 'default';

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.brownBuf = this.makeNoise(ctx, 'brown', 8);
      this.whiteBuf = this.makeNoise(ctx, 'white', 6);
    }
    return this.ctx;
  }

  private makeNoise(ctx: AudioContext, kind: 'white' | 'brown', seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (kind === 'brown') {
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.2;
        } else {
          data[i] = white;
        }
      }
    }
    return buf;
  }

  private tearDownLayer(layer: ActiveLayer | null, fadeSec = 1.2): void {
    if (!layer || !this.ctx) return;
    for (const t of layer.timers) clearTimeout(t);
    layer.timers = [];
    const ctx = this.ctx;
    const now = ctx.currentTime;
    try {
      layer.gain.gain.cancelScheduledValues(now);
      layer.gain.gain.setValueAtTime(layer.gain.gain.value, now);
      layer.gain.gain.linearRampToValueAtTime(0, now + fadeSec);
    } catch {
      /* ignore */
    }
    window.setTimeout(() => {
      for (const fn of layer.stopNodes) {
        try {
          fn();
        } catch {
          /* ignore */
        }
      }
      try {
        layer.gain.disconnect();
      } catch {
        /* ignore */
      }
    }, Math.round((fadeSec + 0.15) * 1000));
  }

  private addDrone(
    ctx: AudioContext,
    dest: AudioNode,
    stopNodes: (() => void)[],
    freq: number,
    vol: number,
    type: OscillatorType = 'sine',
    lfoHz = 0.08,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(420, freq * 3.2);

    const g = ctx.createGain();
    g.gain.value = vol;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = lfoHz;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = vol * 0.3;
    lfo.connect(lfoGain).connect(g.gain);

    osc.connect(filter).connect(g).connect(dest);
    osc.start();
    lfo.start();
    stopNodes.push(() => {
      osc.stop();
      lfo.stop();
    });
  }

  private addNoiseBed(
    ctx: AudioContext,
    dest: AudioNode,
    stopNodes: (() => void)[],
    buf: AudioBuffer,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    vol: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(dest);
    src.start();
    stopNodes.push(() => src.stop());
  }

  /** Plays a single warm tone (singing bowl, bamboo chime, starlight bell, or harp pluck). */
  private triggerNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    opts: {
      attack: number;
      decay: number;
      peak: number;
      overtoneRatio?: number;
      overtoneVol?: number;
      type?: OscillatorType;
      pan?: number;
    },
  ): void {
    const now = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.value = opts.pan ?? (Math.random() * 1.2 - 0.6);
    panner.connect(dest);

    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.value = freq;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(opts.peak, now + opts.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + opts.attack + opts.decay);

    osc.connect(env).connect(panner);
    osc.start(now);
    osc.stop(now + opts.attack + opts.decay + 0.1);

    if (opts.overtoneRatio && opts.overtoneVol) {
      const ov = ctx.createOscillator();
      ov.type = 'sine';
      ov.frequency.value = freq * opts.overtoneRatio;
      const ovEnv = ctx.createGain();
      ovEnv.gain.setValueAtTime(0.0001, now);
      ovEnv.gain.linearRampToValueAtTime(opts.overtoneVol, now + opts.attack * 0.7);
      ovEnv.gain.exponentialRampToValueAtTime(0.0001, now + opts.attack + opts.decay * 0.65);
      ov.connect(ovEnv).connect(panner);
      ov.start(now);
      ov.stop(now + opts.attack + opts.decay + 0.1);
    }
  }

  private buildLayer(scene: SoundscapeId, seedKey: string): ActiveLayer {
    const ctx = this.ensureContext();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 1.6);
    gain.connect(this.master!);

    const stopNodes: (() => void)[] = [];
    const timers: number[] = [];
    const seed = hashSeed(`${scene}:${seedKey}`);
    const root = ROOTS[seed % ROOTS.length]!;
    let step = seed % PENTATONIC.length;

    const scheduleLoop = (minMs: number, maxMs: number, fn: () => void) => {
      const tick = () => {
        if (!this.playing) return;
        fn();
        const id = window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs));
        timers.push(id);
      };
      const first = window.setTimeout(tick, 400 + Math.random() * 900);
      timers.push(first);
    };

    if (scene === 'temple-bowls') {
      // Heritage (Lanka): warm resonant singing bowls + subtle soft rain bed
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'lowpass', 520, 0.7, 0.14);
      this.addDrone(ctx, gain, stopNodes, root, 0.08, 'sine', 0.05);
      this.addDrone(ctx, gain, stopNodes, semi(root, 7), 0.045, 'sine', 0.07);
      scheduleLoop(3400, 6200, () => {
        step = (step + 1 + Math.floor(Math.random() * 2)) % 5;
        const hz = semi(root * 2, PENTATONIC[step]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.14,
          decay: 5.2,
          peak: 0.13,
          overtoneRatio: 2.756, // metallic singing-bowl partial
          overtoneVol: 0.035,
        });
      });
    } else if (scene === 'forest-chimes') {
      // Botanical: airy forest breeze + warm bamboo pentatonic chimes
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'bandpass', 420, 0.6, 0.22);
      this.addNoiseBed(ctx, gain, stopNodes, this.whiteBuf!, 'bandpass', 1800, 0.9, 0.025);
      this.addDrone(ctx, gain, stopNodes, root, 0.045, 'triangle', 0.06);
      scheduleLoop(1800, 4200, () => {
        const idx = Math.floor(Math.random() * PENTATONIC.length);
        const hz = semi(root * 2, PENTATONIC[idx]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.02,
          decay: 2.4,
          peak: 0.11,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneVol: 0.025,
        });
      });
    } else if (scene === 'sacred-drone') {
      // Sacred Geometry: pure evolving harmonic fifths & subtle crystalline pulse
      this.addDrone(ctx, gain, stopNodes, root, 0.09, 'sine', 0.04);
      this.addDrone(ctx, gain, stopNodes, semi(root, 7), 0.06, 'sine', 0.065);
      this.addDrone(ctx, gain, stopNodes, root * 2 + 0.6, 0.035, 'sine', 0.09); // gentle shimmer detune
      scheduleLoop(4200, 7500, () => {
        const intervals = [0, 7, 12, 14, 19];
        const hz = semi(root * 2, intervals[Math.floor(Math.random() * intervals.length)]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.6,
          decay: 4.8,
          peak: 0.08,
          overtoneRatio: 1.5,
          overtoneVol: 0.025,
        });
      });
    } else if (scene === 'celestial-pad') {
      // Celestial: spacious nocturnal chord pad + high starlight bells
      this.addDrone(ctx, gain, stopNodes, root, 0.075, 'sine', 0.05);
      this.addDrone(ctx, gain, stopNodes, semi(root, 4), 0.04, 'sine', 0.07);
      this.addDrone(ctx, gain, stopNodes, semi(root, 11), 0.03, 'sine', 0.09);
      this.addNoiseBed(ctx, gain, stopNodes, this.whiteBuf!, 'bandpass', 2600, 1.2, 0.014);
      scheduleLoop(2200, 5000, () => {
        const idx = Math.floor(Math.random() * PENTATONIC.length);
        const hz = semi(root * 4, PENTATONIC[idx]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.08,
          decay: 3.8,
          peak: 0.055,
          overtoneRatio: 2.01,
          overtoneVol: 0.02,
        });
      });
    } else if (scene === 'flow-harp') {
      // Freehand Studio: gentle creative harp plucks + warm breeze
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'lowpass', 600, 0.7, 0.14);
      this.addDrone(ctx, gain, stopNodes, root, 0.055, 'sine', 0.06);
      scheduleLoop(1400, 3200, () => {
        step = (step + 1) % PENTATONIC.length;
        const hz = semi(root * 2, PENTATONIC[step]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.015,
          decay: 2.6,
          peak: 0.1,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneVol: 0.02,
        });
      });
    } else if (scene === 'koto-chimes') {
      // Japan: Hirajoshi koto plucks + soft bamboo air
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'bandpass', 720, 0.8, 0.14);
      this.addDrone(ctx, gain, stopNodes, root, 0.045, 'sine', 0.05);
      scheduleLoop(1600, 3800, () => {
        step = (step + 1 + Math.floor(Math.random() * 2)) % HIRAJOSHI.length;
        const hz = semi(root * 2, HIRAJOSHI[step]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.008,
          decay: 2.8,
          peak: 0.095,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneVol: 0.025,
        });
      });
    } else if (scene === 'oud-fifths') {
      // Morocco: warm oud fifths & resonant courtyard drone
      this.addDrone(ctx, gain, stopNodes, root, 0.06, 'sine', 0.05);
      this.addDrone(ctx, gain, stopNodes, semi(root, 7), 0.04, 'sine', 0.07);
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'lowpass', 480, 0.7, 0.12);
      scheduleLoop(2000, 4400, () => {
        const idx = Math.floor(Math.random() * HIJAZ_SOFT.length);
        const hz = semi(root * 2, HIJAZ_SOFT[idx]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.014,
          decay: 3.1,
          peak: 0.085,
          type: 'triangle',
          overtoneRatio: 1.5,
          overtoneVol: 0.022,
        });
      });
    } else if (scene === 'tanpura-drone') {
      // India: classic Sa-Pa-Sa tanpura shimmer + gentle sitar overtones
      this.addDrone(ctx, gain, stopNodes, root, 0.075, 'sine', 0.06);
      this.addDrone(ctx, gain, stopNodes, semi(root, 7), 0.05, 'triangle', 0.08);
      this.addDrone(ctx, gain, stopNodes, root * 2, 0.032, 'sine', 0.11);
      scheduleLoop(2400, 5200, () => {
        const idx = Math.floor(Math.random() * RAGA_KALYAN.length);
        const hz = semi(root * 2, RAGA_KALYAN[idx]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.25,
          decay: 4.5,
          peak: 0.065,
          type: 'sine',
          overtoneRatio: 2.01,
          overtoneVol: 0.025,
        });
      });
    } else if (scene === 'marimba-breeze') {
      // Mexico: warm woody marimba pulses over soft courtyard breeze
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'lowpass', 580, 0.6, 0.16);
      this.addDrone(ctx, gain, stopNodes, root, 0.05, 'sine', 0.05);
      scheduleLoop(1500, 3400, () => {
        step = (step + 1) % PENTATONIC.length;
        const hz = semi(root * 2, PENTATONIC[step]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.008,
          decay: 1.9,
          peak: 0.095,
          type: 'sine',
          overtoneRatio: 4.0,
          overtoneVol: 0.015,
        });
      });
    } else if (scene === 'aegean-lyre') {
      // Greece: open Mediterranean lyre plucks + gentle coastal air
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'bandpass', 520, 0.5, 0.2);
      this.addNoiseBed(ctx, gain, stopNodes, this.whiteBuf!, 'bandpass', 1800, 0.8, 0.016);
      this.addDrone(ctx, gain, stopNodes, root, 0.045, 'sine', 0.05);
      scheduleLoop(1700, 3900, () => {
        const idx = Math.floor(Math.random() * AEGEAN_MODE.length);
        const hz = semi(root * 2, AEGEAN_MODE[idx]!);
        this.triggerNote(ctx, gain, hz, {
          attack: 0.012,
          decay: 3.0,
          peak: 0.09,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneVol: 0.02,
        });
      });
    } else {
      // Minimalist / default: soft procedural rain + warm hum
      this.addNoiseBed(ctx, gain, stopNodes, this.brownBuf!, 'lowpass', 820, 0.6, 0.34);
      this.addNoiseBed(ctx, gain, stopNodes, this.whiteBuf!, 'bandpass', 2400, 0.5, 0.035);
      this.addDrone(ctx, gain, stopNodes, root, 0.04, 'sine', 0.05);
      scheduleLoop(180, 520, () => {
        const src = ctx.createBufferSource();
        src.buffer = this.whiteBuf!;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 2600 + Math.random() * 3200;
        f.Q.value = 6;
        const g = ctx.createGain();
        const t = ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.015 + Math.random() * 0.022, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 + Math.random() * 0.05);
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.random() * 1.4 - 0.7;
        src.connect(f).connect(g).connect(pan).connect(gain);
        src.start(t, Math.random() * 5, 0.12);
      });
    }

    return { gain, stopNodes, timers };
  }

  /** Plays an ultra-soft kalimba/marimba tap note tuned to the active soundscape (only when audio is on). */
  playTapNote(regionId: string, erase = false): void {
    if (!this.playing || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const seed = hashSeed(this.seedKey);
    const root = ROOTS[seed % ROOTS.length]!;
    const scale =
      this.scene === 'koto-chimes'
        ? HIRAJOSHI
        : this.scene === 'oud-fifths'
          ? HIJAZ_SOFT
          : this.scene === 'tanpura-drone'
            ? RAGA_KALYAN
            : this.scene === 'aegean-lyre'
              ? AEGEAN_MODE
              : PENTATONIC;
    const idx = hashSeed(regionId) % scale.length;
    const octave = erase ? 1 : 2;
    const hz = semi(root * octave, scale[idx]!);
    this.triggerNote(ctx, this.master, hz, {
      attack: 0.006,
      decay: erase ? 0.35 : 0.75,
      peak: erase ? 0.04 : 0.075,
      type: erase ? 'sine' : 'triangle',
      overtoneRatio: 2.0,
      overtoneVol: 0.012,
    });
  }

  /** Sets the active artwork's soundscape; crossfades smoothly if already playing. */
  setScene(scene: SoundscapeId, seedKey: string): void {
    if (this.scene === scene && this.seedKey === seedKey) return;
    this.scene = scene;
    this.seedKey = seedKey;
    if (this.playing) {
      const old = this.layer;
      this.layer = this.buildLayer(scene, seedKey);
      this.tearDownLayer(old, 1.4);
    }
  }

  async start(): Promise<void> {
    if (this.playing) return;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    const ctx = this.ensureContext();
    await ctx.resume();
    this.playing = true;
    const g = this.master!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0.45, ctx.currentTime + 1.8);
    if (!this.layer) {
      this.layer = this.buildLayer(this.scene, this.seedKey);
    }
  }

  stop(): void {
    if (!this.ctx || !this.master || !this.playing) return;
    this.playing = false;
    const ctx = this.ctx;
    const g = this.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0, ctx.currentTime + 1.0);
    const old = this.layer;
    this.layer = null;
    this.tearDownLayer(old, 1.0);
    this.stopTimer = window.setTimeout(() => {
      if (!this.playing) void ctx.suspend();
    }, 1200);
  }
}

export const ambientRain = new AmbientMusicEngine();
