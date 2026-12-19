export type GameState = 'title' | 'playing' | 'paused' | 'gameover';
export type GameOutcome = 'none' | 'victory' | 'defeat';

export type ForceUnit = 'XTQ' | 'DTX' | 'Sərhəd Qoşunları';
export type WeatherType = 'rain' | 'fog' | 'snow' | 'dust' | 'sun' | 'mist';
export type TheaterTheme =
  | 'fortress'
  | 'urban'
  | 'alpine'
  | 'desert'
  | 'jungle'
  | 'industrial'
  | 'canyon';

export type WeaponOrigin = 'MSN' | 'INT';
export type WeaponSlot = 'primary' | 'secondary' | 'sniper';
export type FireMode = 'AVTO' | 'TƏK';

export interface WeaponSpec {
  id: string;
  name: string;
  origin: WeaponOrigin;
  originLabel: string;
  slot: WeaponSlot;
  caliber: string;
  damage: number;
  fireRateRpm: number;
  magSize: number;
  reserveMax: number;
  reloadSec: number;
  recoil: number; // 0..100
  accuracy: number; // 0..100
  mobility: number; // 0..100
  penetration: number; // 0..100
  rangeM: number;
  bulletSpeed: number; // m/s scaled for 3D space
  bulletDrop: number;
  bodyColor: string;
  accentColor: string;
  barrelLength: number;
  description: string;
}

export type AttachmentCategory = 'muzzle' | 'optic' | 'grip' | 'magazine';

export interface AttachmentSpec {
  id: string;
  category: AttachmentCategory;
  name: string;
  damageDelta: number;
  accuracyDelta: number;
  recoilDelta: number; // negative = less recoil (better)
  mobilityDelta: number;
  magBonus: number;
  suppressed?: boolean;
  opticType?: 'iron' | 'holo' | 'acog' | 'thermal';
  description: string;
}

export interface WeaponLoadout {
  primaryId: string;
  sniperId: string;
  secondaryId: string;
  attachments: Record<AttachmentCategory, string>;
}

export interface ComputedWeaponStats {
  damage: number;
  accuracy: number;
  recoil: number;
  mobility: number;
  magSize: number;
  suppressed: boolean;
  opticType: 'iron' | 'holo' | 'acog' | 'thermal';
  noiseRadius: number;
}

export interface TheaterSpec {
  id: string;
  index: number;
  regionName: string;
  shortName: string;
  locations: string;
  unit: ForceUnit;
  missionTitle: string;
  missionType: string;
  weather: WeatherType;
  weatherLabel: string;
  theme: TheaterTheme;
  windSpeedMps: number;
  windDirDeg: number;
  timeOfDay: 'night' | 'twilight' | 'dawn' | 'day';
  threatLevel: 1 | 2 | 3 | 4 | 5;
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  keyLightHex: string;
  keyLightIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  groundTint: string;
  wallTint: string;
  accentHex: string;
  enemyCount: number;
  hostageCount: number;
  cameraCount: number;
  briefing: string;
  keyArt?: string;
}

export type EnemyArchetype = 'assault' | 'flanker' | 'heavy';
export type EnemyState = 'patrol' | 'alert' | 'telegraph' | 'attack' | 'flank' | 'ko';
export type SquadOrder = 'HÜCUM' | 'QORU' | 'SNAYPER';
export type NvgMode = 'off' | 'green' | 'white';

export interface RadarBlip {
  x: number; // relative to player local forward/right (-1..1 normalized)
  z: number;
  type: 'enemy' | 'squad' | 'hostage' | 'objective' | 'door' | 'camera' | 'vehicle';
  tagged?: boolean;
  alerted?: boolean;
}

export interface RunStats {
  score: number;
  bestScore: number;
  kills: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  hostagesRescued: number;
  hostagesTotal: number;
  camerasDisabled: number;
  camerasTotal: number;
  doorsBreached: number;
  droneStrikes: number;
  damageTaken: number;
  clearTimeSec: number;
  theaterName: string;
  missionTitle: string;
}

export interface HudSnapshot {
  health: number;
  ghostHealth: number;
  armor: number;
  bleeding: boolean;
  tourniquets: number;
  healingProgress: number; // 0..1
  stamina: number;
  activeSlot: WeaponSlot;
  weaponName: string;
  weaponCaliber: string;
  fireMode: FireMode;
  ammo: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  suppressed: boolean;
  opticType: 'iron' | 'holo' | 'acog' | 'thermal';
  ads: boolean;
  crouching: boolean;
  sprinting: boolean;
  lean: -1 | 0 | 1;
  nvg: NvgMode;
  droneActive: boolean;
  droneBattery: number;
  droneStrikeCooldown: number;
  droneTaggedCount: number;
  squadOrder: SquadOrder;
  squadAlive: number;
  squadTotal: number;
  headingDeg: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  hostagesRescued: number;
  hostagesTotal: number;
  camerasDisabled: number;
  camerasTotal: number;
  windSpeedMps: number;
  crosshairSpread: number;
  hitMarker: 'none' | 'hit' | 'kill' | 'headshot';
  interactPrompt: string | null;
  radioMessage: string | null;
  damageFlash: number;
  pointerLocked: boolean;
  radarBlips: RadarBlip[];
  score: number;
  elapsedSec: number;
  muted: boolean;
  theaterId: string;
  theaterShortName: string;
  missionTitle: string;
  unit: ForceUnit;
  weatherLabel: string;
}

export interface SavedProgress {
  bestScore: number;
  completedTheaters: string[];
  loadout: WeaponLoadout;
  preferredNvg: 'green' | 'white';
  muted: boolean;
}
