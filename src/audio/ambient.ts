/**
 * Ambient audio for Yaoundé Life.
 *
 * A self-contained procedural layer (Web Audio API, no assets, no
 * dependencies). It synthesises:
 *   - wind: filtered white noise with a slow LFO for gusts, plus a high
 *     bandpass "whistle" layer;
 *   - rain: filtered noise bed + randomized stereo droplet clicks with
 *     varied pitch/pan, plus a low rumble in heavy rain;
 *   - dawn birds: short sine bursts around 06:00-08:30;
 *   - night crickets: rapid high-pitched clicks after 19:00;
 *   - occasional thunder rumble while raining.
 *
 * Opt-in via `settings.sound`; degrades gracefully when the AudioContext
 * cannot start. No audio files are shipped, so bundle size is unaffected.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let windNoise: AudioBufferSourceNode | null = null;
let windFilter: BiquadFilterNode | null = null;
let windGain: GainNode | null = null;
let windLfo: OscillatorNode | null = null;
let windLfoGain: GainNode | null = null;
let whistleFilter: BiquadFilterNode | null = null;
let whistleGain: GainNode | null = null;
let rainNoise: AudioBufferSourceNode | null = null;
let rainFilter: BiquadFilterNode | null = null;
let rainGain: GainNode | null = null;
let rainRumble: OscillatorNode | null = null;
let rainRumbleGain: GainNode | null = null;
let rainDropletTimer: number | null = null;
let birdTimer: number | null = null;
let cricketTimer: number | null = null;
let thunderTimer: number | null = null;
let panner: StereoPannerNode | null = null;
let enabled = true;
let volume = 0.5;
let started = false;
let currentWeather = 'clear';
let currentMinute = 7 * 60 + 30;

function makeNoiseBuffer(seconds = 2): AudioBuffer | null {
  if (!ctx) return null;
  const c = ctx;
  const len = c.sampleRate * seconds;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function ensureContext(): boolean {
  if (ctx) return true;
  try {
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return false;
    const c = new Ctor();
    const m = c.createGain();
    m.gain.value = enabled ? volume * 0.4 : 0;
    m.connect(c.destination);
    ctx = c;
    master = m;
    return true;
  } catch {
    return false;
  }
}

export function setEnabled(on: boolean): void {
  enabled = on;
  applyGain();
}

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  applyGain();
}

function applyGain(): void {
  if (master) master.gain.value = enabled ? volume * 0.4 : 0;
}

export function isStarted(): boolean {
  return started;
}

export function start(): boolean {
  if (started) return true;
  if (!ensureContext()) return false;
  const c = ctx;
  const m = master;
  if (!c || !m) return false;
  if (c.state === 'suspended') void c.resume();

  const noise = makeNoiseBuffer(2);
  if (!noise) return false;

  panner = c.createStereoPanner();
  panner.connect(m);

  // Wind bed.
  windNoise = c.createBufferSource();
  windNoise.buffer = noise;
  windNoise.loop = true;
  windFilter = c.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 380;
  windFilter.Q.value = 0.5;
  windGain = c.createGain();
  windGain.gain.value = 0.16;
  windNoise.connect(windFilter).connect(windGain).connect(panner);
  windNoise.start();

  // Wind LFO for gusts.
  windLfo = c.createOscillator();
  windLfo.type = 'sine';
  windLfo.frequency.value = 0.07;
  windLfoGain = c.createGain();
  windLfoGain.gain.value = 0.06;
  windLfo.connect(windLfoGain).connect(windGain.gain);
  windLfo.start();

  // Whistle layer.
  whistleFilter = c.createBiquadFilter();
  whistleFilter.type = 'bandpass';
  whistleFilter.frequency.value = 1100;
  whistleFilter.Q.value = 2.4;
  whistleGain = c.createGain();
  whistleGain.gain.value = 0.025;
  windNoise.connect(whistleFilter).connect(whistleGain).connect(panner);

  // Rain bed.
  rainNoise = c.createBufferSource();
  rainNoise.buffer = noise;
  rainNoise.loop = true;
  rainFilter = c.createBiquadFilter();
  rainFilter.type = 'bandpass';
  rainFilter.frequency.value = 2200;
  rainFilter.Q.value = 1.1;
  rainGain = c.createGain();
  rainGain.gain.value = 0;
  rainNoise.connect(rainFilter).connect(rainGain).connect(panner);
  rainNoise.start();

  // Rain rumble.
  rainRumble = c.createOscillator();
  rainRumble.type = 'sawtooth';
  rainRumble.frequency.value = 55;
  rainRumbleGain = c.createGain();
  rainRumbleGain.gain.value = 0;
  const rumbleFilter = c.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.value = 120;
  rainRumble.connect(rumbleFilter).connect(rainRumbleGain).connect(panner);
  rainRumble.start();

  started = true;
  applyWeather(currentWeather);
  scheduleBirds();
  scheduleCrickets();
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('yaounde:lightning', handleLightning);
  }
  return true;
}

function applyWeather(weather: string): void {
  currentWeather = weather;
  const c = ctx;
  if (!c || !rainGain || !windGain || !rainRumbleGain) return;
  const raining = weather === 'rain';
  const now = c.currentTime;
  rainGain.gain.cancelScheduledValues(now);
  rainGain.gain.linearRampToValueAtTime(raining ? 0.24 : 0, now + 0.8);
  windGain.gain.cancelScheduledValues(now);
  windGain.gain.linearRampToValueAtTime(raining ? 0.1 : 0.16, now + 0.8);
  rainRumbleGain.gain.cancelScheduledValues(now);
  rainRumbleGain.gain.linearRampToValueAtTime(raining ? 0.05 : 0, now + 1.2);

  if (raining && rainDropletTimer === null) {
    rainDropletTimer = window.setInterval(() => {
      if (!ctx || !master || !enabled || !panner) return;
      const c2 = ctx;
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const osc = c2.createOscillator();
        const g = c2.createGain();
        const pan = c2.createStereoPanner();
        osc.type = 'triangle';
        osc.frequency.value = 700 + Math.random() * 2200;
        g.gain.value = 0.025 + Math.random() * 0.02;
        pan.pan.value = (Math.random() - 0.5) * 1.6;
        osc.connect(g).connect(pan).connect(master);
        const t = c2.currentTime + Math.random() * 0.06;
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 + Math.random() * 0.06);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }, 90);
  } else if (!raining && rainDropletTimer !== null) {
    window.clearInterval(rainDropletTimer);
    rainDropletTimer = null;
  }
}

function scheduleBirds(): void {
  if (birdTimer !== null) window.clearInterval(birdTimer);
  birdTimer = window.setInterval(() => {
    if (!ctx || !master || !enabled) return;
    const h = currentMinute / 60;
    if (h < 6 || h > 8.5) return;
    if (currentWeather === 'rain') return;
    const c2 = ctx;
    const chirps = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < chirps; i++) {
      const osc = c2.createOscillator();
      const g = c2.createGain();
      osc.type = 'sine';
      const base = 1800 + Math.random() * 1400;
      osc.frequency.setValueAtTime(base, c2.currentTime);
      osc.frequency.exponentialRampToValueAtTime(base * (1.1 + Math.random() * 0.4), c2.currentTime + 0.12);
      g.gain.value = 0.018;
      osc.connect(g).connect(master);
      const t = c2.currentTime + i * 0.18 + Math.random() * 0.1;
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }, 2500);
}

function scheduleCrickets(): void {
  if (cricketTimer !== null) window.clearInterval(cricketTimer);
  cricketTimer = window.setInterval(() => {
    if (!ctx || !master || !enabled) return;
    const h = currentMinute / 60;
    if (h < 19 && h > 5) return;
    const c2 = ctx;
    const clicks = 4 + Math.floor(Math.random() * 6);
    for (let i = 0; i < clicks; i++) {
      const osc = c2.createOscillator();
      const g = c2.createGain();
      osc.type = 'square';
      osc.frequency.value = 4200 + Math.random() * 600;
      g.gain.value = 0.008;
      osc.connect(g).connect(master);
      const t = c2.currentTime + i * 0.07 + Math.random() * 0.03;
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }, 3000);
}

function scheduleThunder(): void {
  if (thunderTimer !== null) window.clearInterval(thunderTimer);
  thunderTimer = window.setInterval(() => {
    if (!ctx || !master || !enabled) return;
    if (currentWeather !== 'rain') return;
    if (Math.random() > 0.12) return;
    const c2 = ctx;
    const osc = c2.createOscillator();
    const g = c2.createGain();
    const filt = c2.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 180;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, c2.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, c2.currentTime + 2.5);
    g.gain.value = 0.12;
    osc.connect(filt).connect(g).connect(master);
    const t = c2.currentTime;
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    osc.start(t);
    osc.stop(t + 3);
  }, 4000);
}

function handleLightning(): void {
  if (!ctx || !master || !enabled) return;
  if (currentWeather !== 'rain') return;
  const c2 = ctx;
  const osc = c2.createOscillator();
  const g = c2.createGain();
  const filt = c2.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 180;
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(90, c2.currentTime);
  osc.frequency.exponentialRampToValueAtTime(30, c2.currentTime + 2.5);
  g.gain.value = 0.12;
  osc.connect(filt).connect(g).connect(master);
  const t = c2.currentTime;
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  osc.start(t);
  osc.stop(t + 3);
}

export function tick(minute: number, weather: string): void {
  currentMinute = minute;
  if (weather !== currentWeather) applyWeather(weather);
  const c = ctx;
  if (c && windGain && started) {
    const h = (minute / 60) % 24;
    const factor = 0.7 + 0.3 * Math.sin(((h - 6) / 12) * Math.PI);
    const target = (weather === 'rain' ? 0.1 : 0.16) * factor;
    const now = c.currentTime;
    windGain.gain.cancelScheduledValues(now);
    windGain.gain.linearRampToValueAtTime(target, now + 1.5);
  }
}

export function stop(): void {
  if (!started) return;
  try { windNoise?.stop(); } catch { /* noop */ }
  try { rainNoise?.stop(); } catch { /* noop */ }
  try { rainRumble?.stop(); } catch { /* noop */ }
  try { windLfo?.stop(); } catch { /* noop */ }
  if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
    window.removeEventListener('yaounde:lightning', handleLightning);
  }
  for (const t of [rainDropletTimer, birdTimer, cricketTimer, thunderTimer]) {
    if (t !== null) window.clearInterval(t);
  }
  rainDropletTimer = birdTimer = cricketTimer = thunderTimer = null;
  ctx?.close().catch(() => {});
  ctx = null; master = null; panner = null;
  windNoise = null; windFilter = null; windGain = null; windLfo = null; windLfoGain = null;
  whistleFilter = null; whistleGain = null;
  rainNoise = null; rainFilter = null; rainGain = null;
  rainRumble = null; rainRumbleGain = null;
  started = false;
}
