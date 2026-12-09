import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRC_AREA_ITEM_SECONDS,
  computeCountdownRemainingSeconds,
  getProbsetFlipClockSeconds,
  splitFlipClockDigits,
} from './flipClock';

test('PRC_AREA_ITEM_SECONDS computes exact per-item duration from PRC exam hours and item counts', () => {
  assert.equal(PRC_AREA_ITEM_SECONDS.MSTC, 240); // 5h / 75 = 4.0 min = 04:00
  assert.equal(PRC_AREA_ITEM_SECONDS.HPGE, 288); // 4h / 50 = 4.8 min = 04:48
  assert.equal(PRC_AREA_ITEM_SECONDS.PSAD, 288); // 6h / 75 = 4.8 min = 04:48
});

test('getProbsetFlipClockSeconds returns area-specific preset and defaults cleanly', () => {
  assert.equal(getProbsetFlipClockSeconds('MSTC'), 240);
  assert.equal(getProbsetFlipClockSeconds('HPGE'), 288);
  assert.equal(getProbsetFlipClockSeconds('PSAD'), 288);
  assert.equal(getProbsetFlipClockSeconds(undefined), 240);
  assert.equal(getProbsetFlipClockSeconds(null), 240);
});

test('splitFlipClockDigits formats padded MM:SS pairs and detects zero completion', () => {
  assert.deepEqual(splitFlipClockDigits(240), {
    minutes: '04',
    seconds: '00',
    totalSeconds: 240,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(288), {
    minutes: '04',
    seconds: '48',
    totalSeconds: 288,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(9), {
    minutes: '00',
    seconds: '09',
    totalSeconds: 9,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(0), {
    minutes: '00',
    seconds: '00',
    totalSeconds: 0,
    isFinished: true,
  });
  assert.deepEqual(splitFlipClockDigits(-15), {
    minutes: '00',
    seconds: '00',
    totalSeconds: 0,
    isFinished: true,
  });
});

test('computeCountdownRemainingSeconds tracks wall-clock elapsed ms without drift', () => {
  assert.equal(computeCountdownRemainingSeconds(240, 0), 240);
  assert.equal(computeCountdownRemainingSeconds(240, 1), 240);
  assert.equal(computeCountdownRemainingSeconds(240, 1000), 239);
  assert.equal(computeCountdownRemainingSeconds(288, 48000), 240);
  assert.equal(computeCountdownRemainingSeconds(5, 5000), 0);
  assert.equal(computeCountdownRemainingSeconds(5, 9999), 0);
});
