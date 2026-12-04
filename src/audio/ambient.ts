/**
 * Ambient audio for Yaoundé Life.
 *
 * A small, self-contained procedural layer (Web Audio API, no assets, no
 * dependencies). It synthesises two beds:
 *   - wind: filtered white noise, always present at low level.
 *   - rain: filtered noise + random droplet clicks, only while weather === 'rain'.
 *
 * Everything is opt-in via `settings.sound` and degrades gracefully when the
 * AudioContext cannot start (autoplay policy, unsupported browser). No audio
 * files are shipped, so the bundle size is unaffected.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let windSource: AudioBufferSourceNode | null = null;
let windFilter: BiquadFilterNode | null = null;
let windGain: GainNode | null = null;
let rainSource: AudioBufferSourceNode | null = null;
let rainFilter: BiquadFilterNode | null = null;
let rainGain: GainNode | null = null;
let rainDropletTimer: number | null = null;
let enabled = true;
let started = false;
let currentWeather = 'clear';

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
    m.gain.value = 0.35;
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
  if (master) master.gain.value = on ? 0.35 : 0;
}

export function isStarted(): boolean {
  return started;
}

export function start(): boolean {
  if (started) return true;
  if (!ensureContext()) return false;
  if (!ctx || !master) return false;
  // Resume if suspended (autoplay policy).
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  const noise = makeNoiseBuffer(2);
  if (!noise) return false;

  // Wind bed.
  windSource = ctx.createBufferSource();
  windSource.buffer = noise;
  windSource.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 420;
  windFilter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.18;
  windSource.connect(windFilter).connect(windGain).connect(master);
  windSource.start();

  // Rain bed (muted unless raining).
  rainSource = ctx.createBufferSource();
  rainSource.buffer = noise;
  rainSource.loop = true;
  rainFilter = ctx.createBiquadFilter();
  rainFilter.type = 'bandpass';
  rainFilter.frequency.value = 1800;
  rainFilter.Q.value = 0.9;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  rainSource.connect(rainFilter).connect(rainGain).connect(master);
  rainSource.start();

  started = true;
  applyWeather(currentWeather);
  return true;
}

function applyWeather(weather: string): void {
  currentWeather = weather;
  if (!ctx || !rainGain || !windGain) return;
  const raining = weather === 'rain';
  const now = ctx.currentTime;
  rainGain.gain.cancelScheduledValues(now);
  rainGain.gain.linearRampToValueAtTime(raining ? 0.22 : 0, now + 0.6);
  windGain.gain.cancelScheduledValues(now);
  windGain.gain.linearRampToValueAtTime(raining ? 0.12 : 0.18, now + 0.6);

  if (raining && rainDropletTimer === null) {
    rainDropletTimer = window.setInterval(() => {
      if (!ctx || !master || !enabled) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 900 + Math.random() * 1600;
      g.gain.value = 0.04;
      osc.connect(g).connect(master);
      const t = ctx.currentTime;
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      osc.start(t);
      osc.stop(t + 0.1);
    }, 120);
  } else if (!raining && rainDropletTimer !== null) {
    window.clearInterval(rainDropletTimer);
    rainDropletTimer = null;
  }
}

export function tick(minute: number, weather: string): void {
  if (weather !== currentWeather) applyWeather(weather);
  // Subtle wind intensity variation by hour (calmer at dawn/dusk).
  if (ctx && windGain && started) {
    const h = (minute / 60) % 24;
    const factor = 0.7 + 0.3 * Math.sin(((h - 6) / 12) * Math.PI);
    const target = (weather === 'rain' ? 0.12 : 0.18) * factor;
    const now = ctx.currentTime;
    windGain.gain.cancelScheduledValues(now);
    windGain.gain.linearRampToValueAtTime(target, now + 1.5);
  }
}

export function stop(): void {
  if (!started) return;
  try { windSource?.stop(); } catch { /* noop */ }
  try { rainSource?.stop(); } catch { /* noop */ }
  if (rainDropletTimer !== null) { window.clearInterval(rainDropletTimer); rainDropletTimer = null; }
  ctx?.close().catch(() => {});
  ctx = null; master = null; windSource = null; windFilter = null; windGain = null;
  rainSource = null; rainFilter = null; rainGain = null;
  started = false;
}
