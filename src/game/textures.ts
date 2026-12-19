import * as THREE from 'three';
import { TEXTURE_COBBLESTONE, TEXTURE_TERRAIN, TEXTURE_WALL } from './data';

export interface MaterialTextures {
  wallMap: THREE.Texture;
  cobbleMap: THREE.Texture;
  terrainMap: THREE.Texture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  puddleAlpha: THREE.CanvasTexture;
  camoMap: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  azFlag: THREE.CanvasTexture;
  dispose: () => void;
}

function createProceduralNoiseBump(size = 256, contrast = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const px = (i / 4) % size;
    const py = Math.floor(i / 4 / size);
    const wave =
      Math.sin(px * 0.14) * Math.cos(py * 0.14) * 28 +
      (Math.random() - 0.5) * 60 * contrast;
    const v = Math.max(0, Math.min(255, Math.round(128 + wave)));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createWoodDoorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4f3521';
  ctx.fillRect(0, 0, 256, 512);

  // Planks
  for (let i = 0; i < 6; i++) {
    const x = i * (256 / 6);
    ctx.fillStyle = i % 2 === 0 ? '#5b3c25' : '#4a311e';
    ctx.fillRect(x, 0, 256 / 6 - 2, 512);
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(x + 256 / 6 - 2, 0, 2, 512);
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = 'rgba(20, 10, 4, 0.14)';
      ctx.fillRect(x + Math.random() * 34, Math.random() * 512, 2, 24 + Math.random() * 50);
    }
  }
  // Iron straps
  ctx.fillStyle = '#24272b';
  ctx.fillRect(0, 90, 256, 22);
  ctx.fillRect(0, 390, 256, 22);
  ctx.fillStyle = '#6a727a';
  for (let r = 18; r < 256; r += 44) {
    ctx.beginPath();
    ctx.arc(r, 101, 4, 0, Math.PI * 2);
    ctx.arc(r, 401, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMulticamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3b4235';
  ctx.fillRect(0, 0, 256, 256);
  const colors = ['#2c3328', '#565942', '#6e654d', '#232820', '#484d3a'];
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 8 + Math.random() * 28;
    const h = 6 + Math.random() * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createAzFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  // Blue, Red, Green horizontal tricolor
  ctx.fillStyle = '#00b5e2';
  ctx.fillRect(0, 0, 128, 24);
  ctx.fillStyle = '#ef3340';
  ctx.fillRect(0, 24, 128, 24);
  ctx.fillStyle = '#509e2f';
  ctx.fillRect(0, 48, 128, 24);
  // White crescent & 8-pointed star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(58, 36, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef3340';
  ctx.beginPath();
  ctx.arc(61, 36, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const cx = 71;
  const cy = 36;
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 5.2 : 2.3;
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMilitaryCrateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  // Olive-drab painted military wood base
  ctx.fillStyle = '#4e4b39';
  ctx.fillRect(0, 0, 256, 256);
  // Horizontal planks
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#55513d' : '#4a4735';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#2d2b20';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  // Diagonal brace & recessed frame
  ctx.strokeStyle = '#2b291e';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  ctx.strokeStyle = '#3b3828';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(16, 240);
  ctx.lineTo(240, 16);
  ctx.stroke();
  // Corner iron brackets + rivets
  ctx.fillStyle = '#222529';
  [[0, 0], [218, 0], [0, 218], [218, 218]].forEach(([x, y]) => {
    ctx.fillRect(x, y, 38, 12);
    ctx.fillRect(x, y, 12, 38);
  });
  // Stencil mark
  ctx.fillStyle = 'rgba(218, 200, 152, 0.45)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('XTQ-545', 86, 134);
  ctx.fillRect(78, 144, 100, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPuddleAlphaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const lobes: [number, number, number][] = [
    [128, 128, 92],
    [98, 118, 66],
    [156, 136, 70],
    [124, 158, 58],
  ];
  for (const [cx, cy, r] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFallbackTexture(baseHex: string, mortarHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      const off = (y % 2) * 32;
      ctx.fillStyle = baseHex;
      ctx.fillRect((x * 64 + off) % 256 + 2, y * 32 + 2, 60, 28);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function loadMaterialTextures(renderer: THREE.WebGLRenderer): MaterialTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();

  const configure = (tex: THREE.Texture, rx: number, ry: number): THREE.Texture => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  const wallFallback = createFallbackTexture('#9a9284', '#504b43');
  const cobbleFallback = createFallbackTexture('#4b4f54', '#2a2d30');
  const terrainFallback = createFallbackTexture('#4c5244', '#33362f');

  const wallMap = loader.load(
    TEXTURE_WALL,
    (t) => configure(t, 2, 1),
    undefined,
    () => {}
  );
  configure(wallMap, 2, 1);

  const cobbleMap = loader.load(
    TEXTURE_COBBLESTONE,
    (t) => configure(t, 12, 12),
    undefined,
    () => {}
  );
  configure(cobbleMap, 12, 12);

  const terrainMap = loader.load(
    TEXTURE_TERRAIN,
    (t) => configure(t, 22, 22),
    undefined,
    () => {}
  );
  configure(terrainMap, 22, 22);

  const stoneBump = createProceduralNoiseBump(256, 1.1);
  stoneBump.repeat.set(3, 3);
  const woodMap = createWoodDoorTexture();
  woodMap.anisotropy = maxAniso;
  const crateMap = createMilitaryCrateTexture();
  crateMap.anisotropy = maxAniso;
  const puddleAlpha = createPuddleAlphaTexture();
  const camoMap = createMulticamTexture();
  const shadowDisc = createContactShadowTexture();
  const azFlag = createAzFlagTexture();

  return {
    wallMap,
    cobbleMap,
    terrainMap,
    stoneBump,
    woodMap,
    crateMap,
    puddleAlpha,
    camoMap,
    shadowDisc,
    azFlag,
    dispose: () => {
      wallMap.dispose();
      cobbleMap.dispose();
      terrainMap.dispose();
      wallFallback.dispose();
      cobbleFallback.dispose();
      terrainFallback.dispose();
      stoneBump.dispose();
      woodMap.dispose();
      crateMap.dispose();
      puddleAlpha.dispose();
      camoMap.dispose();
      shadowDisc.dispose();
      azFlag.dispose();
    },
  };
}
