import assert from 'node:assert/strict';
import { noteToFreq, buildChord, transposeNote } from '../src/engine/audio/oscillators.js';
import { evaluateADSR, sampleEnvelopeCurve, getEnvelopePreset } from '../src/engine/audio/envelopes.js';
import { createDistortionCurve, createBitcrushCurve } from '../src/engine/audio/filters.js';
import { StepSequencer } from '../src/engine/audio/sequencer.js';
import { SFX_IDS } from '../src/engine/audio/sound-bank.js';
import { listBgmTracks, estimateTrackDurationSec } from '../src/engine/audio/bgm-tracks.js';
import { KeyRebinder, formatKeyCode } from '../src/engine/input/key-rebinder.js';
import { detectGamepadProfile, applyDeadzoneCurve, quantizeStickToDirection } from '../src/engine/input/gamepad-profiles.js';
import { MacroRecorder } from '../src/engine/input/macro-recorder.js';
import { ReplaySystem } from '../src/engine/replay-system.js';
import { contrastRatio, evaluateWCAG, getAccessiblePalette } from '../src/engine/accessibility.js';
import { i18n } from '../src/engine/i18n/index.js';
import { Logger } from '../src/engine/logger.js';
import { FrameDiagnostics } from '../src/engine/diagnostics.js';
import { summarizeRuns, escapeCsvCell, exportRunsToCSV } from '../src/engine/analytics-engine.js';
import { InputManager } from '../src/engine/input.js';
import { listThemes } from '../src/engine/theme-catalog.js';

export function runAudioAndPlatformTests(test) {
  test('Audio oscillators, chords, envelopes, and filter curves produce valid values', () => {
    assert.ok(Math.abs(noteToFreq('A4') - 440) < 0.05);
    assert.equal(buildChord('C4', 'major').length, 3);
    assert.ok(transposeNote('A4', 12) > 879);
    const env = getEnvelopePreset('pluck');
    assert.ok(evaluateADSR(env, env.attack) > 0);
    assert.equal(sampleEnvelopeCurve(env, 16).length, 16);
    assert.equal(createDistortionCurve(20, 128).length, 128);
    assert.equal(createBitcrushCurve(4, 64).length, 64);
  });

  test('StepSequencer advances steps, supports mute, and BGM catalog has 7 tracks', () => {
    const seen = [];
    const seq = new StepSequencer({ onStep: evt => seen.push(evt) });
    seq.loadPattern({ bpm: 120, bass: ['C2', 'G2'], lead: ['E4'], drums: [1, 2] });
    seq.muteChannel('lead', true);
    seq.advanceOneStep();
    seq.advanceOneStep();
    assert.equal(seen.length, 2);
    assert.equal(seen[0].lead, 0);
    assert.ok(seen[0].bass > 60 && seen[1].drum === 2);
    assert.equal(SFX_IDS.length, 21);
    assert.equal(listBgmTracks().length, 7);
    assert.ok(estimateTrackDurationSec('arcade') > 5);
  });

  test('KeyRebinder detects conflicts, swaps safely, and Gamepad profiles match', () => {
    const mgr = new InputManager();
    const rebinder = new KeyRebinder(mgr);
    assert.equal(formatKeyCode('ArrowLeft'), '←');
    assert.equal(rebinder.rebindPrimary('action1', 'Tab').ok, false);
    assert.equal(rebinder.rebindPrimary('action1', 'KeyW').ok, false);
    assert.equal(rebinder.rebindPrimary('action1', 'KeyW', { swapConflicts: true }).ok, true);
    assert.equal(detectGamepadProfile('Xbox Wireless Controller').id, 'xbox');
    assert.equal(detectGamepadProfile('Sony DualSense').id, 'playstation');
    assert.equal(detectGamepadProfile('Nintendo Switch Pro').id, 'nintendo');
    assert.equal(applyDeadzoneCurve(0.05, 0.05, 0.2).magnitude, 0);
    assert.equal(quantizeStickToDirection(-0.9, 0.1), 'left');
  });

  test('MacroRecorder and ReplaySystem round-trip compressed runs and detect tampering', () => {
    const rec = new MacroRecorder();
    rec.startRecording();
    rec.recordFrame({ left: true }, 100);
    rec.recordFrame({ left: true }, 104);
    rec.recordFrame({ action1: true }, 108);
    const data = rec.stopRecording();
    assert.equal(data.runs.length, 2);
    assert.equal(data.totalFrames, 3);
    assert.equal(rec.startPlayback(data), true);
    assert.equal(rec.nextPlaybackFrame().inputs.left, true);

    const replays = new ReplaySystem();
    replays.beginRun({ gameId: 'cyber-snake', player: 'Tester', seed: 42 });
    replays.captureFrame({ right: true }, 0, { score: 100 });
    const saved = replays.finishRun({ score: 900, level: 2, maxCombo: 4, victory: false });
    const code = replays.encodeShareCode(saved);
    assert.equal(replays.decodeShareCode(code).ok, true);
    assert.equal(replays.validateReplay({ ...saved, score: 999999 }).valid, false);
  });

  test('Accessibility, i18n (en/te/hi/es), Logger, Diagnostics, and Analytics work cleanly', () => {
    assert.ok(contrastRatio('#ffffff', '#000000') === 21);
    assert.equal(evaluateWCAG('#ffffff', '#000000').grade, 'AAA');
    assert.equal(getAccessiblePalette('deuteranopia').id, 'deuteranopia');

    i18n.setLocale('te');
    assert.ok(i18n.t('nav.lobby').length > 0);
    assert.ok(i18n.t('hud.combo', { count: 5 }).includes('5'));
    i18n.setLocale('hi');
    assert.ok(i18n.t('actions.play').length > 0);
    i18n.setLocale('es');
    assert.equal(i18n.t('actions.play'), 'JUGAR');
    i18n.setLocale('en');

    const log = new Logger({ level: 'debug' });
    const entry = log.info('auth', 'login', { token: 'secret-123', user: 'Ace' });
    assert.equal(entry.meta.token, '[REDACTED]');

    const diag = new FrameDiagnostics();
    diag.recordFrameTime(16);
    diag.recordFrameTime(40);
    assert.equal(diag.getSummary().spikes, 1);

    const summary = summarizeRuns([
      { gameId: 'brick-breaker', score: 3000, elapsedSec: 40, maxCombo: 6, victory: true },
      { gameId: 'brick-breaker', score: 1000, elapsedSec: 20, maxCombo: 2, victory: false }
    ], 'brick-breaker');
    assert.equal(summary.avgScore, 2000);
    assert.equal(summary.trendSlope, 2000);
    assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
    assert.ok(exportRunsToCSV([{ gameId: 'cyber-snake', score: 1200 }]).includes('cyber-snake'));
    assert.equal(listThemes().length, 6);
  });
}
