import { create } from 'zustand';

/**
 * Sonido del juego, sintetizado en el navegador con Web Audio (sin archivos ni licencias):
 * hinchada de fondo, silbato, pasos, remate, red, palo, atajada, festejos y "uhh".
 * El audio arranca recién con el primer toque o tecla (regla de los navegadores).
 */

const KEY = 'pa.sound';

interface SoundPrefs {
  volume: number;
  muted: boolean;
}

function loadPrefs(): SoundPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SoundPrefs | null;
    if (v && typeof v.volume === 'number' && typeof v.muted === 'boolean') return { volume: Math.min(1, Math.max(0, v.volume)), muted: v.muted };
  } catch {
    /* sin almacenamiento */
  }
  return { volume: 0.7, muted: false };
}

interface SoundState extends SoundPrefs {
  unlocked: boolean;
  setVolume: (v: number) => void;
  toggleMute: () => void;
}

export const useSound = create<SoundState>()((set, get) => ({
  ...loadPrefs(),
  unlocked: false,
  setVolume: (v) => {
    const volume = Math.min(1, Math.max(0, v));
    set({ volume, muted: volume === 0 ? true : false });
    persist();
    engine.applyVolume();
  },
  toggleMute: () => {
    const muted = !get().muted;
    set({ muted, volume: !muted && get().volume === 0 ? 0.6 : get().volume });
    persist();
    engine.applyVolume();
  },
}));

function persist() {
  const { volume, muted } = useSound.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ volume, muted }));
  } catch {
    /* sin almacenamiento */
  }
}

export type CrowdMood = 'menu' | 'calm' | 'tension';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private mood: CrowdMood = 'menu';

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Se llama en el primer gesto del usuario. */
  unlock() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.sfx = this.ctx.createGain();
        this.sfx.connect(this.master);
        this.noise = this.makeNoise(4);
        this.startCrowd();
        this.applyVolume();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      useSound.setState({ unlocked: true });
    } catch {
      /* el navegador no permite audio */
    }
  }

  /** Pausa el audio cuando la pestaña queda en segundo plano. */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  applyVolume() {
    if (!this.ctx || !this.master) return;
    const { volume, muted } = useSound.getState();
    this.master.gain.setTargetAtTime(muted ? 0 : volume * volume, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------ utilidades
  private makeNoise(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      // Ruido rosa (filtro de Paul Kellet, versión económica).
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
      }
    }
    return buf;
  }

  private noiseSource(loop = false) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    src.loopStart = Math.random();
    return src;
  }

  private env(gain: GainNode, t: number, attack: number, peak: number, decay: number) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // ------------------------------------------------------------ hinchada de fondo
  private startCrowd() {
    const ctx = this.ctx!;
    const src = this.noiseSource(true);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    band.Q.value = 0.6;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1800;
    this.crowdFilter = low;
    const g = ctx.createGain();
    g.gain.value = 0;
    // Oleaje lento del murmullo.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.25;
    const swell = ctx.createGain();
    swell.gain.value = 1;
    lfo.connect(lfoGain).connect(swell.gain);
    src.connect(band).connect(low).connect(swell).connect(g).connect(this.master!);
    src.start();
    lfo.start();
    this.crowdGain = g;
    this.setMood(this.mood, true);
  }

  setMood(mood: CrowdMood, force = false) {
    if (mood === this.mood && !force) return;
    this.mood = mood;
    if (!this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const t = this.ctx.currentTime;
    const level = mood === 'menu' ? 0.35 : mood === 'calm' ? 0.75 : 1.1;
    const bright = mood === 'tension' ? 2600 : mood === 'calm' ? 1900 : 1500;
    this.crowdGain.gain.setTargetAtTime(level, t, 0.8);
    this.crowdFilter.frequency.setTargetAtTime(bright, t, 0.8);
  }

  // ------------------------------------------------------------ efectos
  whistle(kind: 'short' | 'final' = 'short') {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const blasts = kind === 'final' ? [[0, 0.32], [0.45, 0.32], [0.9, 0.9]] : [[0, 0.42]];
    for (const [delay, len] of blasts) {
      const t = ctx.currentTime + delay!;
      const out = ctx.createGain();
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 3000;
      filt.Q.value = 6;
      // Trino de la bolita del silbato.
      const trill = ctx.createOscillator();
      trill.frequency.value = 28;
      const trillGain = ctx.createGain();
      trillGain.gain.value = 0.35;
      const amp = ctx.createGain();
      amp.gain.value = 0.65;
      trill.connect(trillGain).connect(amp.gain);
      for (const f of [2950, 3120]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 0.985, t + len!);
        o.connect(amp);
        o.start(t);
        o.stop(t + len! + 0.05);
      }
      amp.connect(filt).connect(out).connect(this.sfx!);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.32, t + 0.02);
      out.gain.setValueAtTime(0.32, t + len! - 0.05);
      out.gain.exponentialRampToValueAtTime(0.0001, t + len!);
      trill.start(t);
      trill.stop(t + len! + 0.05);
    }
  }

  step(strength = 1) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    this.env(g, t, 0.004, 0.22 * strength, 0.08);
    src.connect(f).connect(g).connect(this.sfx!);
    src.start(t);
    src.stop(t + 0.15);
  }

  kick(power: number) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const p = 0.6 + Math.min(1, Math.max(0, power)) * 0.6;
    // Golpe grave (empeine contra la pelota).
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
    const g = ctx.createGain();
    this.env(g, t, 0.003, 1.0 * p, 0.18);
    o.connect(g).connect(this.sfx!);
    o.start(t);
    o.stop(t + 0.25);
    // Chasquido del cuero.
    const n = this.noiseSource();
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800;
    hp.Q.value = 0.8;
    const ng = ctx.createGain();
    this.env(ng, t, 0.001, 1.6 * p, 0.06);
    n.connect(hp).connect(ng).connect(this.sfx!);
    n.start(t);
    n.stop(t + 0.1);
  }

  net() {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const n = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1300, t + 0.45);
    const g = ctx.createGain();
    this.env(g, t, 0.01, 1.4, 0.5);
    n.connect(f).connect(g).connect(this.sfx!);
    n.start(t);
    n.stop(t + 0.6);
    this.thud(0.6, 90);
  }

  private thud(level: number, freq: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.12);
    const g = ctx.createGain();
    this.env(g, t, 0.003, level, 0.14);
    o.connect(g).connect(this.sfx!);
    o.start(t);
    o.stop(t + 0.2);
  }

  post() {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    // Parciales inarmónicos de un caño metálico.
    for (const [f, a, d] of [[523, 0.18, 1.1], [1347, 0.13, 0.8], [2210, 0.09, 0.6], [3061, 0.06, 0.45], [4130, 0.04, 0.3]] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      this.env(g, t, 0.002, a, d);
      o.connect(g).connect(this.sfx!);
      o.start(t);
      o.stop(t + d + 0.05);
    }
    this.thud(0.4, 120);
  }

  glove() {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const n = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 1.4;
    const g = ctx.createGain();
    this.env(g, t, 0.002, 1.5, 0.09);
    n.connect(f).connect(g).connect(this.sfx!);
    n.start(t);
    n.stop(t + 0.15);
    this.thud(0.45, 140);
  }

  /** Grito de gol: la hinchada explota y se sostiene unos segundos. */
  roar() {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const n = this.noiseSource(true);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(1100, t + 0.6);
    f.frequency.linearRampToValueAtTime(800, t + 3.2);
    // Vocal "ooo" sobre el ruido para que suene a voces.
    const vowel = ctx.createBiquadFilter();
    vowel.type = 'peaking';
    vowel.frequency.value = 520;
    vowel.Q.value = 2;
    vowel.gain.value = 9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.9, t + 0.35);
    g.gain.setValueAtTime(1.9, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    n.connect(f).connect(vowel).connect(g).connect(this.sfx!);
    n.start(t);
    n.stop(t + 3.7);
    this.claps(t + 0.8, 2.6, 1);
  }

  /** "Uhh" de la tribuna cuando el remate no entra. */
  groan(applause = false) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const n = this.noiseSource(true);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(650, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.3, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    n.connect(f).connect(g).connect(this.sfx!);
    n.start(t);
    n.stop(t + 1.5);
    if (applause) this.claps(t + 0.5, 1.8, 0.6);
  }

  /** Aplausos: muchos chasquidos cortos al azar. */
  private claps(start: number, duration: number, level: number) {
    const ctx = this.ctx!;
    const count = Math.floor(duration * 38 * level) + 10;
    for (let i = 0; i < count; i++) {
      const t = start + Math.random() * duration;
      const fade = 1 - (t - start) / duration;
      const n = this.noiseSource();
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 900 + Math.random() * 1600;
      f.Q.value = 1.5;
      const g = ctx.createGain();
      this.env(g, t, 0.002, 0.12 * level * Math.max(0.15, fade), 0.04);
      n.connect(f).connect(g).connect(this.sfx!);
      n.start(t);
      n.stop(t + 0.07);
    }
  }

  click() {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.04);
    const g = ctx.createGain();
    this.env(g, t, 0.002, 0.05, 0.05);
    o.connect(g).connect(this.sfx!);
    o.start(t);
    o.stop(t + 0.08);
  }
}

export const engine = new SoundEngine();

let installed = false;
/** Activa el audio con el primer gesto y agrega el sonido de los botones. */
export function installSound() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const unlock = () => engine.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => engine.setHidden(document.hidden));
  window.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.('button');
    if (el && !el.disabled) engine.click();
  }, { capture: true });
}
