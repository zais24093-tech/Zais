import * as THREE from 'three';
import { ComputedWeaponStats, EnemyArchetype, WeaponSpec } from './types';
import { MaterialTextures } from './textures';

/**
 * Contact shadow helper to ground actors and vehicles flush on floorY.
 */
export function createContactShadow(radius: number, shadowDisc: THREE.CanvasTexture): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowDisc,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

/**
 * Composite SandCat Armored Vehicle (hull, hood, sloped windshield, turret ring, 4 wheels, lights, antenna).
 */
export function createSandCatVehicle(textures: MaterialTextures, isSoftwareGl: boolean): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x4b4f3e,
    roughness: 0.72,
    metalness: 0.25,
    bumpMap: textures.stoneBump,
    bumpScale: 0.015,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.42,
    metalness: 0.7,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x203546,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.85,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.92,
    metalness: 0.05,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffd58a,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 4.9), bodyMat);
  chassis.position.set(0, 1.02, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Armored cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.98, 2.95), bodyMat);
  cabin.position.set(0, 1.85, -0.35);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  // Sloped armored hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.48, 1.55), bodyMat);
  hood.position.set(0, 1.48, 1.6);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  group.add(hood);

  // Grille & bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.34, 0.4), trimMat);
  bumper.position.set(0, 0.82, 2.52);
  group.add(bumper);

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 0.12), glassMat);
  windshield.position.set(0, 1.9, 1.12);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  // Side armored glass
  const sideWinGeo = new THREE.BoxGeometry(0.08, 0.42, 1.9);
  [-1.12, 1.12].forEach((x) => {
    const win = new THREE.Mesh(sideWinGeo, glassMat);
    win.position.set(x, 1.95, -0.25);
    group.add(win);
  });

  // Roof turret ring + gun shield
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.28, 12), trimMat);
  turretBase.position.set(0, 2.48, -0.25);
  group.add(turretBase);

  const mgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8), trimMat);
  mgBarrel.rotation.x = Math.PI / 2;
  mgBarrel.position.set(0, 2.75, 0.45);
  group.add(mgBarrel);

  // Headlights
  [-0.78, 0.78].forEach((x) => {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
    light.position.set(x, 1.16, 2.44);
    group.add(light);
  });

  // 4 Heavy armored wheels with hubs
  const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.45, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number, number][] = [
    [-1.18, 0.56, 1.55],
    [1.18, 0.56, 1.55],
    [-1.18, 0.56, -1.45],
    [1.18, 0.56, -1.45],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeo, rubberMat);
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    group.add(wheel);
    const hub = new THREE.Mesh(hubGeo, trimMat);
    hub.position.set(wx, wy, wz);
    group.add(hub);
  }

  // Flag decal on doors
  const flagMat = new THREE.MeshBasicMaterial({ map: textures.azFlag });
  [-1.18, 1.18].forEach((x) => {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), flagMat);
    patch.position.set(x, 1.28, 0.18);
    patch.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(patch);
  });

  // Radio whip antenna
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.9, 6), trimMat);
  ant.position.set(-0.9, 3.25, -1.55);
  group.add(ant);

  group.add(createContactShadow(3.1, textures.shadowDisc));
  return group;
}

/**
 * Composite Humanoid Character builder used for XTQ squadmates & 3 enemy archetypes.
 */
export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gun: THREE.Group;
  hitFlashMats: THREE.MeshStandardMaterial[];
  telegraphBeam?: THREE.Mesh;
  tagMarker: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
}

export function createOperatorModel(options: {
  isSquad: boolean;
  archetype?: EnemyArchetype;
  textures: MaterialTextures;
}): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hitFlashMats: THREE.MeshStandardMaterial[] = [];

  const isHeavy = options.archetype === 'heavy';
  const isFlanker = options.archetype === 'flanker';

  const uniformColor = options.isSquad
    ? 0x7b8970
    : isHeavy
      ? 0x2b2c32
      : isFlanker
        ? 0x513b2d
        : 0x3b3530;
  const vestColor = options.isSquad
    ? 0x333c2e
    : isHeavy
      ? 0x1a1c20
      : isFlanker
        ? 0x2c241e
        : 0x262421;
  const accentColor = options.isSquad ? 0x00b5e2 : isHeavy ? 0xc24136 : isFlanker ? 0xd98a36 : 0xb8523d;

  const uniformMat = new THREE.MeshStandardMaterial({
    color: uniformColor,
    map: options.isSquad ? options.textures.camoMap : null,
    roughness: 0.85,
    metalness: 0.05,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: vestColor,
    roughness: 0.65,
    metalness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb98d70,
    roughness: 0.72,
    metalness: 0.02,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: options.isSquad ? 0x2c3429 : 0x202226,
    roughness: 0.48,
    metalness: 0.3,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1c2024,
    roughness: 0.35,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: options.isSquad ? 0.5 : 0.25,
    roughness: 0.4,
  });

  hitFlashMats.push(uniformMat, vestMat, helmetMat);

  const scale = isHeavy ? 1.12 : isFlanker ? 0.96 : 1.0;
  body.scale.setScalar(scale);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.78, 0.2);
  const leftLeg = new THREE.Mesh(legGeo, uniformMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, uniformMat);
  rightLeg.position.set(0.14, 0.39, 0);
  rightLeg.castShadow = true;
  body.add(leftLeg, rightLeg);

  // Boots
  const bootGeo = new THREE.BoxGeometry(0.19, 0.16, 0.28);
  const bootL = new THREE.Mesh(bootGeo, metalMat);
  bootL.position.set(0, -0.34, 0.04);
  leftLeg.add(bootL);
  const bootR = new THREE.Mesh(bootGeo, metalMat);
  bootR.position.set(0, -0.34, 0.04);
  rightLeg.add(bootR);

  // Torso + tactical plate carrier
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), uniformMat);
  torso.position.set(0, 1.09, 0);
  torso.castShadow = true;
  body.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.48, 0.32), vestMat);
  vest.position.set(0, 1.11, 0.01);
  body.add(vest);

  // Heavy shoulder pauldrons for heavy archetype
  if (isHeavy) {
    const pGeo = new THREE.BoxGeometry(0.2, 0.24, 0.3);
    const pL = new THREE.Mesh(pGeo, vestMat);
    pL.position.set(-0.34, 1.28, 0);
    const pR = new THREE.Mesh(pGeo, vestMat);
    pR.position.set(0.34, 1.28, 0);
    body.add(pL, pR);
  }

  // Head + Helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  head.position.set(0, 1.56, 0);
  head.userData = { isHead: true };
  body.add(head);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.position.set(0, 1.58, 0);
  helmet.userData = { isHead: true };
  body.add(helmet);

  // PVS-31 Night vision mount on XTQ squadmates
  if (options.isSquad) {
    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.08), metalMat);
    nvgMount.position.set(0, 1.66, 0.16);
    body.add(nvgMount);
    const flagPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.08),
      new THREE.MeshBasicMaterial({ map: options.textures.azFlag })
    );
    flagPatch.position.set(0.26, 1.28, 0.04);
    flagPatch.rotation.y = Math.PI / 2;
    body.add(flagPatch);
  }

  // Team / Archetype visor band
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.06), accentMat);
  band.position.set(0, 1.59, 0.145);
  body.add(band);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.14, 0.5, 0.14);
  const armL = new THREE.Mesh(armGeo, uniformMat);
  armL.position.set(-0.31, 1.15, 0.16);
  armL.rotation.x = -0.95;
  armL.rotation.z = -0.22;
  const armR = new THREE.Mesh(armGeo, uniformMat);
  armR.position.set(0.28, 1.15, 0.14);
  armR.rotation.x = -1.05;
  body.add(armL, armR);

  // Weapon held forward
  const gun = new THREE.Group();
  const gunLen = isHeavy ? 0.92 : isFlanker ? 0.52 : 0.72;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, gunLen * 0.58), metalMat);
  gun.add(receiver);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, gunLen * 0.55, 8), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.025, gunLen * 0.45);
  gun.add(barrel);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.08), vestMat);
  mag.position.set(0, -0.1, 0.05);
  mag.rotation.x = 0.2;
  gun.add(mag);
  gun.position.set(0.18, 1.18, 0.36);
  body.add(gun);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.025, gunLen * 0.74);
  gun.add(muzzlePoint);

  // Enemy telegraph laser beam (only visible during windup before shot)
  let telegraphBeam: THREE.Mesh | undefined;
  if (!options.isSquad) {
    const beamGeo = new THREE.CylinderGeometry(0.012, 0.028, 18, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 9);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff3b2f,
      transparent: true,
      opacity: 0.78,
    });
    telegraphBeam = new THREE.Mesh(beamGeo, beamMat);
    telegraphBeam.visible = false;
    telegraphBeam.position.set(0, 0.025, gunLen * 0.74);
    gun.add(telegraphBeam);
  }

  // Overhead tag diamond marker (for Bayraktar drone tagging / squad IFF)
  const tagMat = new THREE.MeshBasicMaterial({
    color: options.isSquad ? 0x38bdf8 : 0xf59e0b,
    transparent: true,
    opacity: options.isSquad ? 0.85 : 0.95,
    depthTest: false,
  });
  const tagMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), tagMat);
  tagMarker.position.set(0, 2.25 * scale, 0);
  tagMarker.renderOrder = 20;
  tagMarker.visible = options.isSquad;
  root.add(tagMarker);

  root.add(createContactShadow(0.68 * scale, options.textures.shadowDisc));

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    gun,
    hitFlashMats,
    telegraphBeam,
    tagMarker,
    muzzlePoint,
  };
}

/**
 * Hostage civilian model (kneeling posture + high-visibility marker).
 */
export function createHostageModel(textures: MaterialTextures): {
  root: THREE.Group;
  beacon: THREE.Mesh;
} {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x36607d, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99f80, roughness: 0.7 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.44), pantsMat);
  base.position.set(0, 0.21, 0);
  base.castShadow = true;
  root.add(base);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.28), coatMat);
  torso.position.set(0, 0.68, 0.04);
  torso.rotation.x = 0.14;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  head.position.set(0, 1.09, 0.08);
  root.add(head);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
    depthTest: false,
  });
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beaconMat);
  beacon.position.set(0, 1.68, 0);
  beacon.renderOrder = 20;
  root.add(beacon);

  root.add(createContactShadow(0.62, textures.shadowDisc));
  return { root, beacon };
}

/**
 * Security CCTV camera that players can shoot out for stealth.
 */
export function createSecurityCameraModel(): {
  root: THREE.Group;
  led: THREE.Mesh;
  lens: THREE.Mesh;
} {
  const root = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d8,
    roughness: 0.4,
    metalness: 0.45,
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.55,
    metalness: 0.7,
  });
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.18), bracketMat);
  root.add(mount);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), bracketMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0, 0.18);
  root.add(arm);

  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.38), housingMat);
  cam.position.set(0, -0.04, 0.34);
  cam.rotation.x = 0.26;
  root.add(cam);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.08, 12),
    bracketMat
  );
  lens.rotation.x = Math.PI / 2 + 0.26;
  lens.position.set(0, -0.09, 0.52);
  root.add(lens);

  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  led.position.set(0.06, 0.01, 0.52);
  root.add(led);

  return { root, led, lens };
}

/**
 * Multi-part cypress/pine tree for Karabakh, Quba, Hirkan forests.
 */
export function createCaucasianTree(scale: number, foliageHex: number): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 3.6, 8), trunkMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers: [number, number, number][] = [
    [2.6, 3.6, 3.6],
    [2.05, 3.3, 5.4],
    [1.45, 2.8, 7.1],
    [0.85, 2.2, 8.6],
  ];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), leafMat);
    cone.position.y = y;
    cone.castShadow = true;
    group.add(cone);
  }
  group.scale.setScalar(scale);
  return group;
}

/**
 * Warm amber lantern post reflecting off wet Shusha / Icherisheher cobblestones.
 */
export function createLanternPost(colorHex = 0xffae52): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x202328,
    roughness: 0.45,
    metalness: 0.8,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.4, 8), ironMat);
  pole.position.y = 2.2;
  pole.castShadow = true;
  group.add(pole);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.55, 8), ironMat);
  base.position.y = 0.275;
  group.add(base);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), ironMat);
  cap.position.y = 4.68;
  group.add(cap);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.24),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  bulb.position.y = 4.42;
  group.add(bulb);

  return group;
}

/**
 * Distant Baku Flame Towers iconic landmark silhouette (used in urban/Baku theater).
 */
export function createFlameTowersSilhouette(): THREE.Group {
  const group = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x162436,
    emissive: 0x1f3652,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.85,
  });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xe87b35 });

  const configs: [number, number, number, number][] = [
    [0, 42, 0, 1.0],
    [-16, 35, -4, 0.82],
    [16, 31, -3, 0.78],
  ];
  for (const [x, h, z, s] of configs) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4 * s, 5.2 * s, h, 6), towerMat);
    tower.position.set(x, h / 2, z);
    tower.rotation.z = x === 0 ? 0.03 : x < 0 ? -0.1 : 0.12;
    group.add(tower);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, h * 0.72, 0.3), stripMat);
    glow.position.set(x, h * 0.52, z + 3.2 * s);
    group.add(glow);
  }
  return group;
}

/**
 * Detailed First-Person Weapon Viewmodel reflecting Gunsmith selection & attachments!
 */
export interface WeaponViewModel {
  root: THREE.Group;
  muzzleFlash: THREE.Mesh;
  laserBeam: THREE.Mesh;
  muzzleAnchor: THREE.Object3D;
}

export function createFirstPersonWeapon(
  weapon: WeaponSpec,
  stats: ComputedWeaponStats,
  hasLaser: boolean,
  hasGrip: boolean
): WeaponViewModel {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: weapon.bodyColor,
    roughness: 0.42,
    metalness: 0.65,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: weapon.accentColor,
    roughness: 0.52,
    metalness: 0.55,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.28,
    metalness: 0.88,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x2f332c,
    roughness: 0.88,
    metalness: 0.05,
  });

  const len = weapon.barrelLength;

  // Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.34), bodyMat);
  receiver.position.set(0, 0, -0.12);
  root.add(receiver);

  // Upper picatinny rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.32), metalMat);
  rail.position.set(0, 0.064, -0.14);
  root.add(rail);

  // Handguard (skip for pistol)
  if (weapon.slot !== 'secondary') {
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.075, len * 0.65),
      accentMat
    );
    guard.position.set(0, 0.005, -0.28 - len * 0.22);
    root.add(guard);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.11, 0.22), accentMat);
    stock.position.set(0, -0.02, 0.15);
    root.add(stock);
  }

  // Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, len, 10), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.25 - len * 0.5);
  root.add(barrel);

  let muzzleZ = -0.25 - len;

  // Suppressor (Qlushitel) with knurled collar
  if (stats.suppressed) {
    const suppLen = weapon.slot === 'sniper' ? 0.24 : 0.18;
    const supp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.023, suppLen, 14),
      metalMat
    );
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 0.02, muzzleZ - suppLen * 0.42);
    root.add(supp);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.032, 12),
      accentMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.02, muzzleZ + 0.01);
    root.add(collar);
    muzzleZ -= suppLen * 0.85;
  } else {
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.05, 8), metalMat);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.02, muzzleZ - 0.02);
    root.add(brake);
  }

  // Magazine
  if (weapon.slot !== 'secondary') {
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, weapon.slot === 'sniper' ? 0.1 : 0.16, 0.068),
      metalMat
    );
    mag.position.set(0, -0.1, -0.17);
    mag.rotation.x = -0.18;
    root.add(mag);
  }

  // Pistol grip & hands
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.058), gloveMat);
  grip.position.set(0, -0.095, -0.01);
  grip.rotation.x = 0.24;
  root.add(grip);

  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.085, 0.13), gloveMat);
  rightHand.position.set(0.008, -0.092, 0.02);
  root.add(rightHand);

  if (weapon.slot !== 'secondary') {
    // Support hand wrapped underneath handguard
    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.058, 0.115), gloveMat);
    leftHand.position.set(-0.012, -0.038, -0.34);
    root.add(leftHand);
  }

  // Vertical foregrip if equipped
  if (hasGrip && weapon.slot !== 'secondary') {
    const vGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 8), metalMat);
    vGrip.position.set(0, -0.08, -0.39);
    root.add(vGrip);
  }

  // Optic attachment (Hollow Holo frame / ACOG / Thermal)
  if (stats.opticType === 'holo') {
    const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.09), metalMat);
    holoBase.position.set(0, 0.076, -0.12);
    root.add(holoBase);
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.072), metalMat);
    leftPost.position.set(-0.024, 0.105, -0.12);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.072), metalMat);
    rightPost.position.set(0.024, 0.105, -0.12);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.072), metalMat);
    topBar.position.set(0, 0.128, -0.12);
    root.add(leftPost, rightPost, topBar);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, 0.038),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    glass.position.set(0, 0.104, -0.12);
    root.add(glass);
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0045, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b30, side: THREE.DoubleSide })
    );
    dot.position.set(0, 0.104, -0.118);
    root.add(dot);
  } else if (stats.opticType === 'acog' || stats.opticType === 'thermal') {
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.19, 12),
      stats.opticType === 'thermal' ? accentMat : metalMat
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.105, -0.12);
    root.add(scope);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.023, 12),
      new THREE.MeshBasicMaterial({
        color: stats.opticType === 'thermal' ? 0xf59e0b : 0x38bdf8,
      })
    );
    lens.position.set(0, 0.105, -0.023);
    root.add(lens);
  }

  // PEQ-15 Tactical Laser beam
  const laserGeo = new THREE.CylinderGeometry(0.0022, 0.0038, 22, 6);
  laserGeo.rotateX(Math.PI / 2);
  laserGeo.translate(0, 0, -11);
  const laserBeam = new THREE.Mesh(
    laserGeo,
    new THREE.MeshBasicMaterial({
      color: 0x38ff7a,
      transparent: true,
      opacity: hasLaser ? 0.35 : 0,
    })
  );
  laserBeam.position.set(0.042, 0.022, -0.32);
  laserBeam.visible = hasLaser;
  root.add(laserBeam);

  // Muzzle anchor & flash star
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.02, muzzleZ - 0.03);
  root.add(muzzleAnchor);

  const flashGeo = new THREE.OctahedronGeometry(stats.suppressed ? 0.04 : 0.095, 0);
  const flashMat = new THREE.MeshBasicMaterial({
    color: stats.suppressed ? 0xffd08a : 0xffaa33,
    transparent: true,
    opacity: 0.9,
  });
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.copy(muzzleAnchor.position);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  return { root, muzzleFlash, laserBeam, muzzleAnchor };
}
