/**
 * Procedural ambient rain using the Web Audio API — no audio files.
 * A warm brown-noise bed, a softly breathing high "hiss" layer, and sparse droplets.
 * Muted by default; fades in/out gently.
 */
class AmbientRain {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private dropTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private stopTimer: number | null = null;
  private playing = false;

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
          data[i] = last * 3.5;
        } else {
          data[i] = white;
        }
      }
    }
    return buf;
  }

  private build(): void {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Brown noise bed
    const brown = ctx.createBufferSource();
    brown.buffer = this.makeNoise(ctx, 'brown', 8);
    brown.loop = true;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 850;
    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.55;
    brown.connect(lowpass).connect(bedGain).connect(master);

    // Rain hiss with slow breathing modulation
    this.noiseBuffer = this.makeNoise(ctx, 'white', 6);
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    hiss.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2400;
    band.Q.value = 0.5;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.06;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.025;
    lfo.connect(lfoDepth).connect(hissGain.gain);
    hiss.connect(band).connect(hissGain).connect(master);

    brown.start();
    hiss.start();
    lfo.start();
    this.ctx = ctx;
    this.master = master;
  }

  private droplet(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2500 + Math.random() * 3500;
    f.Q.value = 6;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    const peak = 0.015 + Math.random() * 0.03;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.05);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    src.connect(f).connect(g).connect(pan).connect(this.master);
    src.start(t, Math.random() * 5, 0.12);
  }

  private scheduleDrops(): void {
    const tick = () => {
      if (!this.playing) return;
      this.droplet();
      this.dropTimer = window.setTimeout(tick, 40 + Math.random() * 220);
    };
    tick();
  }

  async start(): Promise<void> {
    if (this.playing) return;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    await ctx.resume();
    this.playing = true;
    const g = this.master!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0.38, ctx.currentTime + 2.5);
    this.scheduleDrops();
  }

  stop(): void {
    if (!this.ctx || !this.master || !this.playing) return;
    this.playing = false;
    if (this.dropTimer) clearTimeout(this.dropTimer);
    const ctx = this.ctx;
    const g = this.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
    this.stopTimer = window.setTimeout(() => {
      if (!this.playing) void ctx.suspend();
    }, 1400);
  }
}

export const ambientRain = new AmbientRain();
