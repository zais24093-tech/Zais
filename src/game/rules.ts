import { ATTACHMENTS, DEFAULT_LOADOUT, THEATERS, WEAPONS } from './data';
import {
  AttachmentCategory,
  AttachmentSpec,
  ComputedWeaponStats,
  EnemyArchetype,
  EnemyState,
  SavedProgress,
  SquadOrder,
  TheaterSpec,
  WeaponLoadout,
  WeaponSpec,
} from './types';

export const STORAGE_KEY = 'qalxan_homeland_save_v1';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getWeaponById(id: string): WeaponSpec {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getTheaterById(id: string): TheaterSpec {
  return THEATERS.find((t) => t.id === id) ?? THEATERS[0];
}

export function getAttachmentById(id: string): AttachmentSpec {
  return ATTACHMENTS.find((a) => a.id === id) ?? ATTACHMENTS[0];
}

export function computeWeaponStats(
  weapon: WeaponSpec,
  attachments: Record<AttachmentCategory, string>
): ComputedWeaponStats {
  const muzzle = getAttachmentById(attachments.muzzle);
  const optic = getAttachmentById(attachments.optic);
  const grip = getAttachmentById(attachments.grip);
  const mag = getAttachmentById(attachments.magazine);

  const magBonus = weapon.slot === 'sniper' ? Math.min(3, Math.round(mag.magBonus * 0.35)) : mag.magBonus;

  const damage = clamp(
    weapon.damage + muzzle.damageDelta + optic.damageDelta + grip.damageDelta + mag.damageDelta,
    10,
    200
  );
  const accuracy = clamp(
    weapon.accuracy + muzzle.accuracyDelta + optic.accuracyDelta + grip.accuracyDelta + mag.accuracyDelta,
    20,
    100
  );
  const recoil = clamp(
    weapon.recoil + muzzle.recoilDelta + optic.recoilDelta + grip.recoilDelta + mag.recoilDelta,
    8,
    100
  );
  const mobility = clamp(
    weapon.mobility + muzzle.mobilityDelta + optic.mobilityDelta + grip.mobilityDelta + mag.mobilityDelta,
    20,
    100
  );
  const magSize = Math.max(3, weapon.magSize + magBonus);
  const suppressed = Boolean(muzzle.suppressed || weapon.id === 'mp5');
  const opticType = optic.opticType ?? 'holo';
  const noiseRadius = suppressed ? 14 : weapon.slot === 'sniper' ? 58 : 38;

  return {
    damage,
    accuracy,
    recoil,
    mobility,
    magSize,
    suppressed,
    opticType,
    noiseRadius,
  };
}

/**
 * Ballistic drop and horizontal wind drift calculation for realism.
 */
export function computeBallisticOffset(params: {
  distanceM: number;
  bulletDrop: number;
  windSpeedMps: number;
  windAngleRad: number;
}): { dropY: number; driftX: number } {
  const distFactor = Math.max(0, params.distanceM);
  const dropY = 0.00018 * params.bulletDrop * 40 * distFactor * distFactor;
  const crossWind = params.windSpeedMps * Math.sin(params.windAngleRad);
  const driftX = crossWind * distFactor * 0.004;
  return { dropY, driftX };
}

/**
 * Calculate final damage with headshot multiplier, distance falloff, and armor penetration.
 */
export function calculateHitDamage(params: {
  baseDamage: number;
  penetration: number;
  distanceM: number;
  rangeM: number;
  headshot: boolean;
  targetArmor: number; // 0..100
}): number {
  const falloff =
    params.distanceM <= params.rangeM * 0.35
      ? 1.0
      : clamp(1 - (params.distanceM - params.rangeM * 0.35) / (params.rangeM * 1.4), 0.55, 1.0);
  const armorMitigation = clamp((params.targetArmor / 100) * (1 - params.penetration / 120), 0, 0.55);
  const zoneMult = params.headshot ? 2.4 : 1.0;
  return Math.round(params.baseDamage * falloff * (1 - armorMitigation) * zoneMult);
}

export interface EnemyPolicyInput {
  archetype: EnemyArchetype;
  distanceToPlayer: number;
  hasLineOfSight: boolean;
  alerted: boolean;
  hpRatio: number;
  hasAttackToken: boolean;
  currentState: EnemyState;
  stateTimer: number;
}

export interface EnemyPolicyOutput {
  nextState: EnemyState;
  moveSpeed: number;
  strafeDir: number; // -1 left, 0 none, 1 right
  preferredDist: number;
}

/**
 * Three genuinely distinct enemy AI policies:
 * - assault: advances to mid-range cover, takes disciplined bursts
 * - flanker: fast lateral orbit/flank to catch player from sides
 * - heavy: long-range suppressive hold with telegraphed heavy shots
 */
export function evaluateEnemyPolicy(input: EnemyPolicyInput): EnemyPolicyOutput {
  if (input.hpRatio <= 0) {
    return { nextState: 'ko', moveSpeed: 0, strafeDir: 0, preferredDist: 0 };
  }

  if (!input.alerted) {
    return { nextState: 'patrol', moveSpeed: 1.5, strafeDir: 0, preferredDist: 20 };
  }

  const telegraphDuration = input.archetype === 'heavy' ? 0.65 : input.archetype === 'flanker' ? 0.3 : 0.45;
  const preferredDist =
    input.archetype === 'heavy' ? 28 : input.archetype === 'flanker' ? 11 : 17;

  if (input.currentState === 'telegraph') {
    if (input.stateTimer >= telegraphDuration && input.hasLineOfSight) {
      return {
        nextState: 'attack',
        moveSpeed: input.archetype === 'flanker' ? 2.8 : 0.6,
        strafeDir: input.archetype === 'flanker' ? 1 : 0,
        preferredDist,
      };
    }
    return {
      nextState: 'telegraph',
      moveSpeed: input.archetype === 'flanker' ? 3.2 : 0.3,
      strafeDir: input.archetype === 'flanker' ? 1 : 0,
      preferredDist,
    };
  }

  if (input.currentState === 'attack') {
    if (input.stateTimer >= 0.45 || !input.hasLineOfSight) {
      return {
        nextState: input.archetype === 'flanker' ? 'flank' : 'alert',
        moveSpeed: input.archetype === 'flanker' ? 5.2 : 3.0,
        strafeDir: input.archetype === 'flanker' ? 1 : 0,
        preferredDist,
      };
    }
    return { nextState: 'attack', moveSpeed: 0.4, strafeDir: 0, preferredDist };
  }

  if (input.hasLineOfSight && input.hasAttackToken && input.distanceToPlayer < 48) {
    return {
      nextState: 'telegraph',
      moveSpeed: input.archetype === 'flanker' ? 3.0 : 0.4,
      strafeDir: input.archetype === 'flanker' ? 1 : 0,
      preferredDist,
    };
  }

  if (input.archetype === 'flanker') {
    return { nextState: 'flank', moveSpeed: 5.4, strafeDir: 1, preferredDist };
  }

  if (input.archetype === 'heavy') {
    return {
      nextState: 'alert',
      moveSpeed: input.distanceToPlayer > preferredDist + 4 ? 2.0 : 1.1,
      strafeDir: 0,
      preferredDist,
    };
  }

  return { nextState: 'alert', moveSpeed: 3.4, strafeDir: input.distanceToPlayer < 12 ? -1 : 0, preferredDist };
}

export function applyTourniquet(params: {
  health: number;
  bleeding: boolean;
  tourniquets: number;
}): { health: number; bleeding: boolean; tourniquets: number; used: boolean } {
  if (params.tourniquets <= 0 || (!params.bleeding && params.health >= 98)) {
    return { ...params, used: false };
  }
  return {
    health: clamp(params.health + 42, 0, 100),
    bleeding: false,
    tourniquets: params.tourniquets - 1,
    used: true,
  };
}

export function nextSquadOrder(current: SquadOrder): SquadOrder {
  if (current === 'HÜCUM') return 'QORU';
  if (current === 'QORU') return 'SNAYPER';
  return 'HÜCUM';
}

export function calculateMissionScore(params: {
  kills: number;
  headshots: number;
  hostagesRescued: number;
  camerasDisabled: number;
  doorsBreached: number;
  droneStrikes: number;
  damageTaken: number;
  clearTimeSec: number;
  victory: boolean;
}): number {
  const combat = params.kills * 150 + params.headshots * 100 + params.droneStrikes * 80;
  const tactical = params.hostagesRescued * 400 + params.camerasDisabled * 120 + params.doorsBreached * 75;
  const speedBonus = params.victory ? Math.max(0, Math.round(600 - params.clearTimeSec * 2.5)) : 0;
  const survivalBonus = params.victory ? Math.max(0, Math.round(300 - params.damageTaken * 2)) : 0;
  return Math.max(0, combat + tactical + speedBonus + survivalBonus);
}

export function checkVictoryCondition(params: {
  enemiesRemaining: number;
  hostagesRescued: number;
  hostagesTotal: number;
}): boolean {
  return params.enemiesRemaining <= 0 && params.hostagesRescued >= params.hostagesTotal;
}

export function formatCompassHeading(yawRad: number): number {
  // Three.js camera facing -Z at yaw = 0 -> North (0 deg)
  const deg = ((-yawRad * 180) / Math.PI) % 360;
  return Math.round((deg + 360) % 360);
}

export function getCardinalAz(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'ŞM';
  if (normalized < 67.5) return 'ŞM-ŞQ';
  if (normalized < 112.5) return 'ŞQ';
  if (normalized < 157.5) return 'CN-ŞQ';
  if (normalized < 202.5) return 'CN';
  if (normalized < 247.5) return 'CN-Q';
  if (normalized < 292.5) return 'Q';
  return 'ŞM-Q';
}

export function loadSavedProgress(): SavedProgress {
  const fallback: SavedProgress = {
    bestScore: 0,
    completedTheaters: [],
    loadout: {
      primaryId: DEFAULT_LOADOUT.primaryId,
      sniperId: DEFAULT_LOADOUT.sniperId,
      secondaryId: DEFAULT_LOADOUT.secondaryId,
      attachments: { ...DEFAULT_LOADOUT.attachments },
    },
    preferredNvg: 'green',
    muted: false,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      completedTheaters: Array.isArray(parsed.completedTheaters) ? parsed.completedTheaters : [],
      loadout:
        parsed.loadout && parsed.loadout.attachments
          ? {
              primaryId: parsed.loadout.primaryId || DEFAULT_LOADOUT.primaryId,
              sniperId: parsed.loadout.sniperId || DEFAULT_LOADOUT.sniperId,
              secondaryId: parsed.loadout.secondaryId || DEFAULT_LOADOUT.secondaryId,
              attachments: {
                muzzle: parsed.loadout.attachments.muzzle || DEFAULT_LOADOUT.attachments.muzzle,
                optic: parsed.loadout.attachments.optic || DEFAULT_LOADOUT.attachments.optic,
                grip: parsed.loadout.attachments.grip || DEFAULT_LOADOUT.attachments.grip,
                magazine: parsed.loadout.attachments.magazine || DEFAULT_LOADOUT.attachments.magazine,
              },
            }
          : fallback.loadout,
      preferredNvg: parsed.preferredNvg === 'white' ? 'white' : 'green',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}
