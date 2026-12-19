import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTourniquet,
  calculateHitDamage,
  calculateMissionScore,
  checkVictoryCondition,
  computeBallisticOffset,
  computeWeaponStats,
  evaluateEnemyPolicy,
  formatCompassHeading,
  getWeaponById,
  nextSquadOrder,
} from './rules';
import { DEFAULT_LOADOUT, THEATERS, WEAPONS } from './data';

test('all 9 Azerbaijani theaters and 10 weapons are defined', () => {
  assert.equal(THEATERS.length, 9);
  assert.equal(WEAPONS.length, 10);
  const msnCount = WEAPONS.filter((w) => w.origin === 'MSN').length;
  assert.ok(msnCount >= 5, 'Should include at least 5 Azerbaijani MSN weapons');
});

test('computeWeaponStats applies suppressor, optic, grip, and extended mag correctly', () => {
  const khazri = getWeaponById('khazri');
  const stats = computeWeaponStats(khazri, {
    muzzle: 'muzzle-supp',
    optic: 'optic-thermal',
    grip: 'grip-vert',
    magazine: 'mag-ext',
  });
  assert.equal(stats.suppressed, true);
  assert.equal(stats.opticType, 'thermal');
  assert.equal(stats.magSize, 40);
  assert.ok(stats.noiseRadius < 20, 'Suppressor should reduce noise radius');
  assert.ok(stats.recoil < khazri.recoil, 'Suppressor + grip should lower recoil');
  assert.ok(stats.accuracy > khazri.accuracy, 'Thermal + grip should raise accuracy');
});

test('computeWeaponStats caps extended mag bonus on sniper rifles', () => {
  const istiqlal = getWeaponById('istiqlal');
  const stats = computeWeaponStats(istiqlal, {
    ...DEFAULT_LOADOUT.attachments,
    magazine: 'mag-ext',
  });
  assert.equal(stats.magSize, 8);
});

test('computeBallisticOffset increases drop with distance squared and wind drift', () => {
  const near = computeBallisticOffset({
    distanceM: 20,
    bulletDrop: 0.02,
    windSpeedMps: 10,
    windAngleRad: Math.PI / 2,
  });
  const far = computeBallisticOffset({
    distanceM: 80,
    bulletDrop: 0.02,
    windSpeedMps: 10,
    windAngleRad: Math.PI / 2,
  });
  assert.ok(far.dropY > near.dropY * 10);
  assert.ok(far.driftX > near.driftX);
});

test('calculateHitDamage respects headshot multiplier and armor penetration', () => {
  const bodyHit = calculateHitDamage({
    baseDamage: 40,
    penetration: 50,
    distanceM: 10,
    rangeM: 300,
    headshot: false,
    targetArmor: 50,
  });
  const headHit = calculateHitDamage({
    baseDamage: 40,
    penetration: 50,
    distanceM: 10,
    rangeM: 300,
    headshot: true,
    targetArmor: 50,
  });
  const highPen = calculateHitDamage({
    baseDamage: 40,
    penetration: 100,
    distanceM: 10,
    rangeM: 300,
    headshot: false,
    targetArmor: 80,
  });
  const lowPen = calculateHitDamage({
    baseDamage: 40,
    penetration: 20,
    distanceM: 10,
    rangeM: 300,
    headshot: false,
    targetArmor: 80,
  });
  assert.ok(headHit > bodyHit * 2);
  assert.ok(highPen > lowPen);
});

test('evaluateEnemyPolicy produces distinct behavior for assault, flanker, and heavy', () => {
  const assault = evaluateEnemyPolicy({
    archetype: 'assault',
    distanceToPlayer: 20,
    hasLineOfSight: true,
    alerted: true,
    hpRatio: 1,
    hasAttackToken: false,
    currentState: 'alert',
    stateTimer: 0,
  });
  const flanker = evaluateEnemyPolicy({
    archetype: 'flanker',
    distanceToPlayer: 20,
    hasLineOfSight: true,
    alerted: true,
    hpRatio: 1,
    hasAttackToken: false,
    currentState: 'alert',
    stateTimer: 0,
  });
  const heavy = evaluateEnemyPolicy({
    archetype: 'heavy',
    distanceToPlayer: 20,
    hasLineOfSight: true,
    alerted: true,
    hpRatio: 1,
    hasAttackToken: false,
    currentState: 'alert',
    stateTimer: 0,
  });

  assert.equal(flanker.nextState, 'flank');
  assert.ok(flanker.moveSpeed > assault.moveSpeed);
  assert.ok(heavy.preferredDist > assault.preferredDist);
  assert.equal(flanker.strafeDir, 1);
});

test('applyTourniquet stops bleeding and restores health safely', () => {
  const healed = applyTourniquet({ health: 40, bleeding: true, tourniquets: 2 });
  assert.equal(healed.used, true);
  assert.equal(healed.bleeding, false);
  assert.equal(healed.health, 82);
  assert.equal(healed.tourniquets, 1);

  const empty = applyTourniquet({ health: 40, bleeding: true, tourniquets: 0 });
  assert.equal(empty.used, false);
  assert.equal(empty.health, 40);
});

test('nextSquadOrder cycles correctly', () => {
  assert.equal(nextSquadOrder('HÜCUM'), 'QORU');
  assert.equal(nextSquadOrder('QORU'), 'SNAYPER');
  assert.equal(nextSquadOrder('SNAYPER'), 'HÜCUM');
});

test('checkVictoryCondition requires all enemies eliminated and hostages rescued', () => {
  assert.equal(checkVictoryCondition({ enemiesRemaining: 0, hostagesRescued: 2, hostagesTotal: 2 }), true);
  assert.equal(checkVictoryCondition({ enemiesRemaining: 1, hostagesRescued: 2, hostagesTotal: 2 }), false);
  assert.equal(checkVictoryCondition({ enemiesRemaining: 0, hostagesRescued: 1, hostagesTotal: 2 }), false);
});

test('calculateMissionScore and formatCompassHeading return valid values', () => {
  const score = calculateMissionScore({
    kills: 8,
    headshots: 3,
    hostagesRescued: 2,
    camerasDisabled: 2,
    doorsBreached: 1,
    droneStrikes: 1,
    damageTaken: 30,
    clearTimeSec: 90,
    victory: true,
  });
  assert.ok(score > 2000);
  assert.equal(formatCompassHeading(0), 0);
  assert.equal(formatCompassHeading(-Math.PI / 2), 90);
  assert.equal(formatCompassHeading(Math.PI), 180);
});
