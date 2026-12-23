import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getSkinDef } from './characters';
import type { AnimationClipName, CharacterId, HoverboardDef, PetDef } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hairGroup?: THREE.Group;
  scarfGroup?: THREE.Group;
  hoverboardMount: THREE.Group;
  shieldMesh: THREE.Mesh;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationAction>;
  activeClipName: string;
}

class GltfRegistryManager {
  private loader = new GLTFLoader();
  private customUrls = new Map<string, string>();
  private cachedTemplates = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  public getCustomUrl(key: string): string | undefined {
    return this.customUrls.get(key);
  }

  public hasCustomModel(key: string): boolean {
    return this.cachedTemplates.has(key);
  }

  public getCustomModelKeys(): string[] {
    return Array.from(this.cachedTemplates.keys());
  }

  public async registerCustomFile(key: string, file: File): Promise<{ ok: boolean; error?: string; animations: string[] }> {
    const prevUrl = this.customUrls.get(key);
    const objectUrl = URL.createObjectURL(file);
    try {
      const gltf = await this.loader.loadAsync(objectUrl);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      box.getSize(size);
      const targetHeight = key === 'coin' ? 0.85 : key === 'train' ? 2.8 : key === 'bus' ? 2.4 : key === 'barrier' ? 1.15 : 1.95;
      const scale = size.y > 0.01 ? targetHeight / size.y : 1;
      gltf.scene.scale.multiplyScalar(scale);

      const scaledBox = new THREE.Box3().setFromObject(gltf.scene);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      gltf.scene.position.set(-center.x, -scaledBox.min.y, -center.z);
      gltf.scene.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      if (prevUrl) URL.revokeObjectURL(prevUrl);
      this.customUrls.set(key, objectUrl);
      this.cachedTemplates.set(key, { scene: gltf.scene, animations: gltf.animations || [] });
      this.notify();
      return { ok: true, animations: (gltf.animations || []).map((a) => a.name) };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membaca file GLB/GLTF.',
        animations: [],
      };
    }
  }

  public clearCustomModel(key: string) {
    const prev = this.customUrls.get(key);
    if (prev) URL.revokeObjectURL(prev);
    this.customUrls.delete(key);
    this.cachedTemplates.delete(key);
    this.notify();
  }

  public cloneCustomTemplate(key: string): { scene: THREE.Group; animations: THREE.AnimationClip[] } | null {
    const tpl = this.cachedTemplates.get(key);
    if (!tpl) return null;
    return {
      scene: tpl.scene.clone(true),
      animations: tpl.animations,
    };
  }
}

export const gltfRegistry = new GltfRegistryManager();

function makeMat(color: string, roughness = 0.42, metalness = 0.18, emissiveHex?: string, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    emissive: emissiveHex ? new THREE.Color(emissiveHex) : new THREE.Color('#000000'),
    emissiveIntensity,
  });
}

let cachedFictorBackTex: THREE.CanvasTexture | null = null;
function getFictorBackTexture(): THREE.CanvasTexture {
  if (cachedFictorBackTex) return cachedFictorBackTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#121216';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle leather stitch border
    ctx.strokeStyle = '#2A2A34';
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, 468, 468);

    // Red & green signature racing stripes
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(34, 150, 444, 24);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(34, 180, 444, 22);

    ctx.fillStyle = '#E11D48';
    ctx.fillRect(34, 342, 444, 20);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(34, 368, 444, 18);

    // Bold "FICTOR" back emblem
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '900 108px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FICTOR', 256, 272);

    // Subtle purple-red under-glow accent line
    const grad = ctx.createLinearGradient(96, 326, 416, 326);
    grad.addColorStop(0, '#9333EA');
    grad.addColorStop(1, '#EF4444');
    ctx.fillStyle = grad;
    ctx.fillRect(96, 316, 320, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFictorBackTex = tex;
  return tex;
}

let cachedFictorRobloxFaceTex: THREE.CanvasTexture | null = null;
function getFictorRobloxFaceTexture(): THREE.CanvasTexture {
  if (cachedFictorRobloxFaceTex) return cachedFictorRobloxFaceTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm stylized skin tone matching Roblox avatar head
    ctx.fillStyle = '#F2C7A0';
    ctx.fillRect(0, 0, 512, 512);

    // Sharp confident eyebrows
    ctx.strokeStyle = '#4C1D95';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(126, 174);
    ctx.lineTo(220, 194);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(386, 174);
    ctx.lineTo(292, 194);
    ctx.stroke();

    // Cool Roblox oval eyes with glint
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(176, 232, 24, 34, 0, 0, Math.PI * 2);
    ctx.ellipse(336, 232, 24, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(168, 218, 8, 0, Math.PI * 2);
    ctx.arc(328, 218, 8, 0, Math.PI * 2);
    ctx.fill();

    // Confident cool half-smirk
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(196, 336);
    ctx.quadraticCurveTo(272, 370, 334, 308);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFictorRobloxFaceTex = tex;
  return tex;
}

function buildFictorParts(
  bodyPivot: THREE.Group,
  primaryHex: string,
  jeansHex: string,
  hairAccentHex: string,
  isGhost: boolean
): {
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hairGroup: THREE.Group;
} {
  const mat = (hex: string, rough = 0.34, metal = 0.08, emissive?: string, eInt = 0) => {
    const m = makeMat(hex, rough, metal, emissive, eInt);
    if (isGhost) {
      m.transparent = true;
      m.opacity = 0.42;
      m.emissive = new THREE.Color('#38BDF8');
      m.emissiveIntensity = 0.55;
    }
    return m;
  };

  // Classic Roblox ABS-meets-streetwear material finish
  const jacketMat = mat(primaryHex, 0.34, 0.14);
  const collarMat = mat('#1E1E26', 0.42, 0.08);
  const redStripeMat = mat('#E11D48', 0.3, 0.1, '#E11D48', isGhost ? 0.5 : 0.16);
  const greenStripeMat = mat('#10B981', 0.3, 0.1, '#10B981', isGhost ? 0.5 : 0.16);
  const jeansMat = mat(jeansHex, 0.46, 0.04);
  const ripEdgeMat = mat('#E2E8F0', 0.65, 0.0);
  const skinMat = mat('#F2C7A0', 0.3, 0.02);
  const silverMat = mat('#E2E8F0', 0.16, 0.92);
  const bootMat = mat('#111827', 0.36, 0.18);
  const whiteMat = mat('#F8FAFC', 0.32, 0.04);
  const hairPurpleMat = mat('#7E22CE', 0.34, 0.12, '#9333EA', isGhost ? 0.5 : 0.18);
  const hairRedMat = mat(hairAccentHex === '#9333EA' ? '#E11D48' : hairAccentHex, 0.32, 0.15, '#EF4444', isGhost ? 0.5 : 0.2);

  // ---- BLOCKY ROBLOX LEGS (Ripped Jeans + Chunky Combat Boots) ----
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.185, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.185, 0.78, 0);

  const legGeo = new THREE.BoxGeometry(0.34, 0.6, 0.36);
  [leftLeg, rightLeg].forEach((leg, idx) => {
    const pant = new THREE.Mesh(legGeo, jeansMat);
    pant.position.y = -0.3;
    pant.castShadow = !isGhost;
    leg.add(pant);

    // Classic blocky ripped-knee detail on front face (+Z)
    const ripY = idx === 0 ? -0.26 : -0.32;
    const ripSkin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.03), skinMat);
    ripSkin.position.set(0, ripY, 0.176);
    const ripTop = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.024, 0.036), ripEdgeMat);
    ripTop.position.set(0, ripY + 0.05, 0.178);
    const ripBot = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.024, 0.036), ripEdgeMat);
    ripBot.position.set(0, ripY - 0.05, 0.178);
    leg.add(ripSkin, ripTop, ripBot);

    // Folded frayed denim cuff + Chunky Blocky Combat Boot
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.065, 0.375), ripEdgeMat);
    cuff.position.y = -0.57;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.16, 0.43), bootMat);
    boot.position.set(0, -0.68, 0.03);
    boot.castShadow = !isGhost;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.035, 0.06), silverMat);
    buckle.position.set(0, -0.62, 0.16);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.045, 0.44), whiteMat);
    sole.position.set(0, -0.76, 0.03);
    leg.add(cuff, boot, buckle, sole);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // ---- BLOCKY ROBLOX TORSO (Black FICTOR Bomber Jacket + Red/Green Stripes + Chain) ----
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 0.38), jacketMat);
  torso.position.y = 1.14;
  torso.castShadow = !isGhost;
  bodyPivot.add(torso);

  // Belt & Chrome Buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.755, 0.07, 0.395), bootMat);
  belt.position.set(0, 0.82, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.04), silverMat);
  beltBuckle.position.set(0, 0.82, 0.2);
  bodyPivot.add(belt, beltBuckle);

  // Signature hip wallet chain (TubeGeometry)
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, 0.83, 0.19),
    new THREE.Vector3(0.39, 0.68, 0.14),
    new THREE.Vector3(0.41, 0.65, 0.0),
    new THREE.Vector3(0.37, 0.7, -0.14),
    new THREE.Vector3(0.24, 0.83, -0.19),
  ]);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 16, 0.018, 6, false), silverMat));

  // Front racing stripes, inner zipper & silver pendant
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.68, 0.03), silverMat);
  zip.position.set(0, 1.15, 0.185);
  const stripeRed = new THREE.Mesh(new THREE.BoxGeometry(0.758, 0.065, 0.4), redStripeMat);
  stripeRed.position.set(0, 1.29, 0);
  const stripeGreen = new THREE.Mesh(new THREE.BoxGeometry(0.758, 0.055, 0.4), greenStripeMat);
  stripeGreen.position.set(0, 1.22, 0);
  const neckChain = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 18), silverMat);
  neckChain.rotation.x = Math.PI / 2.6;
  neckChain.position.set(0, 1.44, 0.12);
  const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.035), silverMat);
  pendant.position.set(0, 1.32, 0.21);
  pendant.rotation.z = Math.PI / 4;
  bodyPivot.add(zip, stripeRed, stripeGreen, neckChain, pendant);

  // Back "FICTOR" embroidered graphic panel (reads left-to-right from behind!)
  const backPanelMat = new THREE.MeshStandardMaterial({
    map: getFictorBackTexture(),
    roughness: 0.42,
    metalness: 0.12,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.64), backPanelMat);
  backPanel.rotation.y = Math.PI;
  backPanel.position.set(0, 1.14, -0.198);
  bodyPivot.add(backPanel);

  // ---- BLOCKY ROBLOX ARMS (Red/Green Sleeve Stripes + Hands) ----
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.54, 1.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.54, 1.44, 0);

  const sleeveGeo = new THREE.BoxGeometry(0.32, 0.48, 0.34);
  const handGeo = new THREE.BoxGeometry(0.31, 0.22, 0.33);
  [leftArm, rightArm].forEach((arm) => {
    const sleeve = new THREE.Mesh(sleeveGeo, jacketMat);
    sleeve.position.y = -0.19;
    sleeve.castShadow = !isGhost;
    const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.06, 0.355), redStripeMat);
    bandR.position.y = -0.18;
    const bandG = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.055, 0.355), greenStripeMat);
    bandG.position.y = -0.25;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.05, 0.35), collarMat);
    cuff.position.y = -0.41;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.54;
    hand.castShadow = !isGhost;
    arm.add(sleeve, bandR, bandG, cuff, hand);
  });
  bodyPivot.add(leftArm, rightArm);

  // ---- BLOCKY ROBLOX HEAD + SWAYING PURPLE-RED SPIKY HAIR ----
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);

  const neckStud = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), skinMat);
  neckStud.position.y = -0.26;
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.44, 20), skinMat);
  headMesh.castShadow = !isGhost;
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), skinMat);
  topCap.scale.set(1, 0.32, 1);
  topCap.position.y = 0.22;
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), skinMat);
  botCap.scale.set(1, 0.28, 1);
  botCap.position.y = -0.22;
  head.add(neckStud, headMesh, topCap, botCap);

  // Cool Fictor smirk face decal on front (+Z)
  const faceMat = new THREE.MeshBasicMaterial({
    map: getFictorRobloxFaceTexture(),
    transparent: isGhost,
    opacity: isGhost ? 0.55 : 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  head.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.278, 0.278, 0.4, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      faceMat
    )
  );

  // Dedicated swaying hair group pivoted at top/back of skull so locks bounce & trail!
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.2, -0.02);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.56), hairPurpleMat);
  hairCrown.position.set(0, 0.06, -0.02);
  hairCrown.castShadow = !isGhost;
  const hairBackFlow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.22), hairPurpleMat);
  hairBackFlow.position.set(0, -0.08, -0.22);
  hairBackFlow.rotation.x = 0.16;
  hairGroup.add(hairCrown, hairBackFlow);

  // Stylized blocky + spiked two-tone purple-red anime/Roblox hair locks
  const lockDefs: Array<[number, number, number, number, number, number, boolean]> = [
    [0, 0.22, 0.16, -0.45, 0, 0, true],
    [-0.18, 0.19, 0.16, -0.35, 0, 0.32, true],
    [0.18, 0.19, 0.14, -0.38, 0, -0.32, false],
    [-0.28, 0.08, -0.02, -0.15, 0, 0.68, false],
    [0.28, 0.08, -0.02, -0.15, 0, -0.68, true],
    [0, 0.16, -0.2, -0.82, 0, 0, true],
    [-0.15, 0.12, -0.24, -0.95, 0, 0.25, false],
    [0.15, 0.12, -0.24, -0.95, 0, -0.25, true],
    // Long flowing back tips that visibly sway
    [-0.12, -0.22, -0.3, -1.35, 0, 0.18, true],
    [0.12, -0.22, -0.3, -1.35, 0, -0.18, false],
  ];
  const spikeGeo = new THREE.ConeGeometry(0.11, 0.32, 6);
  for (const [sx, sy, sz, rx, ry, rz, isRed] of lockDefs) {
    const sp = new THREE.Mesh(spikeGeo, isRed ? hairRedMat : hairPurpleMat);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, ry, rz);
    sp.castShadow = !isGhost;
    hairGroup.add(sp);
  }

  head.add(hairGroup);
  bodyPivot.add(head);
  return { head, leftArm, rightArm, leftLeg, rightLeg, hairGroup };
}

let cachedToonGradient: THREE.DataTexture | null = null;
function getToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  // Crisp 3-step cel-shading ramp: shadow -> mid -> lit
  const data = new Uint8Array([
    115, 115, 115, 255,
    195, 195, 195, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

const cachedAnimeFaceTexMap = new Map<string, THREE.CanvasTexture>();
function getAnimeFaceTexture(eyeAccentHex: string): THREE.CanvasTexture {
  const cached = cachedAnimeFaceTexMap.get(eyeAccentHex);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm porcelain anime skin base
    ctx.fillStyle = '#FFE4D1';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cheek blush
    ctx.fillStyle = 'rgba(251, 113, 133, 0.28)';
    ctx.beginPath();
    ctx.ellipse(128, 326, 44, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(384, 326, 44, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw expressive large anime eye pair
    const drawEye = (cx: number, flip: number) => {
      // Sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(cx, 256, 58, 66, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris vertical gradient
      const grad = ctx.createLinearGradient(cx, 195, cx, 320);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.45, eyeAccentHex);
      grad.addColorStop(1, '#F8FAFC');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, 260, 42, 54, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep pupil
      ctx.fillStyle = '#0B1120';
      ctx.beginPath();
      ctx.ellipse(cx, 258, 22, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp anime specular catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(cx - 16 * flip, 228, 14, 17, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 18 * flip, 286, 8, 0, Math.PI * 2);
      ctx.fill();

      // Thick stylized upper eyelash arc
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 60, 226);
      ctx.quadraticCurveTo(cx, 176, cx + 62, 224);
      ctx.stroke();

      // Determined angled eyebrow
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 56, flip > 0 ? 156 : 166);
      ctx.quadraticCurveTo(cx, 146, cx + 56, flip > 0 ? 168 : 156);
      ctx.stroke();
    };

    drawEye(164, 1);
    drawEye(348, -1);

    // Minimalist anime nose dot & confident smirk
    ctx.fillStyle = 'rgba(180, 108, 86, 0.55)';
    ctx.beginPath();
    ctx.moveTo(256, 314);
    ctx.lineTo(248, 330);
    ctx.lineTo(260, 332);
    ctx.fill();

    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(218, 376);
    ctx.quadraticCurveTo(258, 396, 298, 368);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedAnimeFaceTexMap.set(eyeAccentHex, tex);
  return tex;
}

let cachedRobloxFaceTex: THREE.CanvasTexture | null = null;
function getRobloxFaceTexture(): THREE.CanvasTexture {
  if (cachedRobloxFaceTex) return cachedRobloxFaceTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Classic bright yellow Roblox head base
    ctx.fillStyle = '#F5CD30';
    ctx.fillRect(0, 0, 512, 512);

    // Classic bold vertical oval eyes
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(178, 224, 24, 34, 0, 0, Math.PI * 2);
    ctx.ellipse(334, 224, 24, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle white eye glint
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(170, 212, 7, 0, Math.PI * 2);
    ctx.arc(326, 212, 7, 0, Math.PI * 2);
    ctx.fill();

    // Classic wide cheerful smile
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(256, 250, 96, 0.24 * Math.PI, 0.76 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRobloxFaceTex = tex;
  return tex;
}

function addOutlineShell(mesh: THREE.Mesh, thickness = 1.06, isGhost = false) {
  if (isGhost) return;
  const outlineMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#090D16'),
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
}

function buildAnimeParts(
  bodyPivot: THREE.Group,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  isGhost: boolean
): { head: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group; hairGroup?: THREE.Group; scarfGroup?: THREE.Group } {
  const gradMap = getToonGradientMap();
  const toonMat = (hex: string, emissive?: string, eInt = 0) => {
    const m = new THREE.MeshToonMaterial({
      color: new THREE.Color(hex),
      gradientMap: gradMap,
      emissive: emissive ? new THREE.Color(emissive) : new THREE.Color('#000000'),
      emissiveIntensity: eInt,
    });
    if (isGhost) {
      m.transparent = true;
      m.opacity = 0.44;
      m.emissive = new THREE.Color('#38BDF8');
      m.emissiveIntensity = 0.55;
    }
    return m;
  };

  const coatMat = toonMat(primaryHex);
  const darkMat = toonMat(secondaryHex);
  const accentMat = toonMat(accentHex, accentHex, isGhost ? 0.45 : 0.18);
  const hairMat = toonMat(secondaryHex === '#0F172A' ? '#1E293B' : secondaryHex);
  const skinMat = toonMat('#FFE4D1');
  const whiteMat = toonMat('#F8FAFC');
  const bootMat = toonMat('#111827');

  // ---- LEGS (Tapered anime trousers + high-top shin boots) ----
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.165, 0.82, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.165, 0.82, 0);

  const pantGeo = new THREE.CapsuleGeometry(0.105, 0.36, 6, 12);
  [leftLeg, rightLeg].forEach((leg) => {
    const pant = new THREE.Mesh(pantGeo, darkMat);
    pant.position.y = -0.3;
    pant.castShadow = !isGhost;
    addOutlineShell(pant, 1.07, isGhost);
    leg.add(pant);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.24, 0.3), bootMat);
    boot.position.set(0, -0.62, 0.05);
    boot.castShadow = !isGhost;
    addOutlineShell(boot, 1.06, isGhost);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.34), whiteMat);
    sole.position.set(0, -0.74, 0.06);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.04, 0.22), accentMat);
    strap.position.set(0, -0.54, 0.04);
    leg.add(boot, sole, strap);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // ---- TORSO (Stylized anime fighter coat + sash + flowing scarf) ----
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.22, 12), darkMat);
  waist.position.y = 0.88;
  addOutlineShell(waist, 1.06, isGhost);
  bodyPivot.add(waist);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.56, 0.33), coatMat);
  chest.position.y = 1.22;
  chest.castShadow = !isGhost;
  addOutlineShell(chest, 1.055, isGhost);
  bodyPivot.add(chest);

  // Coat inner white tee V-strip & sash belt
  const innerV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.35), whiteMat);
  innerV.position.set(0, 1.22, 0.01);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.09, 0.37), accentMat);
  sash.position.set(0, 0.96, 0);
  addOutlineShell(sash, 1.05, isGhost);
  bodyPivot.add(innerV, sash);

  // Flared anime coat tails (back panels)
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.06), coatMat);
  tailL.position.set(-0.14, 0.78, -0.19);
  tailL.rotation.set(0.22, 0, -0.1);
  addOutlineShell(tailL, 1.06, isGhost);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.06), coatMat);
  tailR.position.set(0.14, 0.78, -0.19);
  tailR.rotation.set(0.22, 0, 0.1);
  addOutlineShell(tailR, 1.06, isGhost);
  bodyPivot.add(tailL, tailR);

  // Flowing neck scarf / ribbon sweeping backward (-Z) inside sway group
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.062, 8, 18), accentMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.set(0, 1.5, 0);
  addOutlineShell(scarfRing, 1.07, isGhost);
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0.08, 1.5, -0.15);
  const scarfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.1, -0.12, -0.3),
    new THREE.Vector3(0.0, -0.28, -0.63),
    new THREE.Vector3(0.14, -0.42, -0.91),
  ]);
  const scarfTail = new THREE.Mesh(new THREE.TubeGeometry(scarfCurve, 14, 0.055, 6, false), accentMat);
  scarfTail.castShadow = !isGhost;
  scarfGroup.add(scarfTail);
  bodyPivot.add(scarfRing, scarfGroup);

  // ---- ARMS (Fitted jacket sleeves + wrapped cuffs) ----
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.44, 0);

  const sleeveGeo = new THREE.CapsuleGeometry(0.082, 0.34, 6, 10);
  [leftArm, rightArm].forEach((arm) => {
    const sleeve = new THREE.Mesh(sleeveGeo, coatMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = !isGhost;
    addOutlineShell(sleeve, 1.08, isGhost);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 10), accentMat);
    cuff.position.y = -0.39;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
    hand.position.y = -0.47;
    addOutlineShell(hand, 1.08, isGhost);
    arm.add(sleeve, cuff, hand);
  });
  bodyPivot.add(leftArm, rightArm);

  // ---- HEAD (Slightly enlarged anime proportion + painted CanvasTexture eyes + spiky hair!) ----
  const head = new THREE.Group();
  head.position.set(0, 1.77, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.084, 0.14, 10), skinMat);
  neck.position.y = -0.21;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 16), skinMat);
  skull.scale.set(0.96, 1.04, 0.94);
  skull.castShadow = !isGhost;
  addOutlineShell(skull, 1.055, isGhost);
  head.add(neck, skull);

  // Expressive anime eyes decal curved slightly onto front face (+Z)
  const faceMat = new THREE.MeshBasicMaterial({
    map: getAnimeFaceTexture(accentHex),
    transparent: isGhost,
    opacity: isGhost ? 0.55 : 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.258, 18, 14, -Math.PI * 0.34 + Math.PI / 2, Math.PI * 0.68, Math.PI * 0.25, Math.PI * 0.52),
    faceMat
  );
  facePlate.scale.set(0.96, 1.04, 0.94);
  head.add(facePlate);

  // Hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.278, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.set(0, 0.04, -0.02);
  hairCap.castShadow = !isGhost;
  addOutlineShell(hairCap, 1.05, isGhost);
  head.add(hairCap);

  // Signature anime headband + metal plate
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.032, 8, 22), accentMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 0.09, -0.005);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.035), whiteMat);
  plate.position.set(0, 0.095, 0.255);
  head.add(headband, plate);

  // Dynamic layered spiky anime hair crown & bangs inside swayable hairGroup
  const hairGroup = new THREE.Group();
  const animeSpikes: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.32, 0.02, -0.3, 0, 0, 1.15],
    [-0.14, 0.29, 0.05, -0.25, 0, 0.45, 1.05],
    [0.14, 0.29, 0.05, -0.25, 0, -0.45, 1.05],
    [-0.24, 0.16, 0.02, -0.1, 0, 0.88, 0.95],
    [0.24, 0.16, 0.02, -0.1, 0, -0.88, 0.95],
    [-0.16, 0.2, -0.16, -0.88, 0, 0.42, 1.25],
    [0.16, 0.2, -0.16, -0.88, 0, -0.42, 1.25],
    [0, 0.24, -0.19, -1.02, 0, 0, 1.35],
    [-0.12, 0.02, -0.24, -1.55, 0, 0.25, 1.1],
    [0.12, 0.02, -0.24, -1.55, 0, -0.25, 1.1],
    // Side framing locks
    [-0.22, -0.02, 0.14, 2.75, 0, 0.25, 0.85],
    [0.22, -0.02, 0.14, 2.75, 0, -0.25, 0.85],
  ];
  const spikeGeo = new THREE.ConeGeometry(0.105, 0.34, 6);
  for (const [sx, sy, sz, rx, ry, rz, sc] of animeSpikes) {
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, ry, rz);
    sp.scale.setScalar(sc);
    sp.castShadow = !isGhost;
    addOutlineShell(sp, 1.06, isGhost);
    hairGroup.add(sp);
  }

  // Dual forehead accent highlights
  const highlightGeo = new THREE.ConeGeometry(0.058, 0.22, 5);
  const hlL = new THREE.Mesh(highlightGeo, accentMat);
  hlL.position.set(-0.07, 0.26, 0.18);
  hlL.rotation.set(0.45, 0, 0.32);
  const hlR = new THREE.Mesh(highlightGeo, accentMat);
  hlR.position.set(0.09, 0.24, 0.19);
  hlR.rotation.set(0.48, 0, -0.26);
  hairGroup.add(hlL, hlR);
  head.add(hairGroup);

  bodyPivot.add(head);
  return { head, leftArm, rightArm, leftLeg, rightLeg, hairGroup, scarfGroup };
}

function buildRobloxParts(
  bodyPivot: THREE.Group,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  isGhost: boolean
): { head: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group; hairGroup?: THREE.Group } {
  const mat = (hex: string, rough = 0.28, metal = 0.04, emissive?: string, eInt = 0) => {
    const m = makeMat(hex, rough, metal, emissive, eInt);
    if (isGhost) {
      m.transparent = true;
      m.opacity = 0.44;
      m.emissive = new THREE.Color('#38BDF8');
      m.emissiveIntensity = 0.55;
    }
    return m;
  };

  // Glossy ABS toy plastic feel matching classic blocky avatar aesthetic
  const torsoMat = mat(primaryHex, 0.3, 0.05);
  const pantsMat = mat(secondaryHex, 0.38, 0.04);
  const accentMat = mat(accentHex, 0.25, 0.08, accentHex, isGhost ? 0.5 : 0.08);
  const skinMat = mat('#F5CD30', 0.26, 0.03);
  const shoeMat = mat('#111827', 0.45, 0.08);
  const whiteMat = mat('#F8FAFC', 0.35, 0.04);

  // ---- BLOCKY LEGS (Classic 0.34 x 0.78 x 0.36 proportions pivoting at hip) ----
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.185, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.185, 0.78, 0);

  const legGeo = new THREE.BoxGeometry(0.34, 0.64, 0.36);
  const shoeGeo = new THREE.BoxGeometry(0.35, 0.14, 0.42);
  [leftLeg, rightLeg].forEach((leg) => {
    const pant = new THREE.Mesh(legGeo, pantsMat);
    pant.position.y = -0.32;
    pant.castShadow = !isGhost;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.06, 0.375), whiteMat);
    cuff.position.y = -0.61;
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.71, 0.03);
    shoe.castShadow = !isGhost;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.43), whiteMat);
    sole.position.set(0, -0.76, 0.03);
    leg.add(pant, cuff, shoe, sole);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // ---- BLOCKY TORSO (Iconic wide brick torso + hoodie pocket & chest badge) ----
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 0.38), torsoMat);
  torso.position.y = 1.14;
  torso.castShadow = !isGhost;
  bodyPivot.add(torso);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.755, 0.12, 0.395), accentMat);
  chestStripe.position.set(0, 1.24, 0);
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), whiteMat);
  emblem.position.set(0, 1.24, 0.2);
  const emblemCore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), accentMat);
  emblemCore.position.set(0, 1.24, 0.205);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.05), pantsMat);
  pocket.position.set(0, 0.9, 0.195);
  const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.16), accentMat);
  backPack.position.set(0, 1.16, -0.25);
  backPack.castShadow = !isGhost;
  bodyPivot.add(chestStripe, emblem, emblemCore, pocket, backPack);

  // ---- BLOCKY ARMS (Classic rectangular arms pivoting cleanly at shoulder) ----
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.54, 1.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.54, 1.44, 0);

  const sleeveGeo = new THREE.BoxGeometry(0.32, 0.5, 0.34);
  const handGeo = new THREE.BoxGeometry(0.31, 0.22, 0.33);
  [leftArm, rightArm].forEach((arm) => {
    const sleeve = new THREE.Mesh(sleeveGeo, torsoMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = !isGhost;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.075, 0.35), accentMat);
    band.position.y = -0.41;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.55;
    hand.castShadow = !isGhost;
    arm.add(sleeve, band, hand);
  });
  bodyPivot.add(leftArm, rightArm);

  // ---- BLOCKY CYLINDER HEAD (Iconic rounded brick head + classic smile face CanvasTexture + cap) ----
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);

  const neckStud = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), skinMat);
  neckStud.position.y = -0.26;
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.44, 20), skinMat);
  headMesh.castShadow = !isGhost;
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), skinMat);
  topCap.scale.set(1, 0.32, 1);
  topCap.position.y = 0.22;
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), skinMat);
  botCap.scale.set(1, 0.28, 1);
  botCap.position.y = -0.22;
  head.add(neckStud, headMesh, topCap, botCap);

  // Classic curved smile face mapped onto front (+Z) of cylinder
  const faceMat = new THREE.MeshBasicMaterial({
    map: getRobloxFaceTexture(),
    transparent: isGhost,
    opacity: isGhost ? 0.55 : 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const faceArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.278, 0.278, 0.4, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    faceMat
  );
  head.add(faceArc);

  // Stylish Blocky Cap + swaying brown hair tufts peaking underneath
  const hairGroup = new THREE.Group();
  const hairMat = mat('#78350F', 0.42, 0.04);
  const tuftBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.14), hairMat);
  tuftBack.position.set(0, 0.08, -0.26);
  const tuftL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.26), hairMat);
  tuftL.position.set(-0.27, 0.11, -0.06);
  const tuftR = tuftL.clone();
  tuftR.position.x = 0.27;
  hairGroup.add(tuftBack, tuftL, tuftR);
  head.add(hairGroup);

  const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.56), accentMat);
  capCrown.position.set(0, 0.27, 0);
  capCrown.castShadow = !isGhost;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.32), shoeMat);
  capBrim.position.set(0, 0.2, 0.32);
  head.add(capCrown, capBrim);

  bodyPivot.add(head);
  return { head, leftArm, rightArm, leftLeg, rightLeg, hairGroup };
}

const spiderWebTexCache = new Map<string, THREE.CanvasTexture>();
function getSpiderWebTexture(baseHex: string, lineHex = '#09090B'): THREE.CanvasTexture {
  const key = `${baseHex}_${lineHex}`;
  const cached = spiderWebTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 4;
  // Horizontal curved web lines
  for (let y = 16; y < 256; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(128, y + 10, 256, y);
    ctx.stroke();
  }
  // Vertical web ribs
  for (let x = 16; x < 256; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  spiderWebTexCache.set(key, tex);
  return tex;
}

function buildSpiderHeroParts(
  bodyPivot: THREE.Group,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  isGhost: boolean
): { head: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group } {
  const isDarkSuit = primaryHex.toLowerCase() === '#0f172a';
  const webLineHex = isDarkSuit ? '#CBD5E1' : '#09090B';
  const webMat = new THREE.MeshStandardMaterial({
    map: getSpiderWebTexture(primaryHex, webLineHex),
    roughness: 0.34,
    metalness: 0.16,
    transparent: isGhost,
    opacity: isGhost ? 0.44 : 1,
  });
  const suitBlueMat = makeMat(secondaryHex, 0.36, 0.14);
  const lensMat = makeMat(accentHex, 0.12, 0.2, accentHex, 0.65);
  const trimMat = makeMat(webLineHex, 0.38, 0.2);

  if (isGhost) {
    suitBlueMat.transparent = true;
    suitBlueMat.opacity = 0.42;
    lensMat.transparent = true;
    lensMat.opacity = 0.6;
  }

  // Legs: blue thighs + red web boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.78, 0);
  [leftLeg, rightLeg].forEach((leg) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.34), suitBlueMat);
    thigh.position.y = -0.18;
    thigh.castShadow = !isGhost;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.32, 0.35), webMat);
    shin.position.y = -0.5;
    shin.castShadow = !isGhost;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.43), webMat);
    foot.position.set(0, -0.71, 0.04);
    foot.castShadow = !isGhost;
    leg.add(thigh, shin, foot);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // Torso: red web chest + blue side ribs + bold spider emblem
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 0.38), webMat);
  torso.position.y = 1.14;
  torso.castShadow = !isGhost;
  bodyPivot.add(torso);

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.39), suitBlueMat);
  sideL.position.set(-0.31, 1.04, 0);
  const sideR = sideL.clone();
  sideR.position.x = 0.31;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.4), webMat);
  belt.position.y = 0.82;
  const emblemBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.04), trimMat);
  emblemBody.position.set(0, 1.24, 0.195);
  const emblemLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.035), trimMat);
  emblemLeg1.position.set(0, 1.28, 0.195);
  emblemLeg1.rotation.z = 0.28;
  const emblemLeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.035), trimMat);
  emblemLeg2.position.set(0, 1.28, 0.195);
  emblemLeg2.rotation.z = -0.28;
  const emblemBack = emblemBody.clone();
  emblemBack.position.set(0, 1.22, -0.195);
  bodyPivot.add(sideL, sideR, belt, emblemBody, emblemLeg1, emblemLeg2, emblemBack);

  // Arms: blue shoulders + red web gauntlets + wrist web-shooters
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.52, 1.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.52, 1.44, 0);
  [leftArm, rightArm].forEach((arm) => {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.32), suitBlueMat);
    upper.position.y = -0.1;
    upper.castShadow = !isGhost;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.34, 0.33), webMat);
    fore.position.y = -0.38;
    fore.castShadow = !isGhost;
    const shooter = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.075, 0.35), makeMat('#E2E8F0', 0.2, 0.85, '#38BDF8', 0.45));
    shooter.position.y = -0.49;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.16, 0.3), webMat);
    hand.position.y = -0.6;
    arm.add(upper, fore, shooter, hand);
  });
  bodyPivot.add(leftArm, rightArm);

  // Masked Head with angled iconic white lenses!
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);
  const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.44, 20), webMat);
  skull.castShadow = !isGhost;
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), webMat);
  topCap.scale.set(1, 0.38, 1);
  topCap.position.y = 0.22;
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), webMat);
  botCap.scale.set(1, 0.3, 1);
  botCap.position.y = -0.22;

  // Angled white mask lenses with dark frames on +Z front face
  const frameGeo = new THREE.BoxGeometry(0.21, 0.15, 0.055);
  const lensGeo = new THREE.BoxGeometry(0.165, 0.105, 0.065);
  const frameL = new THREE.Mesh(frameGeo, trimMat);
  frameL.position.set(-0.12, 0.03, 0.24);
  frameL.rotation.set(0, -0.28, -0.24);
  const lensL = new THREE.Mesh(lensGeo, lensMat);
  lensL.position.copy(frameL.position);
  lensL.position.z += 0.008;
  lensL.rotation.copy(frameL.rotation);

  const frameR = new THREE.Mesh(frameGeo, trimMat);
  frameR.position.set(0.12, 0.03, 0.24);
  frameR.rotation.set(0, 0.28, 0.24);
  const lensR = new THREE.Mesh(lensGeo, lensMat);
  lensR.position.copy(frameR.position);
  lensR.position.z += 0.008;
  lensR.rotation.copy(frameR.rotation);

  head.add(skull, topCap, botCap, frameL, lensL, frameR, lensR);
  bodyPivot.add(head);
  return { head, leftArm, rightArm, leftLeg, rightLeg };
}

export function buildCharacterRig(
  characterId: CharacterId,
  skinId: string,
  options?: { isGhost?: boolean }
): CharacterRig {
  const skin = getSkinDef(skinId);
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hoverboardMount = new THREE.Group();
  hoverboardMount.position.set(0, 0.08, 0);
  hoverboardMount.visible = false;
  root.add(hoverboardMount);

  const shieldGeo = new THREE.SphereGeometry(1.15, 24, 18);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: '#34D399',
    emissive: '#10B981',
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.28,
    roughness: 0.15,
    metalness: 0.2,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 1.0;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const gltfKey = characterId === 'runner' ? 'player' : characterId;
  const customTpl = gltfRegistry.cloneCustomTemplate(gltfKey);
  if (customTpl && !options?.isGhost) {
    bodyPivot.add(customTpl.scene);
    const mixer = customTpl.animations.length > 0 ? new THREE.AnimationMixer(customTpl.scene) : null;
    const clips = new Map<string, THREE.AnimationAction>();
    if (mixer) {
      for (const clip of customTpl.animations) {
        clips.set(clip.name.toLowerCase(), mixer.clipAction(clip));
      }
    }
    const dummy = new THREE.Group();
    return {
      root,
      bodyPivot,
      head: dummy,
      leftArm: dummy,
      rightArm: dummy,
      leftLeg: dummy,
      rightLeg: dummy,
      hoverboardMount,
      shieldMesh,
      mixer,
      clips,
      activeClipName: '',
    };
  }

  const isGhost = Boolean(options?.isGhost);
  if (characterId === 'fictor') {
    const f = buildFictorParts(bodyPivot, skin.primaryHex, skin.secondaryHex, skin.accentHex, isGhost);
    return {
      root,
      bodyPivot,
      head: f.head,
      leftArm: f.leftArm,
      rightArm: f.rightArm,
      leftLeg: f.leftLeg,
      rightLeg: f.rightLeg,
      hairGroup: f.hairGroup,
      hoverboardMount,
      shieldMesh,
      mixer: null,
      clips: new Map(),
      activeClipName: '',
    };
  }

  if (characterId === 'anime') {
    const a = buildAnimeParts(bodyPivot, skin.primaryHex, skin.secondaryHex, skin.accentHex, isGhost);
    return {
      root,
      bodyPivot,
      head: a.head,
      leftArm: a.leftArm,
      rightArm: a.rightArm,
      leftLeg: a.leftLeg,
      rightLeg: a.rightLeg,
      hairGroup: a.hairGroup,
      scarfGroup: a.scarfGroup,
      hoverboardMount,
      shieldMesh,
      mixer: null,
      clips: new Map(),
      activeClipName: '',
    };
  }

  if (characterId === 'roblox') {
    const r = buildRobloxParts(bodyPivot, skin.primaryHex, skin.secondaryHex, skin.accentHex, isGhost);
    return {
      root,
      bodyPivot,
      head: r.head,
      leftArm: r.leftArm,
      rightArm: r.rightArm,
      leftLeg: r.leftLeg,
      rightLeg: r.rightLeg,
      hairGroup: r.hairGroup,
      hoverboardMount,
      shieldMesh,
      mixer: null,
      clips: new Map(),
      activeClipName: '',
    };
  }

  if (characterId === 'spider') {
    const sp = buildSpiderHeroParts(bodyPivot, skin.primaryHex, skin.secondaryHex, skin.accentHex, isGhost);
    return {
      root,
      bodyPivot,
      head: sp.head,
      leftArm: sp.leftArm,
      rightArm: sp.rightArm,
      leftLeg: sp.leftLeg,
      rightLeg: sp.rightLeg,
      hoverboardMount,
      shieldMesh,
      mixer: null,
      clips: new Map(),
      activeClipName: '',
    };
  }

  const makePartMat = (hex: string, rough = 0.38, metal = 0.22, emissive?: string, eInt = 0) => {
    const mat = makeMat(hex, rough, metal, emissive, eInt);
    if (isGhost) {
      mat.transparent = true;
      mat.opacity = 0.42;
      mat.emissive = new THREE.Color('#38BDF8');
      mat.emissiveIntensity = 0.55;
    }
    return mat;
  };

  const primaryMat = makePartMat(skin.primaryHex, 0.36, 0.26);
  const secondaryMat = makePartMat(skin.secondaryHex, 0.55, 0.18);
  const accentMat = makePartMat(skin.accentHex, 0.25, 0.3, skin.accentHex, 0.35);
  const skinMat = makePartMat(characterId === 'robot' ? '#94A3B8' : '#F3C9A8', 0.5, characterId === 'robot' ? 0.65 : 0.05);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.17, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.17, 0.78, 0);

  const legUpperGeo = new THREE.CapsuleGeometry(0.105, 0.34, 6, 10);
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.14, 0.38);

  [leftLeg, rightLeg].forEach((leg) => {
    const pant = new THREE.Mesh(legUpperGeo, secondaryMat);
    pant.position.y = -0.3;
    pant.castShadow = !isGhost;
    leg.add(pant);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.2), accentMat);
    kneePad.position.set(0, -0.34, 0.04);
    leg.add(kneePad);

    const shoe = new THREE.Mesh(shoeGeo, characterId === 'ninja' ? secondaryMat : accentMat);
    shoe.position.set(0, -0.67, 0.06);
    shoe.castShadow = !isGhost;
    leg.add(shoe);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.44, 8, 12), primaryMat);
  torso.position.y = 1.15;
  torso.scale.set(1.12, 1, 0.8);
  torso.castShadow = !isGhost;
  bodyPivot.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.34), characterId === 'robot' ? accentMat : secondaryMat);
  chestPlate.position.set(0, 1.24, 0.04);
  chestPlate.castShadow = !isGhost;
  bodyPivot.add(chestPlate);

  if (characterId === 'runner') {
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.22), secondaryMat);
    backpack.position.set(0, 1.2, -0.22);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.08, 0.23), accentMat);
    stripe.position.set(0, 1.28, -0.22);
    bodyPivot.add(backpack, stripe);
  } else if (characterId === 'ninja') {
    const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8), accentMat);
    scabbard.position.set(0.05, 1.25, -0.24);
    scabbard.rotation.z = 0.55;
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.55), accentMat);
    scarf.position.set(-0.14, 1.44, -0.25);
    scarf.rotation.x = 0.25;
    bodyPivot.add(scabbard, scarf);
  } else {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), accentMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.24, 0.21);
    const thrusterL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 10), secondaryMat);
    thrusterL.position.set(-0.15, 1.2, -0.24);
    const thrusterR = thrusterL.clone();
    thrusterR.position.x = 0.15;
    bodyPivot.add(core, thrusterL, thrusterR);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.37, 1.38, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 1.38, 0);

  const armGeo = new THREE.CapsuleGeometry(0.085, 0.36, 6, 8);
  [leftArm, rightArm].forEach((arm) => {
    const mesh = new THREE.Mesh(armGeo, primaryMat);
    mesh.position.y = -0.24;
    mesh.castShadow = !isGhost;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), accentMat);
    glove.position.y = -0.49;
    arm.add(mesh, glove);
  });
  bodyPivot.add(leftArm, rightArm);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  if (characterId === 'robot') {
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.4), primaryMat);
    helm.castShadow = !isGhost;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), accentMat);
    visor.position.set(0, 0.02, 0.18);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), accentMat);
    antenna.position.set(0.16, 0.26, 0);
    head.add(helm, visor, antenna);
  } else {
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
    skull.castShadow = !isGhost;
    head.add(skull);

    if (characterId === 'runner') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), primaryMat);
      cap.position.y = 0.03;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.22), accentMat);
      brim.position.set(0, 0.07, 0.18);
      head.add(cap, brim);
    } else {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.228, 14, 14), secondaryMat);
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), primaryMat);
      mask.position.set(0, -0.04, 0.08);
      const headband = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 18), accentMat);
      headband.rotation.x = Math.PI / 2;
      headband.position.y = 0.06;
      head.add(hood, mask, headband);
    }
  }
  bodyPivot.add(head);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hoverboardMount,
    shieldMesh,
    mixer: null,
    clips: new Map(),
    activeClipName: '',
  };
}

export function buildHoverboardMesh(def: HoverboardDef): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 1.85), makeMat(def.primaryHex, 0.28, 0.45));
  deck.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 1.65), makeMat(def.glowHex, 0.2, 0.3, def.glowHex, 0.9));
  trim.position.y = -0.02;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 6), makeMat(def.primaryHex, 0.28, 0.45));
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1, 1, 0.26);
  nose.position.set(0, 0, 1.05);
  g.add(deck, trim, nose);
  return g;
}

export function buildPetMesh(def: PetDef): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat(def.primaryHex, 0.32, 0.35);
  const glowMat = makeMat(def.accentHex, 0.2, 0.2, def.accentHex, 0.75);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), bodyMat);
  body.scale.set(1, 0.9, 1.25);
  body.castShadow = true;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), glowMat);
  eyeL.position.set(-0.09, 0.07, 0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;

  const earGeo = def.species === 'astro_owl' ? new THREE.BoxGeometry(0.18, 0.05, 0.24) : new THREE.ConeGeometry(0.07, 0.16, 6);
  const earL = new THREE.Mesh(earGeo, glowMat);
  const earR = new THREE.Mesh(earGeo, glowMat);
  if (def.species === 'astro_owl') {
    earL.position.set(-0.28, 0.05, 0);
    earR.position.set(0.28, 0.05, 0);
  } else {
    earL.position.set(-0.11, 0.24, 0.06);
    earR.position.set(0.11, 0.24, 0.06);
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 8), glowMat);
  tail.rotation.x = -Math.PI / 2.4;
  tail.position.set(0, 0.06, -0.28);

  g.add(body, eyeL, eyeR, earL, earR, tail);
  return g;
}

export function animateCharacterRig(rig: CharacterRig, clip: AnimationClipName, timeSec: number, dt: number) {
  if (rig.mixer && rig.clips.size > 0) {
    rig.mixer.update(dt);
    const desired = rig.clips.get(clip.toLowerCase()) || rig.clips.values().next().value;
    if (desired && rig.activeClipName !== clip) {
      for (const action of rig.clips.values()) {
        if (action !== desired) action.fadeOut(0.15);
      }
      desired.reset().fadeIn(0.15).play();
      rig.activeClipName = clip;
    }
    return;
  }

  // Procedural clip pose blending
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);

  if (clip === 'Idle') {
    const breath = Math.sin(timeSec * 2.6);
    rig.bodyPivot.position.y = breath * 0.03;
    rig.leftArm.rotation.set(0.12 + breath * 0.05, 0, 0.14);
    rig.rightArm.rotation.set(-0.12 - breath * 0.05, 0, -0.14);
    rig.leftLeg.rotation.set(0.06, 0, 0);
    rig.rightLeg.rotation.set(-0.06, 0, 0);
  } else if (clip === 'Run') {
    const stride = Math.sin(timeSec * 14.5);
    const bounce = Math.abs(Math.cos(timeSec * 14.5)) * 0.09;
    rig.bodyPivot.position.y = bounce;
    rig.bodyPivot.rotation.x = 0.14;
    rig.leftLeg.rotation.set(stride * 0.95, 0, 0);
    rig.rightLeg.rotation.set(-stride * 0.95, 0, 0);
    rig.leftArm.rotation.set(-stride * 0.85, 0, 0.12);
    rig.rightArm.rotation.set(stride * 0.85, 0, -0.12);
  } else if (clip === 'Jump') {
    rig.bodyPivot.rotation.x = -0.12;
    rig.leftLeg.rotation.set(0.55, 0, 0);
    rig.rightLeg.rotation.set(-0.38, 0, 0);
    rig.leftArm.rotation.set(-1.35, 0, 0.35);
    rig.rightArm.rotation.set(-1.15, 0, -0.35);
  } else if (clip === 'Roll') {
    rig.bodyPivot.position.y = 0.45;
    rig.bodyPivot.rotation.x = timeSec * 15;
    rig.leftLeg.rotation.set(1.25, 0, 0);
    rig.rightLeg.rotation.set(1.25, 0, 0);
    rig.leftArm.rotation.set(1.1, 0, 0);
    rig.rightArm.rotation.set(1.1, 0, 0);
  } else if (clip === 'Fall') {
    rig.bodyPivot.rotation.x = 0.1;
    rig.leftArm.rotation.set(-0.9, 0, 0.65);
    rig.rightArm.rotation.set(-0.9, 0, -0.65);
    rig.leftLeg.rotation.set(-0.25, 0, 0.12);
    rig.rightLeg.rotation.set(0.25, 0, -0.12);
  } else if (clip === 'Death') {
    rig.bodyPivot.position.y = 0.24;
    rig.bodyPivot.rotation.x = -1.38;
    rig.leftArm.rotation.set(0.3, 0, 0.8);
    rig.rightArm.rotation.set(0.2, 0, -0.8);
    rig.leftLeg.rotation.set(-0.2, 0, 0.15);
    rig.rightLeg.rotation.set(-0.1, 0, -0.15);
  } else if (clip === 'Victory') {
    const wave = Math.sin(timeSec * 6);
    rig.bodyPivot.position.y = Math.abs(wave) * 0.16;
    rig.leftArm.rotation.set(-2.4 + wave * 0.25, 0, 0.35);
    rig.rightArm.rotation.set(-2.4 - wave * 0.25, 0, -0.35);
    rig.leftLeg.rotation.set(0.1, 0, 0.08);
    rig.rightLeg.rotation.set(-0.1, 0, -0.08);
  } else if (clip === 'Ride') {
    // Seated dirt-bike rider leaning forward gripping handlebars
    const vibe = Math.sin(timeSec * 22) * 0.015;
    rig.bodyPivot.position.y = -0.18 + vibe;
    rig.bodyPivot.rotation.x = 0.24;
    rig.leftArm.rotation.set(-1.12, 0, 0.22);
    rig.rightArm.rotation.set(-1.12, 0, -0.22);
    rig.leftLeg.rotation.set(-0.85, 0, 0.28);
    rig.rightLeg.rotation.set(-0.85, 0, -0.28);
  } else if (clip === 'Dance') {
    // Hilarious energetic joget / disco dance!
    const beat = timeSec * 10.5;
    const sway = Math.sin(beat);
    const bounce = Math.abs(Math.sin(beat * 0.5));
    rig.bodyPivot.position.y = bounce * 0.22;
    rig.bodyPivot.rotation.z = sway * 0.16;
    rig.bodyPivot.rotation.y = Math.sin(beat * 0.5) * 0.38;
    rig.bodyPivot.rotation.x = Math.sin(beat) * 0.08;
    rig.head.rotation.z = -sway * 0.24;
    rig.head.rotation.x = Math.sin(beat * 2) * 0.12;
    rig.leftArm.rotation.set(-1.75 + sway * 1.15, 0, 0.55 + Math.cos(beat) * 0.35);
    rig.rightArm.rotation.set(-1.75 - sway * 1.15, 0, -0.55 - Math.cos(beat) * 0.35);
    rig.leftLeg.rotation.set(sway * 0.48, 0, 0.16 + Math.max(0, sway) * 0.18);
    rig.rightLeg.rotation.set(-sway * 0.48, 0, -0.16 - Math.max(0, -sway) * 0.18);
  } else if (clip === 'Cough') {
    // Dramatic spider-bite reaction: hunching forward, shaking, holding throat & coughing
    const spasm = Math.sin(timeSec * 22);
    const heave = Math.abs(Math.sin(timeSec * 6.5));
    rig.bodyPivot.position.y = -0.06 - heave * 0.08;
    rig.bodyPivot.rotation.x = 0.28 + heave * 0.22;
    rig.bodyPivot.rotation.z = spasm * 0.08;
    rig.head.rotation.x = 0.25 + heave * 0.28;
    rig.head.rotation.z = spasm * 0.12;
    rig.leftArm.rotation.set(-1.15 - heave * 0.3, 0.45, 0.2);
    rig.rightArm.rotation.set(-1.2 - heave * 0.25, -0.45, -0.2);
    rig.leftLeg.rotation.set(-0.22, 0, 0.14);
    rig.rightLeg.rotation.set(0.24, 0, -0.14);
  } else if (clip === 'WebShot') {
    rig.bodyPivot.rotation.x = 0.16;
    rig.rightArm.rotation.set(-1.55, 0, -0.12);
    rig.leftArm.rotation.set(0.35, 0, 0.25);
    rig.leftLeg.rotation.set(-0.3, 0, 0.1);
    rig.rightLeg.rotation.set(0.32, 0, -0.1);
  }

  // Dynamic swaying hair & scarf secondary motion!
  if (rig.hairGroup) {
    if (clip === 'Run') {
      rig.hairGroup.rotation.x = -0.16 + Math.sin(timeSec * 14.5) * 0.12;
      rig.hairGroup.rotation.z = Math.cos(timeSec * 7.25) * 0.09;
    } else if (clip === 'Ride') {
      rig.hairGroup.rotation.x = -0.28 + Math.sin(timeSec * 18) * 0.1;
      rig.hairGroup.rotation.z = Math.sin(timeSec * 11) * 0.11;
    } else if (clip === 'Dance') {
      rig.hairGroup.rotation.x = Math.sin(timeSec * 14) * 0.22;
      rig.hairGroup.rotation.z = Math.cos(timeSec * 10.5) * 0.28;
    } else if (clip === 'Jump' || clip === 'Fall') {
      rig.hairGroup.rotation.x = clip === 'Jump' ? -0.22 : 0.18;
      rig.hairGroup.rotation.z = Math.sin(timeSec * 8) * 0.08;
    } else {
      rig.hairGroup.rotation.x = Math.sin(timeSec * 2.4) * 0.045;
      rig.hairGroup.rotation.z = Math.cos(timeSec * 1.9) * 0.06;
    }
  }
  if (rig.scarfGroup) {
    const speedFreq = clip === 'Ride' ? 18 : clip === 'Run' ? 13 : 3.2;
    const amp = clip === 'Ride' ? 0.26 : clip === 'Run' ? 0.2 : 0.08;
    rig.scarfGroup.rotation.x = (clip === 'Ride' ? 0.42 : clip === 'Run' ? 0.25 : 0.05) + Math.sin(timeSec * speedFreq) * amp;
    rig.scarfGroup.rotation.y = Math.cos(timeSec * (speedFreq * 0.65)) * amp * 1.2;
  }
}

export function buildCoinMesh(): THREE.Group {
  const custom = gltfRegistry.cloneCustomTemplate('coin');
  if (custom) return custom.scene;

  const g = new THREE.Group();
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.11, 20),
    makeMat('#FACC15', 0.22, 0.78, '#F59E0B', 0.45)
  );
  rim.rotation.x = Math.PI / 2;
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.13, 14),
    makeMat('#FEF08A', 0.18, 0.65, '#FDE047', 0.65)
  );
  inner.rotation.x = Math.PI / 2;
  g.add(rim, inner);
  return g;
}

export function buildPowerupMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    makeMat(colorHex, 0.2, 0.4, colorHex, 0.85)
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.045, 8, 24),
    makeMat('#FFFFFF', 0.2, 0.3, colorHex, 0.7)
  );
  ring.rotation.x = Math.PI / 3;
  g.add(core, ring);
  return g;
}

export function buildObstacleMesh(kind: 'barrier' | 'roadblock' | 'bus' | 'train' | 'moving'): THREE.Group {
  if (kind === 'barrier') {
    const custom = gltfRegistry.cloneCustomTemplate('barrier');
    if (custom) return custom.scene;
  } else if (kind === 'bus') {
    const custom = gltfRegistry.cloneCustomTemplate('bus');
    if (custom) return custom.scene;
  } else if (kind === 'train') {
    const custom = gltfRegistry.cloneCustomTemplate('train');
    if (custom) return custom.scene;
  }

  const g = new THREE.Group();

  if (kind === 'barrier') {
    // Low hurdle: jump over
    const postMat = makeMat('#334155', 0.5, 0.4);
    const barMat = makeMat('#F97316', 0.35, 0.2, '#EF4444', 0.35);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), postMat);
    legL.position.set(-0.85, 0.525, 0);
    const legR = legL.clone();
    legR.position.x = 0.85;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.36, 0.22), barMat);
    beam.position.set(0, 0.88, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.24), makeMat('#FACC15', 0.3, 0.2, '#FACC15', 0.4));
    stripe.position.set(0, 0.88, 0);
    [legL, legR, beam].forEach((m) => (m.castShadow = true));
    g.add(legL, legR, beam, stripe);
    return g;
  }

  if (kind === 'roadblock') {
    // High overhead sign: roll/slide under
    const postMat = makeMat('#475569', 0.45, 0.45);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.22), postMat);
    legL.position.set(-0.9, 1.175, 0);
    const legR = legL.clone();
    legR.position.x = 0.9;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.05, 0.32), makeMat('#E11D48', 0.3, 0.2, '#FB7185', 0.35));
    board.position.set(0, 1.88, 0);
    const arrow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.34), makeMat('#F8FAFC', 0.2, 0.1, '#FFFFFF', 0.4));
    arrow.position.set(0, 1.68, 0);
    [legL, legR, board].forEach((m) => (m.castShadow = true));
    g.add(legL, legR, board, arrow);
    return g;
  }

  if (kind === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.55, 6.2), makeMat('#0284C7', 0.32, 0.35));
    body.position.y = 1.45;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 5.8), makeMat('#F8FAFC', 0.4, 0.1));
    roof.position.y = 2.75;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 0.12), makeMat('#0F172A', 0.1, 0.7, '#38BDF8', 0.25));
    windshield.position.set(0, 1.95, 3.08);
    const headlightMat = makeMat('#FEF08A', 0.2, 0.2, '#FDE047', 1.1);
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), headlightMat);
    hlL.position.set(-0.68, 0.72, 3.1);
    const hlR = hlL.clone();
    hlR.position.x = 0.68;
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12);
    const wheelMat = makeMat('#09090B', 0.75, 0.2);
    [-1.8, 1.8].forEach((wz) => {
      [-0.95, 0.95].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.42, wz);
        g.add(w);
      });
    });
    g.add(body, roof, windshield, hlL, hlR);
    return g;
  }

  if (kind === 'train') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.85, 8.8), makeMat('#1E293B', 0.28, 0.55));
    chassis.position.y = 1.55;
    chassis.castShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.02, 2.2, 0.9), makeMat('#38BDF8', 0.25, 0.4, '#0EA5E9', 0.35));
    nose.position.set(0, 1.32, 4.55);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.28, 8.85), makeMat('#F97316', 0.3, 0.3, '#F97316', 0.55));
    stripe.position.set(0, 1.4, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 0.14), makeMat('#020617', 0.1, 0.8, '#67E8F9', 0.45));
    glass.position.set(0, 2.0, 5.0);
    g.add(chassis, nose, stripe, glass);
    return g;
  }

  // moving obstacle: hovering drone pod
  const pod = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 14), makeMat('#A855F7', 0.28, 0.5, '#EC4899', 0.45));
  pod.position.y = 1.05;
  pod.scale.set(1.2, 0.85, 1.1);
  pod.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 20), makeMat('#38BDF8', 0.2, 0.4, '#38BDF8', 0.8));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.05;
  g.add(pod, ring);
  return g;
}

// ============================================================
// ROBLOX-STYLE GREEN WORLD PROPS (Trees, Sawah, Clouds) & MOTOCROSS BIKE
// ============================================================

export function buildRobloxTreeMesh(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = makeMat(variant % 2 === 0 ? '#78350F' : '#6B3410', 0.85, 0.02);
  const leafDark = makeMat('#15803D', 0.72, 0.02);
  const leafMid = makeMat('#22C55E', 0.68, 0.02);
  const leafBright = makeMat('#4ADE80', 0.62, 0.02);

  if (variant % 2 === 0) {
    // Classic chunky Roblox oak tree
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.8, 0.68), trunkMat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), leafDark);
    c1.position.y = 3.2;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 2.1), leafMid);
    c2.position.y = 4.25;
    c2.castShadow = true;
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.3), leafBright);
    c3.position.y = 5.05;
    g.add(trunk, c1, c2, c3);
  } else {
    // Tiered Roblox mountain pine tree
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.2, 0.58), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.1, 2.9), leafDark);
    p1.position.y = 2.4;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.2), leafMid);
    p2.position.y = 3.45;
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), leafBright);
    p3.position.y = 4.45;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.7), leafBright);
    tip.position.y = 5.25;
    g.add(trunk, p1, p2, p3, tip);
  }
  return g;
}

export function buildRobloxSawahPatchMesh(w = 14, d = 12): THREE.Group {
  const g = new THREE.Group();
  // Earthen bund border (pematang sawah)
  const bundMat = makeMat('#65A30D', 0.85, 0.02);
  const soilMat = makeMat('#713F12', 0.9, 0.02);
  const waterMat = makeMat('#38BDF8', 0.16, 0.15, '#0284C7', 0.1);
  const paddyGreen = makeMat('#4ADE80', 0.72, 0.02);
  const paddyLime = makeMat('#84CC16', 0.72, 0.02);

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), soilMat);
  base.position.y = -0.4;
  base.receiveShadow = true;

  // Glossy flooded terrace water sheet
  const water = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.12, d - 0.8), waterMat);
  water.position.y = 0.02;
  water.receiveShadow = true;

  // Raised green bund rims
  const rimN = new THREE.Mesh(new THREE.BoxGeometry(w, 0.34, 0.55), bundMat);
  rimN.position.set(0, 0.17, -d * 0.5 + 0.28);
  const rimS = rimN.clone();
  rimS.position.z = d * 0.5 - 0.28;
  const rimW = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, d), bundMat);
  rimW.position.set(-w * 0.5 + 0.28, 0.17, 0);
  const rimE = rimW.clone();
  rimE.position.x = w * 0.5 - 0.28;

  g.add(base, water, rimN, rimS, rimW, rimE);

  // Neatly aligned blocky green rice rows (tanaman padi hijau!)
  const rows = Math.max(3, Math.floor((d - 2.2) / 1.8));
  for (let r = 0; r < rows; r += 1) {
    const rz = -d * 0.5 + 1.6 + r * 1.8;
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2.0, 0.28, 0.52),
      r % 2 === 0 ? paddyGreen : paddyLime
    );
    strip.position.set(0, 0.18, rz);
    g.add(strip);
  }
  return g;
}

export function buildRobloxCloudMesh(): THREE.Group {
  const g = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.9,
    metalness: 0.0,
    emissive: '#E0F2FE',
    emissiveIntensity: 0.18,
  });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.4, 3.2), cloudMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 2.6), cloudMat);
  b2.position.set(-0.8, 1.0, 0);
  const b3 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.2), cloudMat);
  b3.position.set(1.4, 0.75, 0.2);
  g.add(b1, b2, b3);
  return g;
}

export interface MotocrossBikeRig {
  group: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  riderSeat: THREE.Group;
}

export function buildMotocrossBikeMesh(accentHex = '#F97316'): MotocrossBikeRig {
  const group = new THREE.Group();
  const tireMat = makeMat('#111827', 0.88, 0.05);
  const rimMat = makeMat('#CBD5E1', 0.25, 0.82);
  const frameMat = makeMat(accentHex, 0.26, 0.22, accentHex, 0.15);
  const darkMetal = makeMat('#1E293B', 0.38, 0.68);
  const seatMat = makeMat('#0F172A', 0.75, 0.06);
  const whiteMat = makeMat('#F8FAFC', 0.3, 0.08);
  const lampMat = makeMat('#FEF08A', 0.15, 0.2, '#FACC15', 0.9);

  const makeWheel = (zPos: number) => {
    const wg = new THREE.Group();
    wg.position.set(0, 0.56, zPos);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.28, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.31, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    // Knobby dirt-bike spokes/treads so spinning reads super clearly!
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.1, 0.1), tireMat);
      knob.position.set(0, Math.sin(ang) * 0.56, Math.cos(ang) * 0.56);
      knob.rotation.x = -ang;
      wg.add(knob);
    }
    wg.add(tire, rim);
    return wg;
  };

  // Forward of bike is +Z (matching all CharacterRig forward convention!)
  const frontWheel = makeWheel(1.12);
  const rearWheel = makeWheel(-1.05);
  group.add(frontWheel, rearWheel);

  // Chassis & Engine block
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.76), darkMetal);
  engine.position.set(0, 0.74, -0.05);
  engine.castShadow = true;
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.78), rimMat);
  skidPlate.position.set(0, 0.52, -0.02);
  const bodyCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 1.45), frameMat);
  bodyCore.position.set(0, 1.04, -0.05);
  bodyCore.castShadow = true;
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.56), whiteMat);
  tank.position.set(0, 1.18, 0.32);
  tank.rotation.x = 0.28;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.92), seatMat);
  seat.position.set(0, 1.14, -0.34);
  group.add(engine, skidPlate, bodyCore, tank, seat);

  // High front/rear motocross fenders
  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.72), frameMat);
  frontFender.position.set(0, 1.24, 1.1);
  frontFender.rotation.x = -0.18;
  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.78), frameMat);
  rearFender.position.set(0, 1.2, -1.16);
  rearFender.rotation.x = 0.22;
  group.add(frontFender, rearFender);

  // Front suspension forks, number plate & headlight
  [-0.2, 0.2].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.98, 0.09), rimMat);
    fork.position.set(fx, 1.02, 0.96);
    fork.rotation.x = -0.32;
    group.add(fork);
  });
  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.075, 0.085), darkMetal);
  handleBar.position.set(0, 1.56, 0.68);
  const gripL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.1), frameMat);
  gripL.position.set(-0.46, 1.56, 0.68);
  const gripR = gripL.clone();
  gripR.position.x = 0.46;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.08), whiteMat);
  plate.position.set(0, 1.44, 0.85);
  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), lampMat);
  headlight.position.set(0, 1.42, 0.9);
  group.add(handleBar, gripL, gripR, plate, headlight);

  // Twin side exhaust muffler pipe
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.82, 10), rimMat);
  muffler.rotation.x = Math.PI / 2 - 0.24;
  muffler.position.set(0.26, 0.98, -0.82);
  group.add(muffler);

  // Rider mount sits right above the motocross seat facing +Z
  const riderSeat = new THREE.Group();
  riderSeat.position.set(0, 0.82, -0.18);
  group.add(riderSeat);

  return { group, frontWheel, rearWheel, riderSeat };
}

export interface SportsCarRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  riderSeat: THREE.Group;
}

export function buildSportsCarMesh(bodyHex = '#EF4444'): SportsCarRig {
  const group = new THREE.Group();
  const bodyMat = makeMat(bodyHex, 0.22, 0.45);
  const darkMat = makeMat('#0F172A', 0.45, 0.5);
  const glassMat = makeMat('#020617', 0.08, 0.85, '#38BDF8', 0.16);
  const tireMat = makeMat('#111827', 0.82, 0.08);
  const rimMat = makeMat('#E2E8F0', 0.2, 0.88);
  const hlMat = makeMat('#FEF08A', 0.1, 0.2, '#FDE047', 1.15);
  const tlMat = makeMat('#EF4444', 0.1, 0.2, '#EF4444', 0.95);
  const stripeMat = makeMat('#F8FAFC', 0.26, 0.25);

  // Lower sculpted body (+Z is forward!)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 4.55), bodyMat);
  chassis.position.set(0, 0.64, 0);
  chassis.castShadow = true;

  // Racing stripe along hood & roof
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 4.57), stripeMat);
  stripe.position.set(0, 0.65, 0);

  // Sloped hood & cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 2.05), bodyMat);
  cabin.position.set(0, 1.18, -0.22);
  cabin.castShadow = true;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.48, 2.12), glassMat);
  windshield.position.set(0, 1.17, -0.22);

  // Aggressive rear wing spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.46), darkMat);
  wing.position.set(0, 1.32, -1.98);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.24), darkMat);
  wingL.position.set(-0.72, 1.1, -1.98);
  const wingR = wingL.clone();
  wingR.position.x = 0.72;

  // Headlights & Taillights
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.1), hlMat);
  hlL.position.set(-0.72, 0.68, 2.28);
  const hlR = hlL.clone();
  hlR.position.x = 0.72;
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.1), tlMat);
  tlL.position.set(-0.68, 0.7, -2.28);
  const tlR = tlL.clone();
  tlR.position.x = 0.68;

  // 4 Wheels with shiny rims
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 16);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10);
  const coords: Array<[number, number]> = [
    [-1.08, 1.38],
    [1.08, 1.38],
    [-1.08, -1.36],
    [1.08, -1.36],
  ];
  for (const [wx, wz] of coords) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.44, wz);
    w.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.rotation.z = Math.PI / 2;
    w.add(r);
    wheels.push(w);
    group.add(w);
  }

  // Twin exhaust tips
  const exL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8), rimMat);
  exL.rotation.x = Math.PI / 2;
  exL.position.set(-0.52, 0.38, -2.3);
  const exR = exL.clone();
  exR.position.x = 0.52;

  const riderSeat = new THREE.Group();
  riderSeat.position.set(0, 0.6, -0.15);

  group.add(chassis, stripe, cabin, windshield, wing, wingL, wingR, hlL, hlR, tlL, tlR, exL, exR, riderSeat);
  return { group, wheels, riderSeat };
}

export interface AirplaneRig {
  group: THREE.Group;
  propeller: THREE.Group;
  riderSeat: THREE.Group;
}

export function buildAirplaneMesh(bodyHex = '#FACC15'): AirplaneRig {
  const group = new THREE.Group();
  const bodyMat = makeMat(bodyHex, 0.28, 0.32);
  const accentMat = makeMat('#EF4444', 0.3, 0.28);
  const metalMat = makeMat('#CBD5E1', 0.24, 0.78);
  const glassMat = makeMat('#0F172A', 0.08, 0.88, '#38BDF8', 0.28);
  const wheelMat = makeMat('#111827', 0.82, 0.08);

  // Fuselage (+Z is nose forward!)
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.38, 6.2), bodyMat);
  fuselage.position.set(0, 1.55, -0.1);
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.24, 0.9), accentMat);
  nose.position.set(0, 1.52, 3.25);

  // Cockpit canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 2.1), glassMat);
  canopy.position.set(0, 2.45, 0.2);

  // Wide main stunt wings
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 2.15), bodyMat);
  mainWing.position.set(0, 1.88, 0.65);
  mainWing.castShadow = true;
  const wingStripeL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.27, 2.18), accentMat);
  wingStripeL.position.set(-4.2, 1.88, 0.65);
  const wingStripeR = wingStripeL.clone();
  wingStripeR.position.x = 4.2;

  // Tail fin & horizontal stabilizer
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.15), accentMat);
  tailH.position.set(0, 1.72, -2.95);
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.95, 1.25), accentMat);
  tailV.position.set(0, 2.55, -2.95);

  // Spinning nose propeller
  const propeller = new THREE.Group();
  propeller.position.set(0, 1.52, 3.82);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 12), metalMat);
  hub.rotation.x = Math.PI / 2;
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.08), metalMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.08), metalMat);
  propeller.add(hub, blade1, blade2);

  // Fixed landing gear wheels
  [-1.05, 1.05].forEach((gx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.16), metalMat);
    strut.position.set(gx, 0.85, 1.05);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(gx, 0.36, 1.05);
    group.add(strut, w);
  });
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 10), wheelMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, 0.62, -2.8);
  const tailStrut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), metalMat);
  tailStrut.position.set(0, 0.95, -2.8);

  const riderSeat = new THREE.Group();
  riderSeat.position.set(0, 1.5, 0.15);

  group.add(fuselage, nose, canopy, mainWing, wingStripeL, wingStripeR, tailH, tailV, propeller, tailWheel, tailStrut, riderSeat);
  return { group, propeller, riderSeat };
}

export function createEmojiBubbleSprite(emoji: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // White glossy speech bubble circle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.arc(128, 114, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  // Bubble pointer tail
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.moveTo(106, 198);
  ctx.lineTo(150, 198);
  ctx.lineTo(128, 240);
  ctx.closePath();
  ctx.fill();

  ctx.font = '112px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 128, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 1.65, 1);
  return sprite;
}

export function createNameTagSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 18);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38BDF8';
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

export function buildSpiderBugMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat('#09090B', 0.25, 0.35, '#DC2626', 0.45);
  const glowMat = makeMat('#EF4444', 0.15, 0.2, '#EF4444', 1.4);
  const cyanMat = makeMat('#38BDF8', 0.15, 0.2, '#38BDF8', 1.2);

  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), bodyMat);
  abdomen.position.set(0, 0.12, -0.18);
  abdomen.scale.set(1, 0.8, 1.25);
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bodyMat);
  thorax.position.set(0, 0.1, 0.12);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.16), glowMat);
  mark.position.set(0, 0.31, -0.18);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), cyanMat);
  eyeL.position.set(-0.06, 0.14, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;

  g.add(abdomen, thorax, mark, eyeL, eyeR);
  // 8 jointed spider legs
  for (let i = 0; i < 4; i += 1) {
    const zOff = -0.12 + i * 0.11;
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.04), glowMat);
      leg.position.set(side * 0.24, 0.08, zOff);
      leg.rotation.z = side * -0.45;
      leg.rotation.y = side * (i - 1.5) * 0.32;
      g.add(leg);
    });
  }
  return g;
}

export interface DragonBossRig {
  group: THREE.Group;
  body: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tail: THREE.Group;
  jaw: THREE.Mesh;
}

export function buildRobloxDragonBossMesh(): DragonBossRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const scaleDark = makeMat('#7F1D1D', 0.4, 0.22);
  const scaleBright = makeMat('#DC2626', 0.34, 0.18, '#991B1B', 0.2);
  const bellyGold = makeMat('#FACC15', 0.32, 0.42, '#F59E0B', 0.25);
  const hornMat = makeMat('#18181B', 0.35, 0.45);
  const fireEyeMat = makeMat('#FEF08A', 0.1, 0.2, '#F97316', 1.8);
  const wingMembrane = makeMat('#991B1B', 0.5, 0.1, '#EA580C', 0.25);

  // Massive blocky Roblox torso & armored golden chest plates
  const torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 5.8), scaleDark);
  torso.position.set(0, 4.4, 0);
  torso.castShadow = true;
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.5), fireEyeMat);
  chestCore.position.set(0, 4.4, 2.95);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 4.8), bellyGold);
  belly.position.set(0, 2.55, 0);
  body.add(torso, chestCore, belly);

  // Blocky dorsal gold spikes along back
  for (let i = 0; i < 4; i += 1) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 4), bellyGold);
    sp.position.set(0, 6.7, -2.0 + i * 1.4);
    body.add(sp);
  }

  // Thick blocky legs
  [
    [-1.7, -1.6],
    [1.7, -1.6],
    [-1.7, 1.6],
    [1.7, 1.6],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1.4), scaleDark);
    leg.position.set(lx, 1.3, lz);
    leg.castShadow = true;
    const claw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.8), hornMat);
    claw.position.set(lx, 0.22, lz + 0.25);
    body.add(leg, claw);
  });

  // Neck + fierce blocky Dragon Head + glowing eyes + horns
  const neck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 2.2), scaleBright);
  neck.position.set(0, 6.4, 2.8);
  neck.rotation.x = 0.28;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.0, 3.2), scaleBright);
  skull.position.set(0, 7.6, 4.2);
  skull.castShadow = true;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.8), bellyGold);
  jaw.position.set(0, 6.45, 4.4);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.22), fireEyeMat);
  eyeL.position.set(-0.92, 7.95, 5.8);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.92;
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.2, 5), hornMat);
  hornL.position.set(-1.1, 9.2, 3.5);
  hornL.rotation.set(-0.55, 0, 0.28);
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.2, 5), hornMat);
  hornR.position.set(1.1, 9.2, 3.5);
  hornR.rotation.set(-0.55, 0, -0.28);
  body.add(neck, skull, jaw, eyeL, eyeR, hornL, hornR);

  // Flapping blocky bat-dragon wings
  const leftWing = new THREE.Group();
  leftWing.position.set(-2.2, 5.8, -0.2);
  const wingArmL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.48, 0.55), hornMat);
  wingArmL.position.set(-2.8, 0.4, 0);
  const wingWebL = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 3.6), wingMembrane);
  wingWebL.position.set(-2.9, 0.1, -1.6);
  leftWing.add(wingArmL, wingWebL);

  const rightWing = new THREE.Group();
  rightWing.position.set(2.2, 5.8, -0.2);
  const wingArmR = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.48, 0.55), hornMat);
  wingArmR.position.set(2.8, 0.4, 0);
  const wingWebR = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 3.6), wingMembrane);
  wingWebR.position.set(2.9, 0.1, -1.6);
  rightWing.add(wingArmR, wingWebR);
  body.add(leftWing, rightWing);

  // Articulated swinging tail
  const tail = new THREE.Group();
  tail.position.set(0, 3.8, -2.9);
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(1.6 - i * 0.25, 1.3 - i * 0.2, 1.8),
      i === 3 ? bellyGold : scaleDark
    );
    seg.position.set(0, -i * 0.15, -0.9 - i * 1.55);
    tail.add(seg);
  }
  body.add(tail);

  return { group, body, leftWing, rightWing, tail, jaw };
}

export function buildTrainingDummyMesh(): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat('#B45309', 0.8, 0.05);
  const darkWood = makeMat('#78350F', 0.85, 0.05);
  const target = makeMat('#EF4444', 0.45, 0.1, '#DC2626', 0.25);
  const white = makeMat('#F8FAFC', 0.5, 0.05);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.28, 12), darkWood);
  base.position.y = 0.14;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.3, 10), wood);
  post.position.y = 1.3;
  post.castShadow = true;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.95, 12), wood);
  chest.position.y = 1.65;
  chest.castShadow = true;
  const bullseye = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), target);
  bullseye.position.set(0, 1.65, 0.45);
  const bullCenter = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), white);
  bullCenter.position.set(0, 1.65, 0.46);
  const arms = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, 0.2), darkWood);
  arms.position.y = 1.85;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), wood);
  head.position.y = 2.48;
  g.add(base, post, chest, bullseye, bullCenter, arms, head);
  return g;
}

export function buildGuideArrowMesh(): THREE.Group {
  const g = new THREE.Group();
  const arrowMat = makeMat('#FACC15', 0.2, 0.2, '#F59E0B', 1.1);
  // Shaft pointing toward +Z local so lookAt aligns directly with target!
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.85), arrowMat);
  shaft.position.set(0, 0, -0.2);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.68, 4), arrowMat);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0, 0.52);
  g.add(shaft, head);
  return g;
}

export interface PedestrianRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

export function buildPedestrianMesh(shirtHex: string, pantsHex: string, skinHex = '#F5CD30'): PedestrianRig {
  const group = new THREE.Group();
  const shirtMat = makeMat(shirtHex, 0.45, 0.04);
  const pantsMat = makeMat(pantsHex, 0.55, 0.04);
  const skinMat = makeMat(skinHex, 0.35, 0.04);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.34), shirtMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.28, 0.72, 0.3);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.17, 0.36, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.17, 0.36, 0);

  const armGeo = new THREE.BoxGeometry(0.24, 0.62, 0.26);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.48, 1.08, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.48, 1.08, 0);

  group.add(torso, head, leftLeg, rightLeg, leftArm, rightArm);
  return { group, leftLeg, rightLeg, leftArm, rightArm };
}


