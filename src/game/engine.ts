import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RADIO_MESSAGES } from './data';
import { TacticalAudio } from './audio';
import {
  CharacterRig,
  WeaponViewModel,
  createCaucasianTree,
  createFirstPersonWeapon,
  createFlameTowersSilhouette,
  createHostageModel,
  createLanternPost,
  createOperatorModel,
  createSandCatVehicle,
  createSecurityCameraModel,
} from './models';
import {
  applyTourniquet,
  calculateHitDamage,
  calculateMissionScore,
  checkVictoryCondition,
  clamp,
  computeBallisticOffset,
  computeWeaponStats,
  evaluateEnemyPolicy,
  formatCompassHeading,
  getTheaterById,
  getWeaponById,
  nextSquadOrder,
} from './rules';
import { MaterialTextures, loadMaterialTextures } from './textures';
import {
  EnemyArchetype,
  EnemyState,
  FireMode,
  GameOutcome,
  GameState,
  HudSnapshot,
  NvgMode,
  RadarBlip,
  RunStats,
  SquadOrder,
  TheaterSpec,
  WeaponLoadout,
  WeaponSlot,
} from './types';

interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  mesh?: THREE.Object3D;
  kind: 'wall' | 'cover' | 'door' | 'vehicle';
  active: boolean;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  state: EnemyState;
  stateTimer: number;
  alerted: boolean;
  tagged: boolean;
  fireCooldown: number;
  hitFlashTimer: number;
  patrolOriginX: number;
  patrolOriginZ: number;
  patrolAngle: number;
  koTimer: number;
  strafeSign: number;
  stepPhase: number;
}

interface SquadEntity {
  id: number;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  fireCooldown: number;
  stepPhase: number;
  offsetAngle: number;
}

interface HostageEntity {
  id: number;
  root: THREE.Group;
  beacon: THREE.Mesh;
  x: number;
  z: number;
  rescued: boolean;
}

interface CameraEntity {
  id: number;
  root: THREE.Group;
  led: THREE.Mesh;
  lens: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  alive: boolean;
}

interface DoorEntity {
  id: number;
  mesh: THREE.Mesh;
  collider: AabbCollider;
  x: number;
  z: number;
  breached: boolean;
  openProgress: number;
}

interface BarrelEntity {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  exploded: boolean;
}

interface PooledParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

interface TracerLine {
  mesh: THREE.Mesh;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStateChange: (state: GameState, outcome: GameOutcome, stats?: RunStats) => void;
}

const MAX_PARTICLES = 140;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareGl(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class QalxanGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private viewModelGroup: THREE.Group;
  private isSoftwareGl: boolean;
  private textures: MaterialTextures;
  private audio = new TacticalAudio();

  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;
  private flashlight: THREE.SpotLight;

  // Pooled particles
  private particleMesh: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  // Tracers
  private tracers: TracerLine[] = [];
  private tracerGeo = new THREE.BoxGeometry(0.032, 0.032, 1);

  // Weather points
  private weatherPoints: THREE.Points | null = null;

  // Game state
  private state: GameState = 'title';
  private outcome: GameOutcome = 'none';
  private theater: TheaterSpec = getTheaterById('karabakh-shusha');
  private loadout: WeaponLoadout;
  private bestScore = 0;

  // Player state
  private playerX = 0;
  private playerZ = 22;
  private playerYaw = 0;
  private playerPitch = 0;
  private eyeHeight = 1.68;
  private targetEyeHeight = 1.68;
  private health = 100;
  private ghostHealth = 100;
  private armor = 65;
  private bleeding = false;
  private bleedTimer = 0;
  private tourniquets = 3;
  private healingTimer = 0;
  private stamina = 100;
  private crouching = false;
  private sprinting = false;
  private lean: -1 | 0 | 1 = 0;
  private currentLean = 0;
  private ads = false;
  private adsBlend = 0;
  private nvg: NvgMode = 'off';
  private preferredNvg: 'green' | 'white' = 'green';
  private droneActive = false;
  private droneBattery = 100;
  private droneStrikeCooldown = 0;
  private droneX = 0;
  private droneZ = 0;
  private squadOrder: SquadOrder = 'HÜCUM';

  // Weapon state
  private activeSlot: WeaponSlot = 'primary';
  private fireMode: FireMode = 'AVTO';
  private slotAmmo: Record<WeaponSlot, number> = { primary: 30, sniper: 5, secondary: 15 };
  private slotReserve: Record<WeaponSlot, number> = { primary: 150, sniper: 25, secondary: 60 };
  private weaponModel: WeaponViewModel | null = null;
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 2.0;
  private muzzleFlashTimer = 0;
  private recoilKick = 0;
  private walkBobPhase = 0;
  private footstepAccum = 0;
  private hitMarkerType: 'none' | 'hit' | 'kill' | 'headshot' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private shakeTrauma = 0;
  private hitstopTimer = 0;

  // Entities & Colliders
  private colliders: AabbCollider[] = [];
  private enemies: EnemyEntity[] = [];
  private squad: SquadEntity[] = [];
  private hostages: HostageEntity[] = [];
  private cameras: CameraEntity[] = [];
  private doors: DoorEntity[] = [];
  private barrels: BarrelEntity[] = [];
  private shootableMeshes: THREE.Object3D[] = [];
  private vehiclePositions: { x: number; z: number }[] = [];

  // Metrics & UI messaging
  private score = 0;
  private kills = 0;
  private headshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private hostagesRescued = 0;
  private camerasDisabled = 0;
  private doorsBreached = 0;
  private droneStrikes = 0;
  private damageTaken = 0;
  private elapsedSec = 0;
  private radioMessage: string | null = null;
  private radioTimer = 0;
  private defeatDelay = 0;
  private hudEmitAccum = 0;
  private titleTourTime = 0;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private touchFiring = false;
  private raycaster = new THREE.Raycaster();

  // Loop & lifecycle
  private frameId = 0;
  private lastTimeMs = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialTheaterId: string,
    initialLoadout: WeaponLoadout,
    initialBestScore: number,
    initialMuted: boolean,
    initialNvgPref: 'green' | 'white',
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.theater = getTheaterById(initialTheaterId);
    this.loadout = initialLoadout;
    this.bestScore = initialBestScore;
    this.preferredNvg = initialNvgPref;
    this.audio.setMuted(initialMuted);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio environment map for PBR metals & optics
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 280);
    this.viewModelGroup = new THREE.Group();
    this.camera.add(this.viewModelGroup);
    this.scene.add(this.camera);

    // 3-Point lighting rig (updated per theater)
    this.hemiLight = new THREE.HemisphereLight(0x5c7c9e, 0x2d2822, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xc8d9f0, 1.5);
    this.keyLight.position.set(28, 38, 24);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -45;
    this.keyLight.shadow.camera.right = 45;
    this.keyLight.shadow.camera.top = 45;
    this.keyLight.shadow.camera.bottom = -45;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 120;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xffb56b, 0.55);
    this.rimLight.position.set(-24, 18, -32);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0xffaa44, 0, 12, 2);
    this.muzzleLight.position.set(0.15, -0.08, -0.8);
    this.camera.add(this.muzzleLight);

    this.flashlight = new THREE.SpotLight(0xfff1d6, 1.8, 30, Math.PI / 5.5, 0.55, 1.5);
    this.flashlight.position.set(0.1, -0.1, 0);
    this.flashlight.target.position.set(0, -0.1, -12);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);

    // Pooled instanced particle system
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
        gravity: 9.8,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.textures = loadMaterialTextures(this.renderer);

    this.buildTheaterScene();
    this.rebuildWeaponViewmodel();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTimeMs = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  public getState(): GameState {
    return this.state;
  }

  public setTheater(theaterId: string): void {
    this.theater = getTheaterById(theaterId);
    this.buildTheaterScene();
    this.emitHud();
  }

  public setLoadout(loadout: WeaponLoadout): void {
    this.loadout = loadout;
    this.resetAmmoFromLoadout();
    this.rebuildWeaponViewmodel();
    this.emitHud();
  }

  public setPreferredNvg(pref: 'green' | 'white'): void {
    this.preferredNvg = pref;
    if (this.nvg !== 'off') {
      this.nvg = pref;
    }
    this.applyLightingMode();
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHud();
    return next;
  }

  public startMission(theaterId?: string): void {
    this.audio.unlock();
    if (theaterId) {
      this.theater = getTheaterById(theaterId);
    }
    this.resetMissionVariables();
    this.buildTheaterScene();
    this.rebuildWeaponViewmodel();
    this.state = 'playing';
    this.outcome = 'none';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.mouseDown = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.touchFiring = false;
    this.setRadio(RADIO_MESSAGES.missionStart, 4.2);
    this.callbacks.onStateChange('playing', 'none');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      document.body.dataset.state = 'paused';
      this.keys.clear();
      this.mouseDown = false;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      this.touchFiring = false;
      document.exitPointerLock?.();
      this.callbacks.onStateChange('paused', 'none');
      this.emitHud();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      document.body.dataset.state = 'playing';
      this.lastTimeMs = performance.now();
      this.callbacks.onStateChange('playing', 'none');
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.state = 'title';
    this.outcome = 'none';
    this.droneActive = false;
    this.nvg = 'off';
    document.body.dataset.state = 'title';
    this.keys.clear();
    this.mouseDown = false;
    document.exitPointerLock?.();
    this.applyLightingMode();
    this.callbacks.onStateChange('title', 'none');
    this.emitHud();
  }

  public toggleNvg(): void {
    this.audio.unlock();
    this.nvg = this.nvg === 'off' ? this.preferredNvg : 'off';
    this.audio.playNvgToggle(this.nvg !== 'off');
    this.applyLightingMode();
    this.emitHud();
  }

  public toggleDrone(): void {
    if (this.state !== 'playing') return;
    this.audio.unlock();
    if (!this.droneActive && this.droneBattery > 12) {
      this.droneActive = true;
      this.droneX = this.playerX;
      this.droneZ = this.playerZ - 14;
      this.audio.playRadioChirp();
      this.setRadio(RADIO_MESSAGES.droneReady, 3.5);
    } else {
      this.droneActive = false;
    }
    this.applyLightingMode();
    this.emitHud();
  }

  public triggerDroneStrike(): void {
    if (!this.droneActive || this.droneStrikeCooldown > 0) return;
    this.audio.playExplosion();
    this.droneStrikeCooldown = 8.0;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.72);
    this.spawnExplosion(this.droneX, 0.4, this.droneZ, 26);

    let hitCount = 0;
    for (const enemy of this.enemies) {
      if (enemy.state === 'ko') continue;
      const d = Math.hypot(enemy.x - this.droneX, enemy.z - this.droneZ);
      if (d < 9.5) {
        this.damageEnemy(enemy, 180, false);
        hitCount++;
      }
    }
    // Check explosive barrels
    for (const b of this.barrels) {
      if (!b.exploded && Math.hypot(b.x - this.droneX, b.z - this.droneZ) < 9.5) {
        this.explodeBarrel(b);
      }
    }
    if (hitCount > 0) {
      this.droneStrikes += hitCount;
      this.score += hitCount * 120;
    }
    this.setRadio(RADIO_MESSAGES.droneStrike, 3.2);
    this.emitHud();
  }

  public cycleSquadOrder(): void {
    if (this.state !== 'playing') return;
    this.squadOrder = nextSquadOrder(this.squadOrder);
    this.audio.playRadioChirp();
    const msg =
      this.squadOrder === 'HÜCUM'
        ? RADIO_MESSAGES.squadAssault
        : this.squadOrder === 'QORU'
          ? RADIO_MESSAGES.squadDefend
          : RADIO_MESSAGES.squadSniper;
    this.setRadio(msg, 3.0);
    this.emitHud();
  }

  public triggerTourniquet(): void {
    if (this.state !== 'playing' || this.healingTimer > 0) return;
    if (this.tourniquets <= 0 || (!this.bleeding && this.health >= 98)) return;
    this.healingTimer = 1.1;
    this.audio.playRadioChirp();
    this.emitHud();
  }

  public switchSlot(slot: WeaponSlot): void {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireMode = slot === 'primary' ? 'AVTO' : 'TƏK';
    this.rebuildWeaponViewmodel();
    this.audio.playReload();
    this.emitHud();
  }

  public toggleFireMode(): void {
    if (this.activeSlot === 'primary') {
      this.fireMode = this.fireMode === 'AVTO' ? 'TƏK' : 'AVTO';
      this.audio.playRadioChirp();
      this.emitHud();
    }
  }

  public requestPointerLock(): void {
    if (this.state !== 'playing' || this.droneActive) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag look remains active
    }
  }

  public setVirtualMove(dx: number, dz: number): void {
    this.virtualMoveX = clamp(dx, -1, 1);
    this.virtualMoveZ = clamp(dz, -1, 1);
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.state !== 'playing' || this.droneActive) return;
    const sens = this.ads ? 0.0028 : 0.0048;
    this.playerYaw -= dx * sens;
    this.playerPitch = clamp(this.playerPitch - dy * sens, -1.25, 1.25);
  }

  public setFiring(active: boolean): void {
    if (active) this.audio.unlock();
    this.touchFiring = active;
    if (active && this.state === 'playing') {
      this.firePlayerWeapon();
    }
  }

  public toggleAds(): void {
    if (this.state !== 'playing' || this.droneActive) return;
    this.ads = !this.ads;
    this.emitHud();
  }

  public toggleCrouch(): void {
    if (this.state !== 'playing' || this.droneActive) return;
    this.crouching = !this.crouching;
    this.emitHud();
  }

  public triggerReload(): void {
    if (this.state !== 'playing' || this.droneActive) return;
    this.audio.unlock();
    this.startReload();
  }

  public triggerInteract(): void {
    if (this.state !== 'playing') return;
    this.audio.unlock();
    this.tryInteract();
  }

  private getCurrentWeaponSpec() {
    const id =
      this.activeSlot === 'primary'
        ? this.loadout.primaryId
        : this.activeSlot === 'sniper'
          ? this.loadout.sniperId
          : this.loadout.secondaryId;
    return getWeaponById(id);
  }

  private resetAmmoFromLoadout(): void {
    (['primary', 'sniper', 'secondary'] as WeaponSlot[]).forEach((slot) => {
      const id =
        slot === 'primary'
          ? this.loadout.primaryId
          : slot === 'sniper'
            ? this.loadout.sniperId
            : this.loadout.secondaryId;
      const spec = getWeaponById(id);
      const stats = computeWeaponStats(spec, this.loadout.attachments);
      this.slotAmmo[slot] = stats.magSize;
      this.slotReserve[slot] = spec.reserveMax;
    });
  }

  private resetMissionVariables(): void {
    this.playerX = 0;
    this.playerZ = 24;
    this.playerYaw = 0;
    this.playerPitch = -0.02;
    this.eyeHeight = 1.68;
    this.targetEyeHeight = 1.68;
    this.health = 100;
    this.ghostHealth = 100;
    this.armor = 65;
    this.bleeding = false;
    this.bleedTimer = 0;
    this.tourniquets = 3;
    this.healingTimer = 0;
    this.stamina = 100;
    this.crouching = false;
    this.sprinting = false;
    this.lean = 0;
    this.currentLean = 0;
    this.ads = false;
    this.adsBlend = 0;
    this.nvg = this.theater.timeOfDay === 'night' ? this.preferredNvg : 'off';
    this.droneActive = false;
    this.droneBattery = 100;
    this.droneStrikeCooldown = 0;
    this.squadOrder = 'HÜCUM';
    this.activeSlot = 'primary';
    this.fireMode = 'AVTO';
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.muzzleFlashTimer = 0;
    this.recoilKick = 0;
    this.hitMarkerType = 'none';
    this.hitMarkerTimer = 0;
    this.damageFlash = 0;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.defeatDelay = 0;

    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.hostagesRescued = 0;
    this.camerasDisabled = 0;
    this.doorsBreached = 0;
    this.droneStrikes = 0;
    this.damageTaken = 0;
    this.elapsedSec = 0;

    this.resetAmmoFromLoadout();
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private addBoxCollider(
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    kind: AabbCollider['kind'],
    mesh?: THREE.Object3D
  ): AabbCollider {
    const col: AabbCollider = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      height: h,
      kind,
      mesh,
      active: true,
    };
    this.colliders.push(col);
    return col;
  }

  private buildTheaterScene(): void {
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.dynamicGroup);
    this.colliders = [];
    this.enemies = [];
    this.squad = [];
    this.hostages = [];
    this.cameras = [];
    this.doors = [];
    this.barrels = [];
    this.shootableMeshes = [];
    this.vehiclePositions = [];
    this.tracers = [];

    const t = this.theater;

    // Sky & fog
    this.scene.background = new THREE.Color(t.skyHex);
    this.scene.fog = new THREE.FogExp2(t.fogHex, t.fogDensity);

    this.applyLightingMode();

    // Extended outdoor terrain (never boxed inside a void)
    const outerGroundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.groundTint),
      map: t.theme === 'alpine' ? null : this.textures.terrainMap,
      roughness: 0.92,
      metalness: 0.04,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.04,
    });
    const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = true;
    this.worldGroup.add(outerGround);

    // Courtyard cobblestone paving (offset +0.02 to avoid Z-fighting)
    const courtMat = new THREE.MeshStandardMaterial({
      color: t.theme === 'desert' ? 0xc29e7e : t.theme === 'alpine' ? 0xcad6df : 0xd4d8dc,
      map: this.textures.cobbleMap,
      roughness: t.weather === 'rain' ? 0.36 : 0.72,
      metalness: t.weather === 'rain' ? 0.16 : 0.05,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.025,
    });
    const court = new THREE.Mesh(new THREE.PlaneGeometry(54, 62), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0.0;
    court.receiveShadow = true;
    this.worldGroup.add(court);

    // Subtle organic rain puddles on wet cobblestone
    if (t.weather === 'rain' || t.weather === 'mist') {
      const puddleMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e2c3d,
        roughness: 0.05,
        metalness: 0.62,
        clearcoat: 1.0,
        alphaMap: this.textures.puddleAlpha,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const puddles: [number, number, number][] = [
        [-4.5, 16, 3.6],
        [3.2, 6, 4.1],
        [-7, -4, 3.2],
        [6, -12, 3.8],
        [0, -2, 2.9],
      ];
      for (const [px, pz, r] of puddles) {
        const disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), puddleMat);
        disc.rotation.x = -Math.PI / 2;
        disc.rotation.z = px * 0.7;
        disc.position.set(px, 0.014, pz);
        this.worldGroup.add(disc);
      }
    }

    // Surrounding Caucasus mountain ridge (varied organic silhouettes)
    const peakMat = new THREE.MeshStandardMaterial({
      color: t.theme === 'desert' ? 0x8f6246 : t.theme === 'alpine' ? 0x728496 : 0x26313c,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    });
    const peakGeo = new THREE.DodecahedronGeometry(26, 0);
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const dist = 82 + (i % 3) * 14;
      const m = new THREE.Mesh(peakGeo, peakMat);
      const sx = 1.35 + ((i * 29) % 10) * 0.09;
      const sy = (t.theme === 'industrial' ? 0.55 : 0.95) + ((i * 17) % 10) * 0.08;
      m.scale.set(sx, sy, 0.9 + (i % 2) * 0.25);
      m.position.set(Math.cos(angle) * dist, 10 * sy, Math.sin(angle) * dist);
      m.rotation.set(0.15 * (i % 3), angle * 1.4, 0.12 * ((i % 2) - 0.5));
      this.worldGroup.add(m);
    }

    // Shared Masonry Material (real generated limestone texture!)
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.wallTint),
      map: this.textures.wallMap,
      roughness: 0.86,
      metalness: 0.04,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.035,
    });

    const addWall = (cx: number, cz: number, w: number, h: number, d: number, kind: AabbCollider['kind'] = 'wall') => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      mesh.position.set(cx, h / 2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
      this.shootableMeshes.push(mesh);
      this.addBoxCollider(cx, cz, w, d, h, kind, mesh);
      return mesh;
    };

    // Fortress outer perimeter walls & battlement towers (with open lanes + natural vista)
    // Back (North) landmark fortress wall with central gate archway
    addWall(-14, -26, 20, 7.2, 2.2);
    addWall(14, -26, 20, 7.2, 2.2);
    // Gate lintel
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.6, 2.4), wallMat);
    lintel.position.set(0, 6.2, -26);
    lintel.castShadow = true;
    this.worldGroup.add(lintel);

    // Side fortress towers (tall silhouette landmarks visible on spawn!)
    const towerPositions: [number, number][] = [
      [-23, -25],
      [23, -25],
      [-25, 4],
      [25, 4],
    ];
    for (const [tx, tz] of towerPositions) {
      const tower = addWall(tx, tz, 6.2, 11.5, 6.2);
      tower.position.y = 5.75;
      // Crenellations
      for (let m = -2.2; m <= 2.2; m += 2.2) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 1.1), wallMat);
        merlon.position.set(tx + m, 12.15, tz + 2.5);
        this.worldGroup.add(merlon);
        const merlonBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 1.1), wallMat);
        merlonBack.position.set(tx + m, 12.15, tz - 2.5);
        this.worldGroup.add(merlonBack);
      }
      // Flagpole on front-left tower
      if (tx < 0 && tz < 0) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 6.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.8, roughness: 0.3 })
        );
        pole.position.set(tx, 14.5, tz);
        this.worldGroup.add(pole);
        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 1.9),
          new THREE.MeshStandardMaterial({ map: this.textures.azFlag, side: THREE.DoubleSide, roughness: 0.6 })
        );
        flag.position.set(tx + 1.75, 16.5, tz);
        this.worldGroup.add(flag);
      }
    }

    // Distant iconic Baku Flame Towers in urban theater
    if (t.theme === 'urban') {
      const flames = createFlameTowersSilhouette();
      flames.position.set(16, 0, -68);
      this.worldGroup.add(flames);
    }

    // Flanking walls guiding combat flow into 3 clear tactical lanes (West, Center, East)
    addWall(-25, -10.5, 2.0, 5.2, 23);
    addWall(25, -10.5, 2.0, 5.2, 23);
    addWall(-16, 30, 18, 3.8, 1.8);
    addWall(16, 30, 18, 3.8, 1.8);

    // Interior stone courtyard buildings & choke points
    addWall(-11, 2, 10, 4.2, 2.0); // West courtyard wall
    addWall(11, 2, 10, 4.2, 2.0); // East courtyard wall

    // Safe house room with breachable wooden door (East-North quadrant)
    addWall(15, -11, 8, 4.5, 1.4);
    addWall(11, -16, 1.4, 4.5, 10);
    addWall(19, -16, 1.4, 4.5, 10);
    addWall(13, -21, 5, 4.5, 1.4);
    addWall(18.5, -21, 2.5, 4.5, 1.4);

    // West sniper overlook / ruin block
    addWall(-13, -12, 9, 4.4, 1.6);
    addWall(-17.5, -17, 1.6, 4.4, 10);
    addWall(-8.5, -17, 1.6, 4.4, 6);

    // Breaching doors (F to blast open!)
    this.addBreachDoor(0, -26, 4.6, 3.8);
    this.addBreachDoor(16.6, -21, 2.4, 3.3);
    this.addBreachDoor(-8.5, -13.2, 2.6, 3.3);

    // Tactical stenciled military crate cover clusters (leaving wide clean spawn lane!)
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.crateMap,
      roughness: 0.82,
      metalness: 0.14,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.025,
    });
    const crateCovers: [number, number, number, number, number][] = [
      [-4.2, 14, 2.2, 1.2, 1.3],
      [4.2, 14, 2.2, 1.2, 1.3],
      [-3.5, 5.5, 2.0, 1.1, 1.2],
      [3.8, -4.5, 2.4, 1.3, 1.4],
      [-6.5, -2.5, 1.8, 1.8, 1.6],
      [0, -13, 3.2, 1.2, 1.25],
      [-15, 12, 2.4, 1.4, 1.5],
      [15, 12, 2.4, 1.4, 1.5],
    ];
    for (const [x, z, w, h, d] of crateCovers) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
      crate.position.set(x, h / 2, z);
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.worldGroup.add(crate);
      this.shootableMeshes.push(crate);
      this.addBoxCollider(x, z, w, d, h, 'cover', crate);
    }

    // Explosive red barrels
    const barrelPositions: [number, number][] = [
      [5.8, -6.5],
      [-4.5, -9.5],
      [12.5, -7.2],
    ];
    const barrelGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.22, 12);
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0xa62e29,
      roughness: 0.5,
      metalness: 0.55,
    });
    for (const [bx, bz] of barrelPositions) {
      const bMesh = new THREE.Mesh(barrelGeo, barrelMat);
      bMesh.position.set(bx, 0.61, bz);
      bMesh.castShadow = true;
      bMesh.userData = { barrelIdx: this.barrels.length };
      this.worldGroup.add(bMesh);
      this.shootableMeshes.push(bMesh);
      this.barrels.push({ mesh: bMesh, x: bx, z: bz, exploded: false });
    }

    // SandCat armored vehicles (hero military props!)
    const v1 = createSandCatVehicle(this.textures, this.isSoftwareGl);
    v1.position.set(-10.5, 0, 20);
    v1.rotation.y = 0.42;
    this.worldGroup.add(v1);
    this.addBoxCollider(-10.5, 20, 3.4, 4.8, 2.5, 'vehicle', v1);
    this.vehiclePositions.push({ x: -10.5, z: 20 });

    const v2 = createSandCatVehicle(this.textures, this.isSoftwareGl);
    v2.position.set(11, 0, -5);
    v2.rotation.y = -0.6;
    this.worldGroup.add(v2);
    this.addBoxCollider(11, -5, 3.4, 4.8, 2.5, 'vehicle', v2);
    this.vehiclePositions.push({ x: 11, z: -5 });

    // Lantern posts for atmospheric warm/cool reflections
    const lanternPositions: [number, number][] = [
      [-6.5, 19],
      [6.5, 19],
      [-6.5, -1],
      [6.5, -1],
      [-5.5, -22],
      [5.5, -22],
    ];
    for (const [lx, lz] of lanternPositions) {
      const post = createLanternPost(0xffae52);
      post.position.set(lx, 0, lz);
      this.worldGroup.add(post);
    }

    // Caucasian pine/cypress trees ringing outside courtyard
    const treeColor = t.theme === 'jungle' ? 0x264b2f : t.theme === 'alpine' ? 0x4b6360 : 0x2f4733;
    const treeCount = t.theme === 'desert' ? 6 : t.theme === 'jungle' ? 28 : 18;
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + 0.2;
      const dist = 33 + (i % 4) * 7.5;
      const tree = createCaucasianTree(0.9 + (i % 3) * 0.22, treeColor);
      tree.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      this.worldGroup.add(tree);
    }

    // Weather particles (rain / snow / dust)
    this.buildWeatherParticles(t);

    // Spawn Hostages
    const hostageSpots: [number, number][] = [
      [15, -16],
      [-13, -17],
      [0, -18],
    ];
    for (let i = 0; i < t.hostageCount; i++) {
      const [hx, hz] = hostageSpots[i % hostageSpots.length];
      const hModel = createHostageModel(this.textures);
      hModel.root.position.set(hx, 0, hz);
      this.dynamicGroup.add(hModel.root);
      this.hostages.push({
        id: i,
        root: hModel.root,
        beacon: hModel.beacon,
        x: hx,
        z: hz,
        rescued: false,
      });
    }

    // Spawn Security Cameras (shootable stealth objective!)
    const camSpots: [number, number, number, number][] = [
      [-6.5, 4.1, 1.0, 0.35],
      [6.5, 4.1, 1.0, -0.35],
      [0, 4.8, -24.7, 0],
      [11, 3.8, -10.1, -0.5],
    ];
    for (let i = 0; i < t.cameraCount; i++) {
      const [cx, cy, cz, ry] = camSpots[i % camSpots.length];
      const cam = createSecurityCameraModel();
      cam.root.position.set(cx, cy, cz);
      cam.root.rotation.y = ry;
      cam.lens.userData = { cameraIdx: i };
      cam.root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { cameraIdx: i };
        }
      });
      this.dynamicGroup.add(cam.root);
      this.shootableMeshes.push(cam.root);
      this.cameras.push({
        id: i,
        root: cam.root,
        led: cam.led,
        lens: cam.lens,
        x: cx,
        y: cy,
        z: cz,
        alive: true,
      });
    }

    // Spawn 3 XTQ Squadmates behind & flanking player (+Z is behind player facing -Z)
    const squadOffsets: [number, number, number][] = [
      [-2.8, 26.5, -0.85],
      [2.8, 26.5, 0.85],
      [0, 27.6, 0],
    ];
    for (let i = 0; i < 3; i++) {
      const [sx, sz, off] = squadOffsets[i];
      const rig = createOperatorModel({ isSquad: true, textures: this.textures });
      rig.root.position.set(sx, 0, sz);
      rig.root.rotation.y = Math.PI; // facing -Z north
      this.dynamicGroup.add(rig.root);
      this.squad.push({
        id: i,
        rig,
        x: sx,
        z: sz,
        yaw: Math.PI,
        hp: 100,
        fireCooldown: 0.4 + i * 0.25,
        stepPhase: i * 1.1,
        offsetAngle: off,
      });
    }

    // Spawn Enemy Combatants (3 distinct archetypes!)
    const enemySpots: [number, number, EnemyArchetype][] = [
      [0, 0.5, 'assault'],
      [-8, -6.5, 'flanker'],
      [8, -6.5, 'flanker'],
      [0, -16, 'heavy'],
      [-14, -15, 'assault'],
      [14, -15, 'assault'],
      [-17, -4, 'heavy'],
      [17, -4, 'assault'],
      [-5, -21, 'flanker'],
      [5, -21, 'heavy'],
    ];
    for (let i = 0; i < t.enemyCount; i++) {
      const [ex, ez, archetype] = enemySpots[i % enemySpots.length];
      const rig = createOperatorModel({
        isSquad: false,
        archetype,
        textures: this.textures,
      });
      rig.root.position.set(ex, 0, ez);
      rig.root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData = {
            ...child.userData,
            enemyId: i,
          };
        }
      });
      this.dynamicGroup.add(rig.root);
      this.shootableMeshes.push(rig.body);
      const maxHp = archetype === 'heavy' ? 145 : archetype === 'flanker' ? 75 : 100;
      const armor = archetype === 'heavy' ? 70 : archetype === 'flanker' ? 20 : 40;
      this.enemies.push({
        id: i,
        archetype,
        rig,
        x: ex,
        z: ez,
        yaw: 0,
        hp: maxHp,
        maxHp,
        armor,
        state: 'patrol',
        stateTimer: 0,
        alerted: false,
        tagged: false,
        fireCooldown: 0.6 + Math.random() * 0.8,
        hitFlashTimer: 0,
        patrolOriginX: ex,
        patrolOriginZ: ez,
        patrolAngle: Math.random() * Math.PI * 2,
        koTimer: 0,
        strafeSign: i % 2 === 0 ? 1 : -1,
        stepPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  private addBreachDoor(x: number, z: number, width: number, height: number): void {
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      roughness: 0.82,
      metalness: 0.12,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.28), doorMat);
    mesh.position.set(x, height / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.dynamicGroup.add(mesh);
    const col = this.addBoxCollider(x, z, width, 0.5, height, 'door', mesh);
    this.doors.push({
      id: this.doors.length,
      mesh,
      collider: col,
      x,
      z,
      breached: false,
      openProgress: 0,
    });
  }

  private buildWeatherParticles(t: TheaterSpec): void {
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }
    const count = t.weather === 'sun' ? 120 : 520;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: t.weather === 'snow' ? 0xf1f5f9 : t.weather === 'dust' ? 0xd9be9b : 0x9fb8cf,
      size: t.weather === 'snow' ? 0.22 : t.weather === 'rain' ? 0.14 : 0.18,
      transparent: true,
      opacity: t.weather === 'sun' ? 0.15 : t.weather === 'snow' ? 0.72 : 0.48,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.scene.add(this.weatherPoints);
  }

  private applyLightingMode(): void {
    const t = this.theater;
    if (this.droneActive) {
      this.scene.background = new THREE.Color(0x0d1216);
      this.scene.fog = new THREE.FogExp2(0x11171c, 0.008);
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.9;
      this.hemiLight.intensity = 1.3;
      this.renderer.toneMappingExposure = 1.18;
      return;
    }
    if (this.nvg === 'green') {
      this.scene.background = new THREE.Color(0x092412);
      this.scene.fog = new THREE.FogExp2(0x0d3018, 0.011);
      this.keyLight.color.setHex(0x6fff9a);
      this.keyLight.intensity = 2.3;
      this.hemiLight.color.setHex(0x4dff88);
      this.hemiLight.groundColor.setHex(0x0e331b);
      this.hemiLight.intensity = 1.5;
      this.renderer.toneMappingExposure = 1.25;
      return;
    }
    if (this.nvg === 'white') {
      this.scene.background = new THREE.Color(0x1a2833);
      this.scene.fog = new THREE.FogExp2(0x213240, 0.011);
      this.keyLight.color.setHex(0xc8ecff);
      this.keyLight.intensity = 2.4;
      this.hemiLight.color.setHex(0xb3e5ff);
      this.hemiLight.groundColor.setHex(0x182b3a);
      this.hemiLight.intensity = 1.5;
      this.renderer.toneMappingExposure = 1.28;
      return;
    }
    // Natural theater lighting
    this.scene.background = new THREE.Color(t.skyHex);
    this.scene.fog = new THREE.FogExp2(t.fogHex, t.fogDensity);
    this.keyLight.color.set(t.keyLightHex);
    this.keyLight.intensity = t.keyLightIntensity;
    this.hemiLight.color.set(t.hemiSkyHex);
    this.hemiLight.groundColor.set(t.hemiGroundHex);
    this.hemiLight.intensity = t.hemiIntensity;
    this.renderer.toneMappingExposure = t.timeOfDay === 'night' ? 1.15 : 1.08;
  }

  private rebuildWeaponViewmodel(): void {
    this.clearGroup(this.viewModelGroup);
    const spec = this.getCurrentWeaponSpec();
    const stats = computeWeaponStats(spec, this.loadout.attachments);
    const hasLaser = this.loadout.attachments.grip === 'grip-laser';
    const hasGrip = this.loadout.attachments.grip === 'grip-vert';
    this.weaponModel = createFirstPersonWeapon(spec, stats, hasLaser, hasGrip);
    this.weaponModel.root.position.set(0.24, -0.22, -0.28);
    this.viewModelGroup.add(this.weaponModel.root);
    this.reloadDuration = spec.reloadSec;
  }

  private setRadio(msg: string, duration = 3.2): void {
    this.radioMessage = msg;
    this.radioTimer = duration;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale: number,
    maxLife: number,
    gravity = 9.8
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.color.setHex(colorHex);
    p.scale = scale;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.gravity = gravity;
    this.particleMesh.setColorAt(this.particleCursor === 0 ? MAX_PARTICLES - 1 : this.particleCursor - 1, p.color);
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number, speed = 6): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        x,
        y,
        z,
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.7 + 0.8,
        (Math.random() - 0.5) * speed,
        colorHex,
        0.09 + Math.random() * 0.08,
        0.28 + Math.random() * 0.35
      );
    }
  }

  private spawnExplosion(x: number, y: number, z: number, count: number): void {
    this.spawnBurst(x, y + 0.4, z, Math.floor(count * 0.6), 0xff8c2b, 11);
    this.spawnBurst(x, y + 0.7, z, Math.floor(count * 0.4), 0x4b5563, 7);
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: number): void {
    const dist = from.distanceTo(to);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    _v3.copy(from).lerp(to, 0.5);
    mesh.position.copy(_v3);
    mesh.scale.set(1, 1, Math.min(dist, 40));
    mesh.lookAt(to);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.075 });
  }

  private explodeBarrel(barrel: BarrelEntity): void {
    if (barrel.exploded) return;
    barrel.exploded = true;
    barrel.mesh.visible = false;
    this.audio.playExplosion();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.6);
    this.spawnExplosion(barrel.x, 0.5, barrel.z, 24);
    for (const enemy of this.enemies) {
      if (enemy.state === 'ko') continue;
      const d = Math.hypot(enemy.x - barrel.x, enemy.z - barrel.z);
      if (d < 7.5) {
        this.damageEnemy(enemy, 150, false);
      }
    }
  }

  private firePlayerWeapon(): void {
    if (this.droneActive) {
      this.triggerDroneStrike();
      return;
    }
    if (this.reloading || this.fireCooldown > 0 || this.healingTimer > 0) return;

    const spec = this.getCurrentWeaponSpec();
    const stats = computeWeaponStats(spec, this.loadout.attachments);

    if (this.slotAmmo[this.activeSlot] <= 0) {
      this.startReload();
      return;
    }

    this.slotAmmo[this.activeSlot]--;
    this.shotsFired++;
    this.fireCooldown = 60 / spec.fireRateRpm;
    this.muzzleFlashTimer = 0.055;
    this.recoilKick = Math.min(0.14, this.recoilKick + (stats.recoil / 100) * 0.085);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (spec.slot === 'sniper' ? 0.36 : 0.12));

    // Pitch recoil kick
    this.playerPitch = clamp(
      this.playerPitch + (stats.recoil / 100) * (this.ads ? 0.012 : 0.024),
      -1.25,
      1.25
    );

    this.audio.playGunshot({
      suppressed: stats.suppressed,
      heavy: spec.slot === 'sniper',
    });

    // Alert nearby enemies based on suppressor noise radius
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) < stats.noiseRadius) {
        e.alerted = true;
      }
    }

    // Raycast from camera center with slight ballistic spread
    const spreadRad = ((100 - stats.accuracy) / 100) * (this.ads ? 0.008 : 0.032);
    const dir = new THREE.Vector2(
      (Math.random() - 0.5) * spreadRad,
      (Math.random() - 0.5) * spreadRad
    );
    this.raycaster.setFromCamera(dir, this.camera);
    const hits = this.raycaster.intersectObjects(this.shootableMeshes, true);

    const startPos = _v1;
    if (this.weaponModel) {
      this.weaponModel.muzzleAnchor.getWorldPosition(startPos);
    } else {
      startPos.copy(this.camera.position);
    }

    if (hits.length > 0) {
      const hit = hits[0];
      const dist = hit.distance;
      // Apply ballistic drop offset metadata visually
      const offset = computeBallisticOffset({
        distanceM: dist,
        bulletDrop: spec.bulletDrop,
        windSpeedMps: this.theater.windSpeedMps,
        windAngleRad: (this.theater.windDirDeg * Math.PI) / 180,
      });

      this.spawnTracer(startPos, hit.point, stats.suppressed ? 0xffe4a8 : 0xffbb55);

      const objData = hit.object.userData || {};
      if (typeof objData.enemyId === 'number') {
        const enemy = this.enemies.find((e) => e.id === objData.enemyId);
        if (enemy && enemy.state !== 'ko') {
          const isHeadshot = Boolean(objData.isHead);
          const dmg = calculateHitDamage({
            baseDamage: stats.damage,
            penetration: spec.penetration,
            distanceM: dist + offset.dropY * 0.2,
            rangeM: spec.rangeM,
            headshot: isHeadshot,
            targetArmor: enemy.armor,
          });
          this.shotsHit++;
          this.damageEnemy(enemy, dmg, isHeadshot);
          this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 7, isHeadshot ? 0xff453a : 0x991b1b, 4.5);
        }
      } else if (typeof objData.cameraIdx === 'number') {
        const cam = this.cameras[objData.cameraIdx];
        if (cam && cam.alive) {
          cam.alive = false;
          (cam.led.material as THREE.MeshBasicMaterial).color.setHex(0x1f2937);
          this.camerasDisabled++;
          this.score += 120;
          this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 10, 0xfbbf24, 5);
          this.audio.playHitMarker(true, false);
          this.hitMarkerType = 'hit';
          this.hitMarkerTimer = 0.22;
          this.setRadio(RADIO_MESSAGES.cameraDown, 3.0);
        }
      } else if (typeof objData.barrelIdx === 'number') {
        const barrel = this.barrels[objData.barrelIdx];
        if (barrel && !barrel.exploded) {
          this.explodeBarrel(barrel);
        }
      } else {
        // Wall/stone ricochet sparks & dust
        this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 5, 0xd4cfc4, 3.5);
      }
    } else {
      _v2.copy(this.camera.position).addScaledVector(this.raycaster.ray.direction, 55);
      this.spawnTracer(startPos, _v2, 0xffbb55);
    }

    if (this.slotAmmo[this.activeSlot] <= 0 && this.slotReserve[this.activeSlot] > 0) {
      this.startReload();
    }
    this.emitHud();
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, isHeadshot: boolean): void {
    enemy.hp -= dmg;
    enemy.alerted = true;
    enemy.hitFlashTimer = 0.06;

    // White hit flash
    for (const mat of enemy.rig.hitFlashMats) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.85;
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'ko';
      enemy.koTimer = 0.01;
      if (enemy.rig.telegraphBeam) enemy.rig.telegraphBeam.visible = false;
      enemy.rig.tagMarker.visible = false;
      this.kills++;
      if (isHeadshot) this.headshots++;
      this.score += isHeadshot ? 250 : 150;
      this.hitstopTimer = 0.038;
      this.hitMarkerType = isHeadshot ? 'headshot' : 'kill';
      this.hitMarkerTimer = 0.34;
      this.audio.playHitMarker(true, isHeadshot);
      this.checkMissionOutcome();
    } else {
      this.hitMarkerType = 'hit';
      this.hitMarkerTimer = 0.2;
      this.audio.playHitMarker(false, isHeadshot);
    }
  }

  private startReload(): void {
    if (this.reloading) return;
    const spec = this.getCurrentWeaponSpec();
    const stats = computeWeaponStats(spec, this.loadout.attachments);
    if (this.slotAmmo[this.activeSlot] >= stats.magSize || this.slotReserve[this.activeSlot] <= 0) {
      return;
    }
    this.reloading = true;
    this.reloadTimer = 0;
    this.reloadDuration = spec.reloadSec;
    this.audio.playReload();
    this.emitHud();
  }

  private finishReload(): void {
    const spec = this.getCurrentWeaponSpec();
    const stats = computeWeaponStats(spec, this.loadout.attachments);
    const needed = stats.magSize - this.slotAmmo[this.activeSlot];
    const take = Math.min(needed, this.slotReserve[this.activeSlot]);
    this.slotAmmo[this.activeSlot] += take;
    this.slotReserve[this.activeSlot] -= take;
    this.reloading = false;
    this.reloadTimer = 0;
    this.emitHud();
  }

  private tryInteract(): void {
    if (this.droneActive) {
      this.triggerDroneStrike();
      return;
    }
    // Check breach doors
    for (const door of this.doors) {
      if (door.breached) continue;
      if (Math.hypot(door.x - this.playerX, door.z - this.playerZ) < 4.5) {
        door.breached = true;
        door.collider.active = false;
        this.doorsBreached++;
        this.score += 75;
        this.audio.playExplosion();
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        this.spawnBurst(door.x, 1.5, door.z, 18, 0x8a5d3b, 7);
        this.setRadio(RADIO_MESSAGES.doorBreached, 3.0);
        this.emitHud();
        return;
      }
    }
    // Check hostages
    for (const h of this.hostages) {
      if (h.rescued) continue;
      if (Math.hypot(h.x - this.playerX, h.z - this.playerZ) < 3.8) {
        h.rescued = true;
        h.beacon.visible = false;
        h.root.visible = false;
        this.hostagesRescued++;
        this.score += 400;
        this.audio.playRadioChirp();
        this.setRadio(RADIO_MESSAGES.hostageRescued, 3.5);
        this.checkMissionOutcome();
        this.emitHud();
        return;
      }
    }
  }

  private getInteractPrompt(): string | null {
    if (this.droneActive) {
      return this.droneStrikeCooldown > 0
        ? `Zərbə yüklənir (${this.droneStrikeCooldown.toFixed(1)}s)`
        : 'F / Klik — Bayraktar Dəqiq Zərbə';
    }
    for (const door of this.doors) {
      if (!door.breached && Math.hypot(door.x - this.playerX, door.z - this.playerZ) < 4.5) {
        return 'F — Qapını Dinamik Yar (C4)';
      }
    }
    for (const h of this.hostages) {
      if (!h.rescued && Math.hypot(h.x - this.playerX, h.z - this.playerZ) < 3.8) {
        return 'F — Girovu Azad Et';
      }
    }
    return null;
  }

  private canMoveTo(x: number, z: number, radius = 0.48): boolean {
    if (x < -27 || x > 27 || z < -29 || z > 32) return false;
    for (const col of this.colliders) {
      if (!col.active) continue;
      if (
        x + radius > col.minX &&
        x - radius < col.maxX &&
        z + radius > col.minZ &&
        z - radius < col.maxZ
      ) {
        return false;
      }
    }
    return true;
  }

  private checkMissionOutcome(): void {
    const aliveEnemies = this.enemies.filter((e) => e.state !== 'ko').length;
    if (
      checkVictoryCondition({
        enemiesRemaining: aliveEnemies,
        hostagesRescued: this.hostagesRescued,
        hostagesTotal: this.hostages.length,
      })
    ) {
      this.finishMission('victory');
    }
  }

  private finishMission(outcome: GameOutcome): void {
    if (this.state === 'gameover') return;
    this.outcome = outcome;
    this.state = 'gameover';
    document.body.dataset.state = 'gameover';
    document.exitPointerLock?.();
    this.keys.clear();
    this.mouseDown = false;

    const finalScore = calculateMissionScore({
      kills: this.kills,
      headshots: this.headshots,
      hostagesRescued: this.hostagesRescued,
      camerasDisabled: this.camerasDisabled,
      doorsBreached: this.doorsBreached,
      droneStrikes: this.droneStrikes,
      damageTaken: Math.round(this.damageTaken),
      clearTimeSec: Math.round(this.elapsedSec),
      victory: outcome === 'victory',
    });
    this.score = finalScore;
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
    }

    if (outcome === 'victory') {
      this.audio.playVictory();
      this.setRadio(RADIO_MESSAGES.victory, 4.5);
    } else {
      this.audio.playDefeat();
    }

    const stats: RunStats = {
      score: finalScore,
      bestScore: this.bestScore,
      kills: this.kills,
      headshots: this.headshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      hostagesRescued: this.hostagesRescued,
      hostagesTotal: this.hostages.length,
      camerasDisabled: this.camerasDisabled,
      camerasTotal: this.cameras.length,
      doorsBreached: this.doorsBreached,
      droneStrikes: this.droneStrikes,
      damageTaken: Math.round(this.damageTaken),
      clearTimeSec: Math.round(this.elapsedSec),
      theaterName: this.theater.shortName,
      missionTitle: this.theater.missionTitle,
    };

    this.callbacks.onStateChange('gameover', outcome, stats);
    this.emitHud();
  }

  private stepSimulation(dt: number): void {
    const simDt = this.hitstopTimer > 0 ? 0 : dt;
    if (this.hitstopTimer > 0) this.hitstopTimer -= dt;

    // Decay screen feedback in real dt
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.hitMarkerTimer <= 0) this.hitMarkerType = 'none';
    this.ghostHealth = THREE.MathUtils.damp(this.ghostHealth, this.health, 3.2, dt);

    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) this.radioMessage = null;
    }

    // Animate weather particles
    if (this.weatherPoints) {
      const pos = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const fallSpeed =
        this.theater.weather === 'rain' ? 18 : this.theater.weather === 'snow' ? 2.4 : 0.8;
      const windX = Math.sin((this.theater.windDirDeg * Math.PI) / 180) * this.theater.windSpeedMps * 0.4;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += windX * dt;
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < 0) {
          arr[i + 1] = 22 + Math.random() * 4;
          arr[i] = this.playerX + (Math.random() - 0.5) * 65;
          arr[i + 2] = this.playerZ + (Math.random() - 0.5) * 65;
        }
      }
      pos.needsUpdate = true;
    }

    // Animate pooled particles
    let pDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        pDirty = true;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.scale * (p.life / p.maxLife);
      _scale.set(s, s, s);
      _mat4.compose(p.pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      pDirty = true;
    }
    if (pDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate tracer fade
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Title screen live world camera tour
    if (this.state === 'title') {
      this.titleTourTime += dt;
      const isPortrait = this.camera.aspect < 1;
      const desiredFov = isPortrait ? 78 : 68;
      if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
        this.camera.fov = desiredFov;
        this.camera.updateProjectionMatrix();
      }
      const a = Math.sin(this.titleTourTime * 0.22) * (isPortrait ? 0.24 : 0.42);
      const camZ = isPortrait ? 18 + Math.cos(a) * 3 : 25 + Math.cos(a) * 5;
      this.camera.position.set(Math.sin(a) * (isPortrait ? 8 : 16) + (isPortrait ? 1.5 : 4), (isPortrait ? 4.4 : 6.2) + Math.sin(this.titleTourTime * 0.4) * 0.4, camZ);
      this.camera.lookAt(isPortrait ? 0 : -2, isPortrait ? 1.6 : 3.2, -16);
      this.viewModelGroup.visible = false;
      this.flashlight.intensity = 0;
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    if (this.defeatDelay > 0) {
      this.defeatDelay -= dt;
      if (this.defeatDelay <= 0) {
        this.finishMission('defeat');
      }
      return;
    }

    this.elapsedSec += simDt;
    this.audio.playAmbientPulse(dt, this.enemies.some((e) => e.alerted && e.state !== 'ko'));

    // Drone battery & movement
    this.droneStrikeCooldown = Math.max(0, this.droneStrikeCooldown - simDt);
    if (this.droneActive) {
      this.droneBattery = Math.max(0, this.droneBattery - simDt * 4.5);
      const speed = 18 * simDt;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.droneZ -= speed;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.droneZ += speed;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.droneX -= speed;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.droneX += speed;
      this.droneX += this.virtualMoveX * speed;
      this.droneZ += this.virtualMoveZ * speed;
      this.droneX = clamp(this.droneX, -28, 28);
      this.droneZ = clamp(this.droneZ, -30, 30);

      // Auto-tag enemies under drone feed
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        if (Math.hypot(e.x - this.droneX, e.z - this.droneZ) < 18) {
          e.tagged = true;
          e.rig.tagMarker.visible = true;
        }
      }

      this.camera.position.set(this.droneX, 34, this.droneZ + 4);
      this.camera.lookAt(this.droneX, 0, this.droneZ);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 55, 8, dt);
      this.camera.updateProjectionMatrix();
      this.viewModelGroup.visible = false;
      this.flashlight.intensity = 0;

      if (this.droneBattery <= 0) {
        this.droneActive = false;
        this.applyLightingMode();
      }
      return;
    }

    // Regenerate drone battery when stowed
    this.droneBattery = Math.min(100, this.droneBattery + simDt * 6.0);
    this.viewModelGroup.visible = true;
    this.flashlight.intensity = this.nvg === 'off' ? 1.5 : 0.4;

    // Keyboard turn support (when pointer not locked)
    const turnSpeed = 2.0 * simDt;
    if (this.keys.has('ArrowLeft')) this.playerYaw += turnSpeed;
    if (this.keys.has('ArrowRight')) this.playerYaw -= turnSpeed;

    // Movement input (keyboard + virtual joystick)
    const keyFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keyRight =
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const moveFwd = clamp(keyFwd - this.virtualMoveZ, -1, 1);
    const moveRight = clamp(keyRight + this.virtualMoveX, -1, 1);

    const moving = Math.abs(moveFwd) > 0.06 || Math.abs(moveRight) > 0.06;
    this.sprinting =
      Boolean(this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      moving &&
      !this.crouching &&
      !this.ads &&
      this.stamina > 8;

    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - simDt * 18);
    } else {
      this.stamina = Math.min(100, this.stamina + simDt * 14);
    }

    const weaponStats = computeWeaponStats(this.getCurrentWeaponSpec(), this.loadout.attachments);
    const mobilityMult = 0.72 + (weaponStats.mobility / 100) * 0.35;
    const baseSpeed = this.crouching ? 3.2 : this.sprinting ? 8.2 : this.ads ? 3.8 : 5.6;
    const speed = baseSpeed * mobilityMult;

    if (moving && simDt > 0) {
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);

      let vx = fwdX * moveFwd + rightX * moveRight;
      let vz = fwdZ * moveFwd + rightZ * moveRight;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed * simDt;
      vz = (vz / len) * speed * simDt;

      if (this.canMoveTo(this.playerX + vx, this.playerZ)) this.playerX += vx;
      if (this.canMoveTo(this.playerX, this.playerZ + vz)) this.playerZ += vz;

      this.walkBobPhase += simDt * (this.sprinting ? 12 : 8.5);
      this.footstepAccum += simDt * (this.sprinting ? 2.6 : 1.7);
      if (this.footstepAccum >= 1) {
        this.footstepAccum = 0;
        this.audio.playFootstep(this.sprinting);
      }
    }

    // Crouch & lean damping
    this.targetEyeHeight = this.crouching ? 1.12 : 1.68;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, this.targetEyeHeight, 10, dt);
    this.currentLean = THREE.MathUtils.damp(this.currentLean, this.lean, 10, dt);

    // Camera transform with lean + bob + shake
    const leanRightX = Math.cos(this.playerYaw) * this.currentLean * 0.42;
    const leanRightZ = -Math.sin(this.playerYaw) * this.currentLean * 0.42;
    const bobY = moving ? Math.sin(this.walkBobPhase) * (this.sprinting ? 0.055 : 0.025) : 0;
    const shakeAmt = this.shakeTrauma * this.shakeTrauma;
    const shakeX = (Math.random() - 0.5) * 0.06 * shakeAmt;
    const shakeY = (Math.random() - 0.5) * 0.06 * shakeAmt;

    this.camera.position.set(
      this.playerX + leanRightX,
      this.eyeHeight + bobY,
      this.playerZ + leanRightZ
    );
    _quat.setFromEuler(
      new THREE.Euler(
        this.playerPitch + shakeY,
        this.playerYaw + shakeX,
        -this.currentLean * 0.14,
        'YXZ'
      )
    );
    this.camera.quaternion.copy(_quat);

    // ADS FOV damping (slightly wider base FOV on narrow portrait phones)
    const portraitBoost = this.camera.aspect < 1 ? 10 : 0;
    const targetFov = this.ads
      ? weaponStats.opticType === 'acog' || weaponStats.opticType === 'thermal'
        ? 30 + portraitBoost * 0.4
        : 48 + portraitBoost * 0.5
      : this.sprinting
        ? 73 + portraitBoost
        : 68 + portraitBoost;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
    this.camera.updateProjectionMatrix();
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, this.ads ? 1 : 0, 14, dt);

    // Weapon viewmodel positioning & recoil recovery
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
    if (this.weaponModel) {
      const isPortrait = this.camera.aspect < 1;
      const hipX = isPortrait ? 0.14 : 0.24;
      const hipY = isPortrait ? -0.21 : -0.22;
      const hipZ = isPortrait ? -0.33 : -0.28;
      const adsX = 0;
      const adsY = -0.11;
      const adsZ = -0.2;
      const reloadDrop = this.reloading ? Math.sin(Math.min(1, this.reloadTimer / this.reloadDuration) * Math.PI) * 0.16 : 0;
      this.weaponModel.root.position.set(
        THREE.MathUtils.lerp(hipX, adsX, this.adsBlend),
        THREE.MathUtils.lerp(hipY, adsY, this.adsBlend) - reloadDrop + bobY * 0.35,
        THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend) + this.recoilKick
      );
      this.weaponModel.root.rotation.x = this.recoilKick * 1.4 - reloadDrop * 2.2;
      this.weaponModel.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      this.weaponModel.laserBeam.visible =
        this.loadout.attachments.grip === 'grip-laser' && !this.reloading;
      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        this.muzzleLight.intensity = weaponStats.suppressed ? 0.9 : 3.2;
      } else {
        this.muzzleLight.intensity = 0;
      }
    }

    // Firing & reload timers
    this.fireCooldown = Math.max(0, this.fireCooldown - simDt);
    if (this.reloading) {
      this.reloadTimer += simDt;
      if (this.reloadTimer >= this.reloadDuration) {
        this.finishReload();
      }
    } else if ((this.mouseDown || this.touchFiring) && this.fireMode === 'AVTO') {
      this.firePlayerWeapon();
    }

    // Tourniquet first aid timer
    if (this.healingTimer > 0) {
      this.healingTimer -= simDt;
      if (this.healingTimer <= 0) {
        const res = applyTourniquet({
          health: this.health,
          bleeding: this.bleeding,
          tourniquets: this.tourniquets,
        });
        if (res.used) {
          this.health = res.health;
          this.bleeding = res.bleeding;
          this.tourniquets = res.tourniquets;
          this.setRadio(RADIO_MESSAGES.healingDone, 3.0);
        }
        this.emitHud();
      }
    }

    // Bleed damage tick
    if (this.bleeding) {
      this.bleedTimer += simDt;
      if (this.bleedTimer >= 1.5) {
        this.bleedTimer = 0;
        this.health = Math.max(0, this.health - 2.5);
        this.damageFlash = Math.min(0.6, this.damageFlash + 0.18);
        if (this.health <= 0 && this.defeatDelay <= 0) {
          this.defeatDelay = 0.5;
        }
      }
    }

    // Animate breached doors swinging open
    for (const d of this.doors) {
      if (d.breached && d.openProgress < 1) {
        d.openProgress = Math.min(1, d.openProgress + simDt * 3.8);
        d.mesh.rotation.x = d.openProgress * 1.48;
        d.mesh.position.y = (1 - d.openProgress * 0.72) * 1.65;
      }
    }

    // Rotate hostage beacons & squad markers
    const spin = this.elapsedSec * 2.4;
    for (const h of this.hostages) {
      if (!h.rescued) h.beacon.rotation.y = spin;
    }

    this.stepSquad(simDt);
    this.stepEnemies(simDt, spin);
  }

  private stepSquad(dt: number): void {
    const aliveEnemies = this.enemies.filter((e) => e.state !== 'ko');
    for (const s of this.squad) {
      const targetDist = this.squadOrder === 'SNAYPER' ? 9.5 : this.squadOrder === 'QORU' ? 3.5 : 5.0;
      const desiredX = this.playerX + Math.sin(this.playerYaw + s.offsetAngle) * targetDist;
      const desiredZ = this.playerZ + Math.cos(this.playerYaw + s.offsetAngle) * targetDist;
      const dx = desiredX - s.x;
      const dz = desiredZ - s.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.4 && dt > 0) {
        const move = Math.min(d, 5.2 * dt);
        const nx = s.x + (dx / d) * move;
        const nz = s.z + (dz / d) * move;
        if (this.canMoveTo(nx, s.z, 0.35)) s.x = nx;
        if (this.canMoveTo(s.x, nz, 0.35)) s.z = nz;
        s.stepPhase += dt * 9;
        s.rig.leftLeg.rotation.x = Math.sin(s.stepPhase) * 0.55;
        s.rig.rightLeg.rotation.x = -Math.sin(s.stepPhase) * 0.55;
      } else {
        s.rig.leftLeg.rotation.x = 0;
        s.rig.rightLeg.rotation.x = 0;
      }

      // Engage closest alerted enemy
      let closest: EnemyEntity | null = null;
      let closestDist = this.squadOrder === 'SNAYPER' ? 38 : 26;
      for (const e of aliveEnemies) {
        if (!e.alerted) continue;
        const ed = Math.hypot(e.x - s.x, e.z - s.z);
        if (ed < closestDist) {
          closestDist = ed;
          closest = e;
        }
      }

      if (closest) {
        s.yaw = Math.atan2(closest.x - s.x, closest.z - s.z);
        s.fireCooldown -= dt;
        if (s.fireCooldown <= 0) {
          s.fireCooldown = this.squadOrder === 'SNAYPER' ? 1.8 : 1.05 + Math.random() * 0.4;
          s.rig.muzzlePoint.getWorldPosition(_v1);
          _v2.set(closest.x, 1.25, closest.z);
          this.spawnTracer(_v1, _v2, 0x7dd3fc);
          this.audio.playGunshot({ suppressed: true, heavy: false, enemy: true });
          const sqDmg = this.squadOrder === 'SNAYPER' ? 28 : 14;
          this.damageEnemy(closest, sqDmg, false);
        }
      } else if (d > 1.4) {
        s.yaw = Math.atan2(dx, dz);
      }

      // Prevent squadmates from ever clipping through the player's camera
      const pdx = s.x - this.playerX;
      const pdz = s.z - this.playerZ;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 1.8 && pDist > 0.001) {
        const push = (1.8 - pDist) * 0.5;
        const px = s.x + (pdx / pDist) * push;
        const pz = s.z + (pdz / pDist) * push;
        if (this.canMoveTo(px, s.z, 0.35)) s.x = px;
        if (this.canMoveTo(s.x, pz, 0.35)) s.z = pz;
      }

      s.rig.root.visible = this.droneActive || pDist > 1.15;
      s.rig.root.position.set(s.x, 0, s.z);
      s.rig.root.rotation.y = s.yaw;
      s.rig.tagMarker.rotation.y = this.elapsedSec * 2;
    }
  }

  private stepEnemies(dt: number, spin: number): void {
    // Crowd attack token pool (max 3 simultaneous attackers)
    let tokensUsed = this.enemies.filter((e) => e.state === 'telegraph' || e.state === 'attack').length;
    const maxTokens = 3;

    for (const e of this.enemies) {
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          for (const mat of e.rig.hitFlashMats) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }

      if (e.state === 'ko') {
        if (e.koTimer < 1) {
          e.koTimer = Math.min(1, e.koTimer + dt * 2.8);
          e.rig.body.rotation.x = -e.koTimer * (Math.PI / 2 - 0.12);
          e.rig.body.position.y = -e.koTimer * 0.18;
        }
        continue;
      }

      e.rig.tagMarker.rotation.y = spin;
      const dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      const hasLos = dist < 38;
      if (dist < 22) {
        e.alerted = true;
      }

      const hasToken =
        e.state === 'telegraph' || e.state === 'attack' || (tokensUsed < maxTokens && hasLos && e.alerted);
      const policy = evaluateEnemyPolicy({
        archetype: e.archetype,
        distanceToPlayer: dist,
        hasLineOfSight: hasLos,
        alerted: e.alerted,
        hpRatio: e.hp / e.maxHp,
        hasAttackToken: hasToken,
        currentState: e.state,
        stateTimer: e.stateTimer,
      });

      if (policy.nextState !== e.state) {
        if (policy.nextState === 'telegraph' && e.state !== 'attack') tokensUsed++;
        if (policy.nextState === 'attack' && e.state === 'telegraph') {
          this.fireEnemyWeapon(e);
        }
        e.state = policy.nextState;
        e.stateTimer = 0;
      } else {
        e.stateTimer += dt;
      }

      // Telegraph red laser warning before shot
      if (e.rig.telegraphBeam) {
        e.rig.telegraphBeam.visible = e.state === 'telegraph';
      }

      // Movement logic
      if (e.state === 'patrol') {
        e.patrolAngle += dt * 0.5;
        const tx = e.patrolOriginX + Math.cos(e.patrolAngle) * 3.2;
        const tz = e.patrolOriginZ + Math.sin(e.patrolAngle) * 3.2;
        const pdx = tx - e.x;
        const pdz = tz - e.z;
        const pd = Math.hypot(pdx, pdz) || 1;
        e.x += (pdx / pd) * policy.moveSpeed * dt;
        e.z += (pdz / pd) * policy.moveSpeed * dt;
        e.yaw = Math.atan2(pdx, pdz);
      } else {
        e.yaw = Math.atan2(this.playerX - e.x, this.playerZ - e.z);
        const dirX = (this.playerX - e.x) / (dist || 1);
        const dirZ = (this.playerZ - e.z) / (dist || 1);
        let vx = 0;
        let vz = 0;
        if (dist > policy.preferredDist + 3) {
          vx += dirX;
          vz += dirZ;
        } else if (dist < policy.preferredDist - 3) {
          vx -= dirX;
          vz -= dirZ;
        }
        if (policy.strafeDir !== 0) {
          vx += -dirZ * policy.strafeDir * e.strafeSign * 0.9;
          vz += dirX * policy.strafeDir * e.strafeSign * 0.9;
        }
        const vLen = Math.hypot(vx, vz);
        if (vLen > 0.05 && dt > 0) {
          const step = policy.moveSpeed * dt;
          const nx = e.x + (vx / vLen) * step;
          const nz = e.z + (vz / vLen) * step;
          if (this.canMoveTo(nx, e.z, 0.45)) e.x = nx;
          if (this.canMoveTo(e.x, nz, 0.45)) e.z = nz;
          e.stepPhase += dt * (e.archetype === 'flanker' ? 11 : 7);
          e.rig.leftLeg.rotation.x = Math.sin(e.stepPhase) * 0.55;
          e.rig.rightLeg.rotation.x = -Math.sin(e.stepPhase) * 0.55;
        } else {
          e.rig.leftLeg.rotation.x = 0;
          e.rig.rightLeg.rotation.x = 0;
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;
    }
  }

  private fireEnemyWeapon(enemy: EnemyEntity): void {
    this.audio.playGunshot({
      suppressed: false,
      heavy: enemy.archetype === 'heavy',
      enemy: true,
    });
    enemy.rig.muzzlePoint.getWorldPosition(_v1);
    const missOffset = this.crouching ? 0.55 : 0.35;
    _v2.set(
      this.playerX + (Math.random() - 0.5) * missOffset,
      this.eyeHeight - 0.25,
      this.playerZ + (Math.random() - 0.5) * missOffset
    );
    this.spawnTracer(_v1, _v2, 0xff5a4a);

    // Hit probability scales fairly with distance and player crouching/moving
    const dist = Math.hypot(this.playerX - enemy.x, this.playerZ - enemy.z);
    const hitChance = clamp(0.62 - dist * 0.008 - (this.crouching ? 0.14 : 0), 0.18, 0.65);
    if (Math.random() < hitChance) {
      const rawDmg = enemy.archetype === 'heavy' ? 14 : enemy.archetype === 'flanker' ? 8 : 10;
      const armorAbsorb = this.armor > 0 ? Math.min(this.armor, rawDmg * 0.45) : 0;
      this.armor = Math.max(0, this.armor - armorAbsorb);
      const hpDmg = rawDmg - armorAbsorb * 0.6;
      this.health = Math.max(0, this.health - hpDmg);
      this.damageTaken += hpDmg;
      this.damageFlash = Math.min(0.85, this.damageFlash + 0.42);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
      if (Math.random() < 0.22) {
        this.bleeding = true;
      }
      if (this.health <= 0 && this.defeatDelay <= 0) {
        this.defeatDelay = 0.55;
      }
      this.emitHud();
    }
  }

  private buildRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    const range = 34;
    const cos = Math.cos(this.playerYaw);
    const sin = Math.sin(this.playerYaw);

    const project = (wx: number, wz: number) => {
      const dx = wx - this.playerX;
      const dz = wz - this.playerZ;
      // Rotate into player camera-local space (-Z forward)
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      return {
        x: clamp(rx / range, -0.95, 0.95),
        z: clamp(rz / range, -0.95, 0.95),
      };
    };

    for (const v of this.vehiclePositions) {
      blips.push({ ...project(v.x, v.z), type: 'vehicle' });
    }
    for (const s of this.squad) {
      blips.push({ ...project(s.x, s.z), type: 'squad' });
    }
    for (const h of this.hostages) {
      if (!h.rescued) blips.push({ ...project(h.x, h.z), type: 'hostage' });
    }
    for (const d of this.doors) {
      if (!d.breached) blips.push({ ...project(d.x, d.z), type: 'door' });
    }
    for (const c of this.cameras) {
      if (c.alive) blips.push({ ...project(c.x, c.z), type: 'camera' });
    }
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (e.tagged || e.alerted || Math.hypot(e.x - this.playerX, e.z - this.playerZ) < 18) {
        blips.push({
          ...project(e.x, e.z),
          type: 'enemy',
          tagged: e.tagged,
          alerted: e.alerted,
        });
      }
    }
    return blips;
  }

  private emitHud(): void {
    const spec = this.getCurrentWeaponSpec();
    const stats = computeWeaponStats(spec, this.loadout.attachments);
    const snapshot: HudSnapshot = {
      health: Math.round(this.health),
      ghostHealth: Math.round(this.ghostHealth),
      armor: Math.round(this.armor),
      bleeding: this.bleeding,
      tourniquets: this.tourniquets,
      healingProgress: this.healingTimer > 0 ? clamp(1 - this.healingTimer / 1.1, 0, 1) : 0,
      stamina: Math.round(this.stamina),
      activeSlot: this.activeSlot,
      weaponName: spec.name,
      weaponCaliber: spec.caliber,
      fireMode: this.fireMode,
      ammo: this.slotAmmo[this.activeSlot],
      magSize: stats.magSize,
      reserveAmmo: this.slotReserve[this.activeSlot],
      reloading: this.reloading,
      reloadProgress: this.reloading ? clamp(this.reloadTimer / this.reloadDuration, 0, 1) : 0,
      suppressed: stats.suppressed,
      opticType: stats.opticType,
      ads: this.ads,
      crouching: this.crouching,
      sprinting: this.sprinting,
      lean: this.lean,
      nvg: this.nvg,
      droneActive: this.droneActive,
      droneBattery: Math.round(this.droneBattery),
      droneStrikeCooldown: this.droneStrikeCooldown,
      droneTaggedCount: this.enemies.filter((e) => e.tagged && e.state !== 'ko').length,
      squadOrder: this.squadOrder,
      squadAlive: this.squad.length,
      squadTotal: this.squad.length,
      headingDeg: formatCompassHeading(this.playerYaw),
      enemiesRemaining: this.enemies.filter((e) => e.state !== 'ko').length,
      enemiesTotal: this.enemies.length,
      hostagesRescued: this.hostagesRescued,
      hostagesTotal: this.hostages.length,
      camerasDisabled: this.camerasDisabled,
      camerasTotal: this.cameras.length,
      windSpeedMps: this.theater.windSpeedMps,
      crosshairSpread: this.ads ? 4 : this.sprinting ? 24 : 11 + this.recoilKick * 120,
      hitMarker: this.hitMarkerType,
      interactPrompt: this.getInteractPrompt(),
      radioMessage: this.radioMessage,
      damageFlash: this.damageFlash,
      pointerLocked: this.pointerLocked,
      radarBlips: this.buildRadarBlips(),
      score: Math.round(this.score),
      elapsedSec: Math.round(this.elapsedSec),
      muted: this.audio.isMuted(),
      theaterId: this.theater.id,
      theaterShortName: this.theater.shortName,
      missionTitle: this.theater.missionTitle,
      unit: this.theater.unit,
      weatherLabel: this.theater.weatherLabel,
    };
    this.callbacks.onHudUpdate(snapshot);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1 && this.state === 'playing') {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === 'playing' || this.state === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (this.state === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startMission();
      }
      return;
    }

    if (this.state !== 'playing') return;

    this.keys.add(e.code);

    if (e.repeat) return;

    if (e.code === 'Space') {
      e.preventDefault();
      this.firePlayerWeapon();
    } else if (e.code === 'KeyR') {
      this.startReload();
    } else if (e.code === 'KeyC') {
      this.crouching = !this.crouching;
      this.emitHud();
    } else if (e.code === 'KeyQ') {
      this.lean = this.lean === -1 ? 0 : -1;
      this.emitHud();
    } else if (e.code === 'KeyE') {
      this.lean = this.lean === 1 ? 0 : 1;
      this.emitHud();
    } else if (e.code === 'KeyN') {
      this.toggleNvg();
    } else if (e.code === 'KeyB') {
      this.toggleDrone();
    } else if (e.code === 'KeyF') {
      this.tryInteract();
    } else if (e.code === 'KeyG') {
      this.cycleSquadOrder();
    } else if (e.code === 'KeyT') {
      this.triggerTourniquet();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'KeyV') {
      this.ads = !this.ads;
      this.emitHud();
    } else if (e.code === 'KeyX') {
      this.toggleFireMode();
    } else if (e.code === 'Digit1') {
      this.switchSlot('primary');
    } else if (e.code === 'Digit2') {
      this.switchSlot('sniper');
    } else if (e.code === 'Digit3') {
      this.switchSlot('secondary');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.state !== 'playing') return;
    if ((e.target as HTMLElement)?.closest('button')) return;
    this.audio.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.firePlayerWeapon();
    } else if (e.button === 2) {
      this.ads = true;
      this.emitHud();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDown = false;
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.ads = false;
      this.emitHud();
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.state !== 'playing' || this.droneActive) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      const sens = this.ads ? 0.0014 : 0.0024;
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = clamp(this.playerPitch - e.movementY * sens, -1.25, 1.25);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * 0.0042;
      this.playerPitch = clamp(this.playerPitch - dy * 0.0042, -1.25, 1.25);
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.state === 'playing') e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.mouseDown = false;
    this.isDraggingLook = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.touchFiring = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keys.clear();
      this.mouseDown = false;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      this.touchFiring = false;
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
