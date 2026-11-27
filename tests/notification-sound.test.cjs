const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/notification-sound.ts'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;

/** A fresh copy of the module with a fake browser: records every note that starts. */
function load({ state = 'running', storage = {}, storageThrows = false, noAudio = false } = {}) {
  const clock = { now: 1_000_000 };
  const notes = [];
  const events = [];
  let resumed = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {} });
  class FakeAudioContext {
    constructor() { this.state = state; this.currentTime = 0; this.destination = node(); }
    createOscillator() { const oscillator = { ...node(), type: '', frequency: param(), start: () => notes.push(Math.round(oscillator.frequency.last)), stop() {} }; oscillator.frequency.setValueAtTime = (value) => { oscillator.frequency.last = value; }; return oscillator; }
    createGain() { return { ...node(), gain: param() }; }
    createDynamicsCompressor() { return node(); }
    resume() { resumed += 1; this.state = 'running'; return Promise.resolve(); }
  }
  const localStorage = {
    getItem: (key) => { if (storageThrows) throw new Error('blocked'); return key in storage ? storage[key] : null; },
    setItem: (key, value) => { if (storageThrows) throw new Error('blocked'); storage[key] = value; },
  };
  const window = { localStorage, dispatchEvent: (event) => events.push(event.type), ...(noAudio ? {} : { AudioContext: FakeAudioContext }) };
  const api = {};
  vm.runInNewContext(code, { exports: api, window, Event: class { constructor(type) { this.type = type; } }, Date: { now: () => clock.now } });
  return { api, notes, events, storage, clock, resumed: () => resumed };
}

const MARIMBA = [523, 2093, 784, 3136]; // C5 + overtone, then G5 + overtone

test('plays the Marimba pop: C5 then G5, each with a soft wooden overtone', () => {
  const { api, notes } = load();
  api.playUnlockSound();
  assert.deepEqual(notes, MARIMBA);
});

test('is on by default and stays silent once the learner turns it off', () => {
  const { api, notes, storage, events } = load();
  assert.equal(api.notificationSoundsEnabled(), true);
  api.setNotificationSoundsEnabled(false);
  assert.equal(storage['pk-notification-sounds'], 'off');
  assert.deepEqual(events, ['pk-notification-sounds-change']);
  api.playUnlockSound();
  assert.deepEqual(notes, []);
  api.setNotificationSoundsEnabled(true);
  api.playUnlockSound();
  assert.deepEqual(notes, MARIMBA);
});

test('several unlocks at once play one sound; a later unlock plays again', () => {
  const { api, notes, clock } = load();
  api.playUnlockSound();
  clock.now += 400;
  api.playUnlockSound();
  assert.equal(notes.length, 4);
  clock.now += 1500;
  api.playUnlockSound();
  assert.equal(notes.length, 8);
});

test('the Settings preview plays even when sounds are off', () => {
  const { api, notes } = load({ storage: { 'pk-notification-sounds': 'off' } });
  api.playUnlockSound({ force: true });
  assert.deepEqual(notes, MARIMBA);
});

test('a browser that paused audio is resumed before the sound plays', async () => {
  const { api, notes, resumed } = load({ state: 'suspended' });
  api.playUnlockSound();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(resumed(), 1);
  assert.deepEqual(notes, MARIMBA);
});

test('never throws: no Web Audio, or blocked storage (which counts as on)', () => {
  assert.doesNotThrow(() => load({ noAudio: true }).api.playUnlockSound());
  const blocked = load({ storageThrows: true });
  assert.equal(blocked.api.notificationSoundsEnabled(), true);
  assert.doesNotThrow(() => blocked.api.setNotificationSoundsEnabled(false));
  blocked.api.playUnlockSound();
  assert.deepEqual(blocked.notes, MARIMBA);
});
