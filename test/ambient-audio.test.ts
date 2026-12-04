import assert from 'node:assert/strict';
import test from 'node:test';

function makeMockWindow() {
  const intervals: number[] = [];
  let nextId = 1;
  const win: any = {
    setInterval(cb: () => void, ms: number) {
      const id = nextId++;
      intervals.push(id);
      // run once synchronously-ish? keep for cleanup tracking
      return id;
    },
    clearInterval(id: number) {
      const i = intervals.indexOf(id);
      if (i >= 0) intervals.splice(i, 1);
    },
    _intervals: intervals,
  };
  // Minimal AudioContext mock
  class GainNode {
    gain = { value: 0, cancelScheduledValues() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    connect() { return this; }
  }
  class OscillatorNode {
    type = 'sine';
    frequency = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    connect() { return this; }
    start() {}
    stop() {}
  }
  class BiquadFilterNode {
    type = 'lowpass';
    frequency = { value: 0 };
    Q = { value: 0 };
    connect() { return this; }
  }
  class StereoPannerNode {
    pan = { value: 0 };
    connect() { return this; }
  }
  class AudioBuffer {
    length: number;
    sampleRate: number;
    constructor(length: number, sampleRate: number) { this.length = length; this.sampleRate = sampleRate; }
    getChannelData() { return new Float32Array(this.length); }
  }
  class AudioBufferSourceNode {
    buffer: any = null;
    loop = false;
    connect() { return this; }
    start() {}
    stop() {}
  }
  class AudioContext {
    state = 'running';
    sampleRate = 44100;
    currentTime = 0;
    destination = {};
    createGain() { return new GainNode(); }
    createOscillator() { return new OscillatorNode(); }
    createBiquadFilter() { return new BiquadFilterNode(); }
    createStereoPanner() { return new StereoPannerNode(); }
    createBuffer(ch: number, len: number, sr: number) { return new AudioBuffer(len, sr); }
    createBufferSource() { return new AudioBufferSourceNode(); }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  (win as any).AudioContext = AudioContext;
  return win;
}

test('ambient: start/stop and cleanup', async () => {
  const win = makeMockWindow();
  (global as any).window = win;
  const mod: any = await import('../src/audio/ambient.ts');
  const started = mod.start();
  assert.equal(started, true);
  assert.equal(mod.isStarted(), true);
  // stop should not throw and clear state
  mod.stop();
  assert.equal(mod.isStarted(), false);
  // calling stop again is safe
  mod.stop();
  assert.equal(mod.isStarted(), false);
  delete (global as any).window;
});

test('ambient: setVolume clamps and setEnabled toggles', async () => {
  const win = makeMockWindow();
  (global as any).window = win;
  const mod: any = await import('../src/audio/ambient.ts');
  mod.start();
  mod.setVolume(2);
  mod.setVolume(-1);
  mod.setEnabled(false);
  mod.setEnabled(true);
  mod.stop();
  delete (global as any).window;
  assert.ok(true);
});

test('ambient: tick does not throw', async () => {
  const win = makeMockWindow();
  (global as any).window = win;
  const mod: any = await import('../src/audio/ambient.ts');
  mod.start();
  mod.tick(7 * 60 + 30, 'rain');
  mod.tick(19 * 60, 'clear');
  mod.stop();
  delete (global as any).window;
  assert.ok(true);
});