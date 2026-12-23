import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import {
  animateCharacterRig,
  buildAirplaneMesh,
  buildCharacterRig,
  buildCoinMesh,
  buildGuideArrowMesh,
  buildMotocrossBikeMesh,
  buildPedestrianMesh,
  buildRobloxCloudMesh,
  buildRobloxDragonBossMesh,
  buildRobloxSawahPatchMesh,
  buildRobloxTreeMesh,
  buildSpiderBugMesh,
  buildSportsCarMesh,
  buildTrainingDummyMesh,
  createEmojiBubbleSprite,
  createNameTagSprite,
  type AirplaneRig,
  type CharacterRig,
  type DragonBossRig,
  type MotocrossBikeRig,
  type PedestrianRig,
  type SportsCarRig,
} from './models3d';
import { isCssPortraitRotated } from './orientation';
import type { CharacterId, PlayerSaveData, WorldPlayerState, WorldVehicleKind } from './types';

export type CutscenePhase = 'intro' | 'spider_drop' | 'bite_cough' | 'transform' | 'done';
export type NearBuildingKind = 'shop' | 'dojo' | 'arcade' | 'arena' | null;

export interface OpenWorldHudSnapshot {
  vehicle: WorldVehicleKind;
  districtName: string;
  speedKmh: number;
  altitudeM: number;
  coinsCollected: number;
  nearbyVehicle: WorldVehicleKind | null;
  nearBuilding: NearBuildingKind;
  activeEmote: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  onlineCount: number;
  fps: number;
  isSpiderMode: boolean;
  playerHp: number;
  playerMaxHp: number;
  heroLevel: number;
  heroPower: number;
  cutscenePhase: CutscenePhase;
  cutsceneCaption: string;
  missionStep: number; // 0: shop, 1: dojo train, 2: arcade, 3: dragon boss, 4: free roam
  missionTitle: string;
  missionHint: string;
  trainingHits: number;
  bossHp: number;
  bossMaxHp: number;
  bossDefeated: boolean;
  nearBoss: boolean;
  radarVehicles: Array<{ x: number; z: number; kind: Exclude<WorldVehicleKind, 'foot'> }>;
  radarPeers: Array<{ x: number; z: number; name: string; vehicle: WorldVehicleKind }>;
  radarMission: { x: number; z: number } | null;
}

interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

interface RampDef {
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  height: number;
}

interface ParkedVehicle {
  id: string;
  kind: Exclude<WorldVehicleKind, 'foot'>;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mesh: THREE.Group;
  ring: THREE.Mesh;
}

interface WorldCoin {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

interface PedestrianNpc {
  rig: PedestrianRig;
  x: number;
  z: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

interface TrafficCar {
  rig: SportsCarRig;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  min: number;
  max: number;
  speed: number;
  dir: 1 | -1;
}

interface TrainingDummy {
  mesh: THREE.Group;
  x: number;
  z: number;
  wobble: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  fromBoss: boolean;
}

interface PeerVisual {
  group: THREE.Group;
  charRig: CharacterRig;
  carRig: SportsCarRig;
  crossRig: MotocrossBikeRig;
  planeRig: AirplaneRig;
  nameTag: THREE.Sprite;
  emojiSprite: THREE.Sprite | null;
  lastEmoji: string;
  lastEmojiTs: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  state: WorldPlayerState;
}

interface OpenWorldCallbacks {
  onHudUpdate: (hud: OpenWorldHudSnapshot) => void;
  onCoinEarned: (coinsDelta: number, xpDelta: number) => void;
  onBroadcastState: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vehicle: WorldVehicleKind;
    action: 'idle' | 'run' | 'jump' | 'dance' | 'drive';
    coins: number;
  }) => void;
  onBroadcastEmote: (emoji: string, isDance: boolean) => void;
  onEventToast?: (msg: string) => void;
}

const LANDMARKS = {
  shop: { x: -12, z: 42, buildingX: -24, buildingZ: 42 },
  dojo: { x: 12, z: 42, buildingX: 24, buildingZ: 42 },
  arcade: { x: -12, z: -14, buildingX: -24, buildingZ: -14 },
  arena: { x: 0, z: -90 },
};

function createSkyMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#0284C7') },
      uMid: { value: new THREE.Color('#38BDF8') },
      uHorizon: { value: new THREE.Color('#FEF3C7') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.35, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.35, h));
        col = mix(col, uTop, smoothstep(0.32, 0.95, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createSunHaloTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 252, 220, 1)');
  grad.addColorStop(0.28, 'rgba(253, 224, 71, 0.85)');
  grad.addColorStop(0.6, 'rgba(251, 191, 36, 0.28)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAsphaltTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1E293B';
  for (let i = 0; i < 160; i += 1) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  ctx.fillStyle = '#FACC15';
  for (let y = 12; y < 256; y += 64) {
    ctx.fillRect(122, y, 12, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingTex(baseHex: string, winHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = winHex;
  for (let y = 18; y < 246; y += 34) {
    for (let x = 16; x < 246; x += 36) {
      ctx.globalAlpha = Math.random() < 0.25 ? 0.95 : 0.65;
      ctx.fillRect(x, y, 22, 20);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBillboardTex(title: string, subtitle: string, bgHex: string, borderHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = borderHex;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(subtitle, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTex(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 10;
  ctx.strokeText(text, 256, 68);
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPalmTreeMesh(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.72 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 6.2, 8), trunkMat);
  trunk.position.y = 3.1;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 6; i += 1) {
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 3.2), leafMat);
    const ang = (i / 6) * Math.PI * 2;
    frond.position.set(Math.sin(ang) * 1.4, 6.2, Math.cos(ang) * 1.4);
    frond.rotation.y = ang;
    frond.rotation.x = 0.28;
    g.add(frond);
  }
  return g;
}

export class OpenWorldCityEngine {
  private container: HTMLElement;
  private save: PlayerSaveData;
  private localPlayerId: string;
  private callbacks: OpenWorldCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private isSoftwareGl = false;
  private resizeObserver: ResizeObserver;

  private playerRoot = new THREE.Group();
  private charRig: CharacterRig;
  private activeCharId: CharacterId;
  private activeSkinId: string;
  private carRig: SportsCarRig;
  private crossRig: MotocrossBikeRig;
  private planeRig: AirplaneRig;
  private localEmojiSprite: THREE.Sprite | null = null;
  private localEmojiTimer = 0;
  private activeEmote = '';
  private danceTimer = 0;
  private webShotAnimTimer = 0;
  private webCooldown = 0;

  // Spider Transformation Aura & Cutscene Bug
  private spiderBug: THREE.Group;
  private transformAura: THREE.Mesh;
  private guideArrow: THREE.Group;
  private missionBeacon: THREE.Mesh;
  private sunSprite: THREE.Sprite | null = null;
  private driftingClouds: THREE.Group[] = [];

  // Living city entities
  private colliders: BuildingCollider[] = [];
  private ramps: RampDef[] = [];
  private parkedVehicles: ParkedVehicle[] = [];
  private coins: WorldCoin[] = [];
  private pedestrians: PedestrianNpc[] = [];
  private trafficCars: TrafficCar[] = [];
  private dummies: TrainingDummy[] = [];
  private projectiles: Projectile[] = [];
  private peers = new Map<string, PeerVisual>();
  private textures: THREE.Texture[] = [];
  private oceanMat: THREE.MeshStandardMaterial | null = null;

  // Dragon Boss (Master Naga Roblox!)
  private dragonRig: DragonBossRig;
  private dragonX = LANDMARKS.arena.x;
  private dragonZ = LANDMARKS.arena.z;
  private dragonYaw = 0;
  private bossHp = 500;
  private bossMaxHp = 500;
  private bossDefeated = false;
  private bossFireTimer = 2.4;

  // Hero Progression & Mission State
  private isSpiderMode = false;
  private playerHp = 100;
  private playerMaxHp = 100;
  private heroLevel = 1;
  private heroPower = 25;
  private missionStep = 0; // 0: shop, 1: dojo, 2: arcade, 3: dragon, 4: free roam
  private trainingHits = 0;

  // Origin Cutscene State
  private cutscenePhase: CutscenePhase = 'intro';
  private cutsceneTime = 0;
  private cutsceneCaption = 'Kota 3D yang cerah! Eh... tunggu, ada sesuatu di atas kepala!';
  private spokenStages = new Set<string>();

  // Player Physics State (San Andreas Spawn at Grove Street!)
  private px = 0;
  private py = 0;
  private pz = 68;
  private yaw = Math.PI;
  private speed = 0;
  private vy = 0;
  private pitch = 0;
  private roll = 0;
  private grounded = true;
  private vehicle: WorldVehicleKind = 'foot';
  private coinsCollected = 0;
  private wheelSpin = 0;
  private animTime = 0;
  private footstepTimer = 0;
  private cameraYawOffset = 0;
  private isDraggingCam = false;
  private lastDragX = 0;

  // Timers
  private netSyncTimer = 0;
  private hudThrottle = 0;
  private fpsSamples = 60;
  private engineStarted = false;

  // Inputs
  private keys = new Set<string>();
  private virtualInput = { moveX: 0, moveZ: 0, throttle: 0, steer: 0, pitchCmd: 0 };

  // Loop
  private disposed = false;
  private rafId = 0;
  private timerId = 0;
  private lastTs = 0;

  constructor(
    container: HTMLElement,
    save: PlayerSaveData,
    localPlayerId: string,
    callbacks: OpenWorldCallbacks
  ) {
    this.container = container;
    this.save = save;
    this.localPlayerId = localPlayerId;
    this.callbacks = callbacks;
    this.activeCharId = save.selectedCharacterId;
    this.activeSkinId = save.selectedSkinId;
    this.isSpiderMode = save.selectedCharacterId === 'spider';

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: save.settings.graphicsQuality !== 'lite',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    const maxDpr = save.settings.graphicsQuality === 'ultra' ? 2 : save.settings.graphicsQuality === 'hd' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = save.settings.graphicsQuality !== 'lite';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(gpuStr);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#BAE6FD', 0.0022);

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.2, 700);
    this.camera.position.set(0, 7, 82);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.72;

    // Sunny California / San Andreas golden daylight sky + VISIBLE GLOWING SUN!
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(540, 24, 16), createSkyMat()));
    const sunHaloTex = createSunHaloTex();
    this.textures.push(sunHaloTex);
    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: sunHaloTex, transparent: true, depthWrite: false })
    );
    this.sunSprite.position.set(145, 168, -195);
    this.sunSprite.scale.set(95, 95, 1);
    this.scene.add(this.sunSprite);

    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(16, 18, 18),
      new THREE.MeshBasicMaterial({ color: '#FEF9C3' })
    );
    sunCore.position.copy(this.sunSprite.position);
    this.scene.add(sunCore);

    this.scene.add(new THREE.HemisphereLight('#FEF9C3', '#15803D', 1.12));
    const sun = new THREE.DirectionalLight('#FFF7ED', 2.25);
    sun.position.set(95, 130, 50);
    sun.castShadow = save.settings.graphicsQuality !== 'lite';
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 360;
    sun.shadow.camera.left = -130;
    sun.shadow.camera.right = 130;
    sun.shadow.camera.top = 130;
    sun.shadow.camera.bottom = -130;
    this.scene.add(sun);

    this.buildGtaCityMap();
    this.spawnLivingCityActors();

    // Boss Master Naga Roblox in Arena Naga!
    this.dragonRig = buildRobloxDragonBossMesh();
    this.dragonRig.group.position.set(this.dragonX, 0, this.dragonZ);
    this.dragonRig.group.scale.setScalar(1.25);
    this.scene.add(this.dragonRig.group);

    // Cutscene Spider & Transform Aura
    this.spiderBug = buildSpiderBugMesh();
    this.spiderBug.scale.setScalar(1.35);
    this.spiderBug.visible = false;
    this.scene.add(this.spiderBug);

    this.transformAura = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 20, 16),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        wireframe: true,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.transformAura.visible = false;
    this.scene.add(this.transformAura);

    // Iconic Roblox-style bouncing 3D Guide Arrow above player
    this.guideArrow = buildGuideArrowMesh();
    this.guideArrow.position.set(0, 3.0, 0);
    this.playerRoot.add(this.guideArrow);

    // Tall translucent Mission Beacon column at current target
    this.missionBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.8, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.scene.add(this.missionBeacon);
    this.updateMissionBeacon();

    // Player character + vehicles
    this.charRig = buildCharacterRig(this.activeCharId, this.activeSkinId);
    this.carRig = buildSportsCarMesh('#EF4444');
    this.carRig.group.visible = false;
    this.crossRig = buildMotocrossBikeMesh('#F97316');
    this.crossRig.group.visible = false;
    this.planeRig = buildAirplaneMesh('#FACC15');
    this.planeRig.group.visible = false;

    this.playerRoot.add(this.charRig.root, this.carRig.group, this.crossRig.group, this.planeRig.group);
    this.playerRoot.position.set(this.px, this.py, this.pz);
    this.playerRoot.rotation.y = this.yaw;
    this.scene.add(this.playerRoot);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Trigger opening Spider-Bite Origin Cutscene dubbing safely on start
    this.emitCutsceneVoice('intro', 'Kota 3D yang cerah! Tunggu... ada laba-laba jatuh dari atas!');

    this.emitHud();
    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  private emitCutsceneVoice(stage: CutscenePhase, text: string) {
    if (this.spokenStages.has(stage)) return;
    this.spokenStages.add(stage);
    this.cutsceneCaption = text;
    if (stage === 'bite_cough') {
      audioEngine.playCough();
    } else if (stage === 'transform') {
      audioEngine.playPowerAura();
    }
    audioEngine.speakDubbingId(text);
  }

  public skipCutscene() {
    if (this.cutscenePhase === 'done') return;
    audioEngine.stopDubbing();
    this.cutscenePhase = 'done';
    this.spiderBug.visible = false;
    this.transformAura.visible = false;
    if (!this.isSpiderMode) {
      this.applyCharacterSkin('spider', 'spider_default');
      this.isSpiderMode = true;
    }
    this.emitHud();
  }

  public replayCutscene() {
    audioEngine.stopDubbing();
    this.spokenStages.clear();
    this.cutscenePhase = 'intro';
    this.cutsceneTime = 0;
    this.setVehicle('foot');
    this.px = 0;
    this.py = 0;
    this.pz = 68;
    this.yaw = Math.PI;
    this.applyCharacterSkin(this.save.selectedCharacterId === 'spider' ? 'fictor' : this.save.selectedCharacterId, this.save.selectedCharacterId === 'spider' ? 'fictor_default' : this.save.selectedSkinId);
    this.isSpiderMode = false;
    this.emitCutsceneVoice('intro', 'Kota 3D yang cerah! Tunggu... ada laba-laba jatuh dari atas!');
    this.emitHud();
  }

  public applyCharacterSkin(characterId: CharacterId, skinId: string) {
    this.activeCharId = characterId;
    this.activeSkinId = skinId;
    this.isSpiderMode = characterId === 'spider';
    const parent = this.charRig.root.parent || this.playerRoot;
    parent.remove(this.charRig.root);
    this.charRig = buildCharacterRig(characterId, skinId);
    this.charRig.root.visible = this.vehicle === 'foot' || this.vehicle === 'cross';
    if (this.vehicle === 'cross') {
      this.crossRig.riderSeat.add(this.charRig.root);
    } else {
      this.playerRoot.add(this.charRig.root);
      this.charRig.root.position.set(0, 0, 0);
      this.charRig.root.rotation.set(0, 0, 0);
    }
    this.emitHud();
  }

  public toggleSpiderMode() {
    audioEngine.unlock();
    if (this.isSpiderMode) {
      const fallbackChar = this.save.selectedCharacterId === 'spider' ? 'fictor' : this.save.selectedCharacterId;
      const fallbackSkin = this.save.selectedCharacterId === 'spider' ? 'fictor_default' : this.save.selectedSkinId;
      this.applyCharacterSkin(fallbackChar, fallbackSkin);
      this.callbacks.onEventToast?.('Mode Normal Aktif');
    } else {
      audioEngine.playPowerAura();
      this.applyCharacterSkin('spider', 'spider_default');
      this.callbacks.onEventToast?.('Mode Spider-Hero Aktif! Tekan Jaring untuk menyerang!');
    }
  }

  public notifyShopOpened() {
    if (this.missionStep === 0) {
      this.missionStep = 1;
      this.callbacks.onCoinEarned(150, 80);
      this.callbacks.onEventToast?.('Misi Toko Selesai (+150 Koin)! Ikuti panah ke Dojo Latihan!');
      audioEngine.playReward();
      this.updateMissionBeacon();
      this.emitHud();
    }
  }

  public notifyArcadePlayed() {
    if (this.missionStep === 2) {
      this.missionStep = 3;
      this.callbacks.onCoinEarned(200, 120);
      this.callbacks.onEventToast?.('Misi Arcade Selesai (+200 Koin)! Sekarang lawan BOS MASTER NAGA!');
      audioEngine.playDragonRoar();
      this.updateMissionBeacon();
      this.emitHud();
    }
  }

  public respawnDragonBoss() {
    this.bossHp = this.bossMaxHp;
    this.bossDefeated = false;
    this.dragonRig.group.visible = true;
    this.dragonX = LANDMARKS.arena.x;
    this.dragonZ = LANDMARKS.arena.z;
    audioEngine.playDragonRoar();
    this.callbacks.onEventToast?.('Bos Master Naga Roblox muncul kembali!');
    this.emitHud();
  }

  public triggerWebAttack() {
    if (this.cutscenePhase !== 'done' || this.webCooldown > 0) return;
    audioEngine.unlock();
    audioEngine.playWebShot();
    this.webCooldown = 0.28;
    this.webShotAnimTimer = 0.25;

    const dirX = Math.sin(this.yaw);
    const dirZ = Math.cos(this.yaw);
    const bolt = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: this.isSpiderMode ? '#E0F2FE' : '#FDE047' })
    );
    const sx = this.px + dirX * 1.1;
    const sy = this.py + 1.5;
    const sz = this.pz + dirZ * 1.1;
    bolt.position.set(sx, sy, sz);
    bolt.scale.set(0.9, 0.9, 2.2);
    bolt.rotation.y = this.yaw;
    this.scene.add(bolt);

    this.projectiles.push({
      mesh: bolt,
      x: sx,
      y: sy,
      z: sz,
      vx: dirX * 42,
      vy: 0,
      vz: dirZ * 42,
      life: 1.4,
      fromBoss: false,
    });
  }

  private getMissionMeta(): { title: string; hint: string; target: { x: number; z: number } | null } {
    if (this.missionStep === 0) {
      return {
        title: 'Misi 1: Toko Baju',
        hint: 'Ikuti panah emas ke TOKO BAJU & coba ganti skin!',
        target: { x: LANDMARKS.shop.x, z: LANDMARKS.shop.z },
      };
    }
    if (this.missionStep === 1) {
      return {
        title: `Misi 2: Dojo Latihan (${this.trainingHits}/3)`,
        hint: 'Tembak boneka latihan dengan tombol Jaring!',
        target: { x: LANDMARKS.dojo.x, z: LANDMARKS.dojo.z },
      };
    }
    if (this.missionStep === 2) {
      return {
        title: 'Misi 3: Arcade Mahjong',
        hint: 'Kunjungi ARCADE MAHJONG & main 1 spin (koin game)!',
        target: { x: LANDMARKS.arcade.x, z: LANDMARKS.arcade.z },
      };
    }
    if (this.missionStep === 3 && !this.bossDefeated) {
      return {
        title: 'Misi 4: Bos Master Naga',
        hint: 'Ikuti panah ke ARENA NAGA & kalahkan Naga Roblox!',
        target: { x: this.dragonX, z: this.dragonZ },
      };
    }
    return {
      title: 'Jelajah Bebas Kota 3D',
      hint: 'Naik mobil, cross, pesawat, joget, atau lawan Naga lagi!',
      target: this.bossDefeated ? null : { x: this.dragonX, z: this.dragonZ },
    };
  }

  private updateMissionBeacon() {
    const meta = this.getMissionMeta();
    if (!meta.target) {
      this.missionBeacon.visible = false;
      this.guideArrow.visible = false;
      return;
    }
    this.missionBeacon.visible = true;
    this.guideArrow.visible = true;
    this.missionBeacon.position.set(meta.target.x, 18, meta.target.z);
    const mat = this.missionBeacon.material as THREE.MeshBasicMaterial;
    mat.color.set(this.missionStep === 3 ? '#EF4444' : this.missionStep === 2 ? '#10B981' : '#FACC15');
  }

  private addBuilding(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    roofHex = '#334155',
    hasGlowTrim = false
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.7 })
    );
    roof.position.set(x, h + 0.35, z);
    this.scene.add(roof);

    if (hasGlowTrim) {
      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 0.38, d + 0.6),
        new THREE.MeshBasicMaterial({ color: '#38BDF8' })
      );
      neon.position.set(x, h - 1.2, z);
      this.scene.add(neon);
    }

    this.colliders.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      height: h,
    });
  }

  private addLandmarkSign(x: number, y: number, z: number, tex: THREE.CanvasTexture, rotY = 0) {
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 3.8),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    board.position.set(x, y, z);
    board.rotation.y = rotY;
    this.scene.add(board);
  }

  private addEntranceRing(x: number, z: number, colorHex: string, radius = 3.2) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.45, radius, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.14, z);
    this.scene.add(ring);
  }

  private buildGtaCityMap() {
    const grassMat = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.92 });
    const sandMat = new THREE.MeshStandardMaterial({ color: '#FCD34D', roughness: 0.95 });
    const asphaltTex = createAsphaltTex();
    asphaltTex.repeat.set(1, 14);
    const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.86 });
    const plainRoadMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.86 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.85 });
    const rampMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#EA580C',
      emissiveIntensity: 0.35,
      roughness: 0.45,
    });

    const towerBlueTex = createBuildingTex('#1E293B', '#38BDF8');
    const towerWarmTex = createBuildingTex('#3F3F46', '#FDE68A');
    const towerTealTex = createBuildingTex('#0F172A', '#2DD4BF');
    const signTex = createSignTex('KOTA 3D');
    const shopTex = createBillboardTex('TOKO BAJU', 'SKIN & KOSTUM', '#831843', '#FACC15');
    const dojoTex = createBillboardTex('DOJO LATIHAN', 'TEMBAK DUMMY!', '#7C2D12', '#FDBA74');
    const arcadeTex = createBillboardTex('ARCADE MAHJONG', 'KOIN GAME GRATIS', '#064E3B', '#34D399');
    const bossTex = createBillboardTex('ARENA NAGA', 'BOS MASTER NAGA', '#450A0A', '#F87171');
    this.textures.push(asphaltTex, towerBlueTex, towerWarmTex, towerTealTex, signTex, shopTex, dojoTex, arcadeTex, bossTex);

    const towerMats = [
      new THREE.MeshStandardMaterial({ map: towerBlueTex, roughness: 0.45, metalness: 0.2 }),
      new THREE.MeshStandardMaterial({ map: towerWarmTex, roughness: 0.5, metalness: 0.15 }),
      new THREE.MeshStandardMaterial({ map: towerTealTex, roughness: 0.4, metalness: 0.25 }),
    ];

    // Base lush island landmass (460 x 460)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 1. SANTA MARIA BEACH & OCEAN
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(52, 460), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(-118, 0.02, 0);
    beach.receiveShadow = true;
    this.scene.add(beach);

    this.oceanMat = new THREE.MeshStandardMaterial({
      color: '#0284C7',
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(240, 560), this.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(-260, -0.35, 0);
    this.scene.add(ocean);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(56, 0.75, 11), woodMat);
    pier.position.set(-148, 0.7, 25);
    pier.receiveShadow = true;
    this.scene.add(pier);
    for (let px = -126; px >= -172; px -= 12) {
      [-4.2, 4.2].forEach((pzOff) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.5, 0.65), woodMat);
        post.position.set(px, 0.6, 25 + pzOff);
        this.scene.add(post);
      });
    }
    const umbColors = ['#EF4444', '#38BDF8', '#FACC15', '#EC4899'];
    for (let i = 0; i < 6; i += 1) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), new THREE.MeshStandardMaterial({ color: '#F8FAFC' }));
      const top = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.85, 8), new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length] }));
      const uz = -75 + i * 32;
      pole.position.set(-116, 1.4, uz);
      top.position.set(-116, 2.85, uz);
      this.scene.add(pole, top);
      const palm = buildPalmTreeMesh();
      palm.position.set(-96, 0, uz + 10);
      this.scene.add(palm);
    }

    // 2. WIDE CITY ROAD GRID
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(18, 340), roadMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(0, 0.04, -10);
    nsRoad.receiveShadow = true;
    this.scene.add(nsRoad);

    const nsWest = new THREE.Mesh(new THREE.PlaneGeometry(14, 280), roadMat);
    nsWest.rotation.x = -Math.PI / 2;
    nsWest.position.set(-68, 0.04, -10);
    this.scene.add(nsWest);

    [-65, 0, 55].forEach((rz) => {
      const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(240, 14), plainRoadMat);
      ewRoad.rotation.x = -Math.PI / 2;
      ewRoad.position.set(20, 0.05, rz);
      ewRoad.receiveShadow = true;
      this.scene.add(ewRoad);
    });

    // 3. GROVE STREET CUL-DE-SAC (Spawn)
    const culDeSac = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 0.12, 24), plainRoadMat);
    culDeSac.position.set(0, 0.02, 76);
    culDeSac.receiveShadow = true;
    this.scene.add(culDeSac);

    const groveColors = ['#15803D', '#166534', '#16A34A', '#CA8A04'];
    const houseSpots: Array<[number, number]> = [
      [-28, 72],
      [-26, 94],
      [28, 72],
      [26, 94],
      [0, 106],
    ];
    houseSpots.forEach(([hx, hz], idx) => {
      this.addBuilding(
        hx,
        hz,
        13,
        6.5,
        11,
        new THREE.MeshStandardMaterial({ color: groveColors[idx % groveColors.length], roughness: 0.78 }),
        '#78350F'
      );
      const palm = buildPalmTreeMesh();
      palm.position.set(hx + (hx < 0 ? 9 : -9), 0, hz - 4);
      this.scene.add(palm);
    });

    // 4. INTERACTIVE LANDMARK BUILDINGS: TOKO BAJU, DOJO, ARCADE, ARENA NAGA!
    // Toko Baju (West side near Grove -> Downtown)
    this.addBuilding(
      LANDMARKS.shop.buildingX,
      LANDMARKS.shop.buildingZ,
      14,
      10,
      12,
      new THREE.MeshStandardMaterial({ color: '#BE185D', roughness: 0.42 }),
      '#FACC15',
      true
    );
    this.addLandmarkSign(LANDMARKS.shop.buildingX + 7.2, 8.8, LANDMARKS.shop.buildingZ, shopTex, Math.PI / 2);
    this.addEntranceRing(LANDMARKS.shop.x, LANDMARKS.shop.z, '#FACC15', 3.4);

    // Dojo Latihan (East side opposite Toko Baju)
    this.addBuilding(
      LANDMARKS.dojo.buildingX,
      LANDMARKS.dojo.buildingZ,
      14,
      9,
      14,
      new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.6 }),
      '#F97316',
      false
    );
    this.addLandmarkSign(LANDMARKS.dojo.buildingX - 7.2, 8.2, LANDMARKS.dojo.buildingZ, dojoTex, -Math.PI / 2);
    this.addEntranceRing(LANDMARKS.dojo.x, LANDMARKS.dojo.z, '#FB923C', 3.4);

    // 3 Punchable Training Dummies in Dojo courtyard!
    [36, 42, 48].forEach((dz) => {
      const dm = buildTrainingDummyMesh();
      dm.position.set(14.5, 0, dz);
      dm.rotation.y = -Math.PI / 2;
      this.scene.add(dm);
      this.dummies.push({ mesh: dm, x: 14.5, z: dz, wobble: 0 });
    });

    // Arcade Mahjong Hall (West Downtown)
    this.addBuilding(
      LANDMARKS.arcade.buildingX,
      LANDMARKS.arcade.buildingZ,
      14,
      11,
      14,
      new THREE.MeshStandardMaterial({ color: '#065F46', roughness: 0.38, metalness: 0.2 }),
      '#34D399',
      true
    );
    this.addLandmarkSign(LANDMARKS.arcade.buildingX + 7.2, 9.6, LANDMARKS.arcade.buildingZ, arcadeTex, Math.PI / 2);
    this.addEntranceRing(LANDMARKS.arcade.x, LANDMARKS.arcade.z, '#34D399', 3.4);

    // Arena Naga Battle Ring (North Downtown Avenue)
    const arenaFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 21, 0.35, 32),
      new THREE.MeshStandardMaterial({ color: '#450A0A', roughness: 0.85 })
    );
    arenaFloor.position.set(LANDMARKS.arena.x, 0.1, LANDMARKS.arena.z);
    arenaFloor.receiveShadow = true;
    this.scene.add(arenaFloor);
    const arenaRim = new THREE.Mesh(
      new THREE.RingGeometry(18.5, 20.2, 32),
      new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide })
    );
    arenaRim.rotation.x = -Math.PI / 2;
    arenaRim.position.set(LANDMARKS.arena.x, 0.32, LANDMARKS.arena.z);
    this.scene.add(arenaRim);
    this.addLandmarkSign(LANDMARKS.arena.x, 17, LANDMARKS.arena.z - 20, bossTex, 0);

    // 5. DOWNTOWN SKYSCRAPERS
    const towerSpecs: Array<[number, number, number, number, number]> = [
      [-40, -38, 20, 46, 20],
      [-42, -106, 22, 62, 22],
      [34, -32, 22, 54, 20],
      [42, -106, 22, 72, 22],
      [-42, 22, 16, 28, 16],
      [34, 20, 18, 32, 18],
      [0, -152, 34, 82, 22],
      [-60, -150, 20, 44, 20],
      [60, -150, 20, 38, 20],
    ];
    towerSpecs.forEach(([bx, bz, bw, bh, bd], i) => {
      this.addBuilding(bx, bz, bw, bh, bd, towerMats[i % towerMats.length], '#1E293B', i < 4 || i === 6);
    });

    // Central Downtown Fountain Plaza
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(24, 0.2, 16), sidewalkMat);
    plaza.position.set(16, 0.06, -32);
    this.scene.add(plaza);
    const fountain = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.4, 1.1, 16),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.18, metalness: 0.2 })
    );
    fountain.position.set(16, 0.6, -32);
    this.scene.add(fountain);

    // 6. BANDARA / AIRPORT RUNWAY
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(34, 155), plainRoadMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(126, 0.06, 92);
    runway.receiveShadow = true;
    this.scene.add(runway);
    for (let rz = 26; rz <= 156; rz += 18) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8.5), new THREE.MeshBasicMaterial({ color: '#F8FAFC' }));
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(126, 0.08, rz);
      this.scene.add(dash);
    }
    this.addBuilding(166, 78, 20, 11, 28, new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.6 }), '#475569');
    this.addBuilding(164, 128, 10, 30, 10, new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.5 }), '#0284C7', true);

    // 7. PERBUKITAN HIJAU, SAWAH & SIGN "KOTA 3D"
    const hill1 = new THREE.Mesh(new THREE.ConeGeometry(48, 34, 7), new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.9 }));
    hill1.position.set(138, 12, -125);
    this.scene.add(hill1);

    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 14),
      new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.DoubleSide })
    );
    signPlane.position.set(132, 26, -86);
    signPlane.rotation.y = -0.35;
    this.scene.add(signPlane);

    for (let sx = 86; sx <= 160; sx += 26) {
      const sawah = buildRobloxSawahPatchMesh(22, 18);
      sawah.position.set(sx, 0.1, -36);
      this.scene.add(sawah);
    }
    for (let i = 0; i < 24; i += 1) {
      const t = buildRobloxTreeMesh(i);
      const tx = i < 12 ? 78 + (i % 4) * 26 : -88 + (i % 3) * 18;
      const tz = i < 12 ? -10 - Math.floor(i / 4) * 32 : -130 + Math.floor((i - 12) / 3) * 58;
      t.position.set(tx, 0, tz);
      t.scale.setScalar(1.15 + (i % 3) * 0.25);
      this.scene.add(t);
    }

    // Animated drifting blocky clouds!
    for (let c = 0; c < 18; c += 1) {
      const cloud = buildRobloxCloudMesh();
      cloud.position.set(-200 + (c % 6) * 84, 62 + (c % 3) * 19, -180 + Math.floor(c / 6) * 125);
      cloud.scale.setScalar(2.4 + (c % 2) * 0.8);
      this.scene.add(cloud);
      this.driftingClouds.push(cloud);
    }

    // 8. STUNT JUMP RAMPS
    const rampSpots: Array<[number, number, number, number, number]> = [
      [0, 18, 4.2, 5.5, 3.2],
      [-68, -28, 4.0, 5.5, 3.0],
      [126, 48, 5.0, 6.5, 3.6],
      [62, 0, 4.2, 5.5, 2.8],
    ];
    for (const [rx, rz, halfW, halfL, height] of rampSpots) {
      const wedge = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.6, halfL * 2), rampMat);
      wedge.position.set(rx, height * 0.45, rz);
      wedge.rotation.x = Math.atan2(height, halfL * 2);
      wedge.castShadow = true;
      this.scene.add(wedge);
      this.ramps.push({ x: rx, z: rz, halfW, halfL, height });
    }

    // 9. PARKED DRIVEABLE VEHICLES
    this.spawnParkedVehicle('v_car_grove', 'car', -6, 0, 68, Math.PI, '#EF4444');
    this.spawnParkedVehicle('v_car_dt', 'car', 6, 0, -10, 0, '#38BDF8');
    this.spawnParkedVehicle('v_cross_grove', 'cross', 6, 0, 68, Math.PI, '#F97316');
    this.spawnParkedVehicle('v_cross_hill', 'cross', 98, 0, -22, 0.6, '#22C55E');
    this.spawnParkedVehicle('v_plane_air', 'plane', 126, 0, 132, Math.PI, '#FACC15');

    // 10. COLLECTIBLE COINS & SKY RINGS
    const coinCoords: Array<[number, number, number]> = [
      [0, 1.3, 42],
      [0, 1.3, 30],
      [0, 4.8, 12],
      [0, 1.3, -55],
      [-12, 1.3, 42],
      [12, 1.3, 42],
      [-12, 1.3, -14],
      [-68, 1.3, 10],
      [-68, 1.3, -45],
      [-118, 1.3, 25],
      [-148, 2.2, 25],
      [126, 1.5, 95],
      [126, 26, 20],
      [40, 32, -65],
      [98, 1.4, -36],
      [128, 1.4, -36],
    ];
    for (const [cx, cy, cz] of coinCoords) {
      const m = buildCoinMesh();
      m.position.set(cx, cy, cz);
      m.scale.setScalar(cy > 10 ? 2.4 : 1.2);
      this.scene.add(m);
      this.coins.push({ mesh: m, x: cx, y: cy, z: cz, collected: false });
    }
  }

  private spawnLivingCityActors() {
    // 18 Walking Blocky NPC Pedestrians (orang jalan!)
    const shirts = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#F8FAFC', '#06B6D4'];
    const pants = ['#1E293B', '#334155', '#1D4ED8', '#3F3F46'];
    const routes: Array<[number, number, number, number]> = [
      [-10.5, 62, -10.5, -52],
      [10.5, -48, 10.5, 60],
      [-10.5, 20, -10.5, 52],
      [10.5, 50, 10.5, -24],
      [-58, 48, -58, -58],
      [-78, -55, -78, 48],
      [-106, -40, -106, 60],
      [-112, 55, -112, -35],
      [-18, 60, 18, 60],
      [-32, -6, 38, -6],
      [38, 6, -34, 6],
      [-30, -58, 42, -58],
      [42, -72, -30, -72],
      [-16, 48, -16, 78],
      [16, 76, 16, 48],
      [-124, 21, -158, 21],
      [78, -8, 118, -8],
      [-52, 8, -90, 8],
    ];
    routes.forEach(([ax, az, bx, bz], i) => {
      const rig = buildPedestrianMesh(shirts[i % shirts.length], pants[i % pants.length]);
      const t = (i * 0.31) % 1;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      rig.group.position.set(x, 0, z);
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        x,
        z,
        ax,
        az,
        bx,
        bz,
        t,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.045 + (i % 4) * 0.014,
        phase: i * 1.1,
      });
    });

    // 8 Colorful AI Traffic Cars (pengemudi!) cruising cleanly on roads
    const carColors = ['#EF4444', '#38BDF8', '#FACC15', '#10B981', '#A855F7', '#F97316', '#EC4899', '#F8FAFC'];
    const trafficDefs: Array<{ axis: 'x' | 'z'; lanePos: number; min: number; max: number; start: number; speed: number; dir: 1 | -1 }> = [
      { axis: 'x', lanePos: -3.2, min: -85, max: 110, start: -40, speed: 15, dir: 1 },
      { axis: 'x', lanePos: 3.2, min: -85, max: 110, start: 60, speed: 13, dir: -1 },
      { axis: 'x', lanePos: 51.8, min: -85, max: 95, start: 20, speed: 12, dir: 1 },
      { axis: 'x', lanePos: 58.2, min: -85, max: 95, start: -50, speed: 14, dir: -1 },
      { axis: 'x', lanePos: -68.2, min: -85, max: 105, start: 10, speed: 16, dir: 1 },
      { axis: 'x', lanePos: -61.8, min: -85, max: 105, start: -30, speed: 13, dir: -1 },
      { axis: 'z', lanePos: -64.8, min: -120, max: 110, start: -60, speed: 17, dir: 1 },
      { axis: 'z', lanePos: -71.2, min: -120, max: 110, start: 50, speed: 15, dir: -1 },
    ];
    trafficDefs.forEach((def, idx) => {
      const rig = buildSportsCarMesh(carColors[idx % carColors.length]);
      if (def.axis === 'x') {
        rig.group.position.set(def.start, 0, def.lanePos);
        rig.group.rotation.y = def.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        rig.group.position.set(def.lanePos, 0, def.start);
        rig.group.rotation.y = def.dir === 1 ? 0 : Math.PI;
      }
      this.scene.add(rig.group);
      this.trafficCars.push({
        rig,
        axis: def.axis,
        lanePos: def.lanePos,
        pos: def.start,
        min: def.min,
        max: def.max,
        speed: def.speed,
        dir: def.dir,
      });
    });
  }

  private spawnParkedVehicle(
    id: string,
    kind: Exclude<WorldVehicleKind, 'foot'>,
    x: number,
    y: number,
    z: number,
    yaw: number,
    colorHex: string
  ) {
    let mesh: THREE.Group;
    if (kind === 'car') mesh = buildSportsCarMesh(colorHex).group;
    else if (kind === 'cross') mesh = buildMotocrossBikeMesh(colorHex).group;
    else mesh = buildAirplaneMesh(colorHex).group;

    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(kind === 'plane' ? 4.8 : 2.2, kind === 'plane' ? 5.4 : 2.65, 24),
      new THREE.MeshBasicMaterial({
        color: kind === 'car' ? '#38BDF8' : kind === 'cross' ? '#F97316' : '#FACC15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.14, z);
    this.scene.add(ring);

    this.parkedVehicles.push({ id, kind, x, y, z, yaw, mesh, ring });
  }

  private getDistrictName(x: number, z: number): string {
    if (Math.hypot(x - LANDMARKS.arena.x, z - LANDMARKS.arena.z) < 26) return 'Arena Naga Roblox';
    if (Math.hypot(x - LANDMARKS.shop.x, z - LANDMARKS.shop.z) < 12) return 'Toko Baju & Skin';
    if (Math.hypot(x - LANDMARKS.dojo.x, z - LANDMARKS.dojo.z) < 12) return 'Dojo Latihan Hero';
    if (Math.hypot(x - LANDMARKS.arcade.x, z - LANDMARKS.arcade.z) < 12) return 'Arcade Mahjong';
    if (x < -92) return 'Pantai Santa Maria';
    if (x > 82 && z > 12) return 'Bandara Kota 3D';
    if (x > 65 && z <= -12) return 'Bukit & Sawah Hijau';
    if (z > 52 && Math.abs(x) < 60) return 'Grove Street';
    return 'Pusat Kota Downtown';
  }

  private getNearBuilding(): NearBuildingKind {
    if (Math.hypot(this.px - LANDMARKS.shop.x, this.pz - LANDMARKS.shop.z) < 9) return 'shop';
    if (Math.hypot(this.px - LANDMARKS.dojo.x, this.pz - LANDMARKS.dojo.z) < 10) return 'dojo';
    if (Math.hypot(this.px - LANDMARKS.arcade.x, this.pz - LANDMARKS.arcade.z) < 9) return 'arcade';
    if (Math.hypot(this.px - LANDMARKS.arena.x, this.pz - LANDMARKS.arena.z) < 26) return 'arena';
    return null;
  }

  private ensureEngineSound(kind: WorldVehicleKind) {
    if (kind === 'foot') {
      if (this.engineStarted) {
        audioEngine.stopMotocrossEngine();
        this.engineStarted = false;
      }
      return;
    }
    audioEngine.unlock();
    if (!this.engineStarted) {
      audioEngine.startMotocrossEngine();
      this.engineStarted = true;
    }
  }

  public setVehicle(kind: WorldVehicleKind) {
    if (this.vehicle === kind) return;
    this.vehicle = kind;
    this.speed = 0;
    this.vy = 0;
    this.pitch = 0;
    this.roll = 0;
    this.danceTimer = 0;

    this.charRig.root.visible = kind === 'foot' || kind === 'cross';
    this.carRig.group.visible = kind === 'car';
    this.crossRig.group.visible = kind === 'cross';
    this.planeRig.group.visible = kind === 'plane';

    if (kind === 'cross') {
      this.crossRig.riderSeat.add(this.charRig.root);
    } else if (kind === 'foot') {
      this.playerRoot.add(this.charRig.root);
      this.charRig.root.position.set(0, 0, 0);
      this.charRig.root.rotation.set(0, 0, 0);
      if (this.py > 4) this.py = 0.5;
    } else if (kind === 'plane') {
      if (this.py < 2.0 && Math.abs(this.px) < 65) {
        this.px = 126;
        this.pz = 132;
        this.yaw = Math.PI;
      }
      audioEngine.playMotocrossRevBlip();
    } else if (kind === 'car') {
      audioEngine.playCarHorn();
    }

    this.ensureEngineSound(kind);
    this.emitHud();
  }

  public enterOrExitNearbyVehicle() {
    if (this.vehicle !== 'foot') {
      this.setVehicle('foot');
      return;
    }
    const near = this.findNearbyVehicle();
    if (near) this.setVehicle(near.kind);
  }

  private findNearbyVehicle(): ParkedVehicle | null {
    let best: ParkedVehicle | null = null;
    let bestDist = 7.5;
    for (const v of this.parkedVehicles) {
      const d = Math.hypot(this.px - v.x, this.pz - v.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  public triggerEmote(emoji: string, isDance = false) {
    audioEngine.unlock();
    audioEngine.playEmoteChime();
    this.activeEmote = emoji;
    this.localEmojiTimer = 4.2;
    if (isDance) {
      if (this.vehicle !== 'foot') this.setVehicle('foot');
      this.danceTimer = 4.5;
    }
    this.attachEmojiBubble(this.playerRoot, emoji, true);
    this.callbacks.onBroadcastEmote(emoji, isDance);
    this.emitHud();
  }

  private attachEmojiBubble(parent: THREE.Group, emoji: string, isLocal: boolean) {
    if (isLocal && this.localEmojiSprite) {
      this.localEmojiSprite.parent?.remove(this.localEmojiSprite);
      this.localEmojiSprite.material.map?.dispose();
      this.localEmojiSprite.material.dispose();
      this.localEmojiSprite = null;
    }
    const sp = createEmojiBubbleSprite(emoji);
    sp.position.set(0, this.vehicle === 'plane' ? 4.4 : 3.2, 0);
    parent.add(sp);
    if (isLocal) this.localEmojiSprite = sp;
  }

  public updatePeers(players: WorldPlayerState[]) {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (p.playerId === this.localPlayerId) continue;
      aliveIds.add(p.playerId);
      let pv = this.peers.get(p.playerId);
      if (!pv) {
        const g = new THREE.Group();
        const charRig = buildCharacterRig(p.characterId, p.skinId);
        const carRig = buildSportsCarMesh('#06B6D4');
        const crossRig = buildMotocrossBikeMesh('#10B981');
        const planeRig = buildAirplaneMesh('#A855F7');
        const nameTag = createNameTagSprite(p.name);
        nameTag.position.set(0, 2.75, 0);
        carRig.group.visible = false;
        crossRig.group.visible = false;
        planeRig.group.visible = false;
        g.add(charRig.root, carRig.group, crossRig.group, planeRig.group, nameTag);
        g.position.set(p.x, p.y, p.z);
        this.scene.add(g);
        pv = {
          group: g,
          charRig,
          carRig,
          crossRig,
          planeRig,
          nameTag,
          emojiSprite: null,
          lastEmoji: '',
          lastEmojiTs: 0,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          state: p,
        };
        this.peers.set(p.playerId, pv);
      }
      pv.state = p;
      pv.targetX = p.x;
      pv.targetY = p.y;
      pv.targetZ = p.z;
      pv.targetYaw = p.yaw;

      pv.charRig.root.visible = p.vehicle === 'foot' || p.vehicle === 'cross';
      pv.carRig.group.visible = p.vehicle === 'car';
      pv.crossRig.group.visible = p.vehicle === 'cross';
      pv.planeRig.group.visible = p.vehicle === 'plane';
      if (p.vehicle === 'cross') {
        pv.crossRig.riderSeat.add(pv.charRig.root);
      } else if (p.vehicle === 'foot') {
        pv.group.add(pv.charRig.root);
        pv.charRig.root.position.set(0, 0, 0);
        pv.charRig.root.rotation.set(0, 0, 0);
      }

      if (p.emoteEmoji && p.emoteTs !== pv.lastEmojiTs) {
        pv.lastEmoji = p.emoteEmoji;
        pv.lastEmojiTs = p.emoteTs;
        if (pv.emojiSprite) {
          pv.emojiSprite.parent?.remove(pv.emojiSprite);
          pv.emojiSprite.material.map?.dispose();
          pv.emojiSprite.material.dispose();
        }
        const sp = createEmojiBubbleSprite(p.emoteEmoji);
        sp.position.set(0, 3.65, 0);
        pv.group.add(sp);
        pv.emojiSprite = sp;
      }
    }

    for (const [id, pv] of this.peers.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(pv.group);
        this.peers.delete(id);
      }
    }
  }

  public setVirtualInput(partial: Partial<typeof this.virtualInput>) {
    this.virtualInput = { ...this.virtualInput, ...partial };
  }

  public triggerJumpOrHorn() {
    if (this.cutscenePhase !== 'done') return;
    if (this.vehicle === 'car') {
      audioEngine.unlock();
      audioEngine.playCarHorn();
      return;
    }
    if (this.vehicle === 'foot' && this.grounded) {
      this.vy = this.isSpiderMode ? 14.5 : 11.4;
      this.grounded = false;
      this.danceTimer = 0;
      audioEngine.playJump();
    } else if (this.vehicle === 'cross' && this.grounded) {
      this.vy = 12.8;
      this.grounded = false;
      audioEngine.playMotocrossRevBlip();
      audioEngine.playSpring();
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);
    if (k === ' ') this.triggerJumpOrHorn();
    if (k === 'e') this.enterOrExitNearbyVehicle();
    if (k === 'f') this.triggerWebAttack();
    if (k === 'h' && this.vehicle === 'car') audioEngine.playCarHorn();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isDraggingCam = true;
    this.lastDragX = isCssPortraitRotated() ? e.clientY : e.clientX;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const coord = isCssPortraitRotated() ? e.clientY : e.clientX;
    const dx = coord - this.lastDragX;
    this.lastDragX = coord;
    this.cameraYawOffset -= dx * 0.0055;
  };

  private handlePointerUp = () => {
    this.isDraggingCam = false;
  };

  private resolveBuildingCollision(nextX: number, nextZ: number, radius: number): { x: number; z: number } {
    let rx = Math.max(-195, Math.min(195, nextX));
    let rz = Math.max(-195, Math.min(195, nextZ));
    for (const c of this.colliders) {
      if (this.py >= c.height + 0.5) continue;
      if (rx + radius > c.minX && rx - radius < c.maxX && rz + radius > c.minZ && rz - radius < c.maxZ) {
        const dL = Math.abs(rx + radius - c.minX);
        const dR = Math.abs(c.maxX - (rx - radius));
        const dT = Math.abs(rz + radius - c.minZ);
        const dB = Math.abs(c.maxZ - (rz - radius));
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) rx = c.minX - radius;
        else if (m === dR) rx = c.maxX + radius;
        else if (m === dT) rz = c.minZ - radius;
        else rz = c.maxZ + radius;
      }
    }
    return { x: rx, z: rz };
  }

  private sampleRampHeight(x: number, z: number): number {
    for (const r of this.ramps) {
      if (Math.abs(x - r.x) <= r.halfW && Math.abs(z - r.z) <= r.halfL) {
        const f = Math.max(0, Math.min(1, (r.z + r.halfL - z) / (r.halfL * 2)));
        return f * r.height;
      }
    }
    return 0;
  }

  private stepLivingWorld(dt: number) {
    // 1. Drifting clouds across sky
    for (const c of this.driftingClouds) {
      c.position.x += dt * 2.2;
      if (c.position.x > 240) c.position.x = -240;
    }

    // 2. Pedestrians strolling sidewalks
    for (const p of this.pedestrians) {
      p.t += p.dir * p.speed * dt;
      if (p.t >= 1) {
        p.t = 1;
        p.dir = -1;
      } else if (p.t <= 0) {
        p.t = 0;
        p.dir = 1;
      }
      const nx = p.ax + (p.bx - p.ax) * p.t;
      const nz = p.az + (p.bz - p.az) * p.t;
      const dx = (p.bx - p.ax) * p.dir;
      const dz = (p.bz - p.az) * p.dir;
      p.x = nx;
      p.z = nz;
      p.rig.group.position.set(nx, 0, nz);
      p.rig.group.rotation.y = Math.atan2(dx, dz);
      const sw = Math.sin(this.animTime * 6.5 + p.phase) * 0.55;
      p.rig.leftLeg.rotation.x = sw;
      p.rig.rightLeg.rotation.x = -sw;
      p.rig.leftArm.rotation.x = -sw * 0.85;
      p.rig.rightArm.rotation.x = sw * 0.85;
    }

    // 3. AI Traffic Driver Cars
    for (const tc of this.trafficCars) {
      tc.pos += tc.dir * tc.speed * dt;
      if (tc.pos > tc.max) tc.pos = tc.min;
      if (tc.pos < tc.min) tc.pos = tc.max;
      if (tc.axis === 'x') tc.rig.group.position.set(tc.pos, 0, tc.lanePos);
      else tc.rig.group.position.set(tc.lanePos, 0, tc.pos);
      const spin = this.animTime * tc.speed * 0.9;
      tc.rig.wheels.forEach((w) => (w.rotation.x = spin));
    }

    // 4. Training Dummy wobbles
    for (const d of this.dummies) {
      if (d.wobble > 0) {
        d.wobble = Math.max(0, d.wobble - dt * 2.8);
        d.mesh.rotation.z = Math.sin(this.animTime * 28) * d.wobble * 0.35;
      } else {
        d.mesh.rotation.z = 0;
      }
    }

    // 5. Boss Master Naga Roblox animation & AI!
    if (!this.bossDefeated) {
      const distPlayer = Math.hypot(this.px - this.dragonX, this.pz - this.dragonZ);
      const patrolAng = this.animTime * 0.45;
      if (distPlayer < 32 && this.cutscenePhase === 'done') {
        this.dragonYaw = Math.atan2(this.px - this.dragonX, this.pz - this.dragonZ);
        this.bossFireTimer -= dt;
        if (this.bossFireTimer <= 0) {
          this.bossFireTimer = 2.6;
          audioEngine.playDragonRoar();
          const fDirX = Math.sin(this.dragonYaw);
          const fDirZ = Math.cos(this.dragonYaw);
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.85, 12, 12),
            new THREE.MeshBasicMaterial({ color: '#F97316' })
          );
          const fx = this.dragonX + fDirX * 5.2;
          const fy = 4.2;
          const fz = this.dragonZ + fDirZ * 5.2;
          orb.position.set(fx, fy, fz);
          this.scene.add(orb);
          this.projectiles.push({
            mesh: orb,
            x: fx,
            y: fy,
            z: fz,
            vx: fDirX * 19,
            vy: -1.1,
            vz: fDirZ * 19,
            life: 2.2,
            fromBoss: true,
          });
        }
      } else {
        this.dragonX = LANDMARKS.arena.x + Math.cos(patrolAng) * 8;
        this.dragonZ = LANDMARKS.arena.z + Math.sin(patrolAng) * 6;
        this.dragonYaw = -patrolAng;
      }
      this.dragonRig.group.position.set(this.dragonX, Math.sin(this.animTime * 3.2) * 0.65, this.dragonZ);
      this.dragonRig.group.rotation.y = this.dragonYaw;
      const flap = Math.sin(this.animTime * 5.5) * 0.45;
      this.dragonRig.leftWing.rotation.z = flap;
      this.dragonRig.rightWing.rotation.z = -flap;
      this.dragonRig.tail.rotation.y = Math.sin(this.animTime * 4) * 0.25;
      this.dragonRig.jaw.rotation.x = Math.max(0, Math.sin(this.animTime * 2.5)) * 0.16;
    }

    // 6. Projectiles (Hero Web-Bolts & Dragon Fire Orbs)
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, Math.max(0.4, pr.y), pr.z);

      let remove = pr.life <= 0;

      if (!pr.fromBoss) {
        // Hit Dojo training dummies!
        for (const dm of this.dummies) {
          if (Math.hypot(pr.x - dm.x, pr.z - dm.z) < 2.2) {
            dm.wobble = 1;
            this.trainingHits += 1;
            this.heroPower += 6;
            if (this.trainingHits % 3 === 0) this.heroLevel += 1;
            audioEngine.playHit();
            this.callbacks.onCoinEarned(30, 25);
            if (this.missionStep === 1 && this.trainingHits >= 3) {
              this.missionStep = 2;
              this.callbacks.onEventToast?.('Latihan Selesai (+Power)! Ikuti panah ke ARCADE MAHJONG!');
              audioEngine.playReward();
              this.updateMissionBeacon();
            }
            remove = true;
            break;
          }
        }
        // Hit Bos Master Naga Roblox!
        if (!remove && !this.bossDefeated && Math.hypot(pr.x - this.dragonX, pr.z - this.dragonZ) < 6.8) {
          const dmg = this.isSpiderMode ? this.heroPower * 2 : this.heroPower;
          this.bossHp = Math.max(0, this.bossHp - dmg);
          audioEngine.playHit();
          remove = true;
          if (this.bossHp <= 0) {
            this.bossDefeated = true;
            this.dragonRig.group.visible = false;
            audioEngine.playLevelClear();
            this.callbacks.onCoinEarned(1000, 500);
            this.callbacks.onEventToast?.('VICTORY! Master Naga Kalah! +1.000 Koin & +500 XP!');
            if (this.missionStep === 3) {
              this.missionStep = 4;
              this.updateMissionBeacon();
            }
          }
        }
      } else {
        // Dragon fireball hitting player
        if (Math.hypot(pr.x - this.px, pr.z - this.pz) < 2.2 && Math.abs(pr.y - (this.py + 1.2)) < 2.4) {
          this.playerHp = Math.max(0, this.playerHp - 18);
          audioEngine.playHit();
          remove = true;
          if (this.playerHp <= 0) {
            this.playerHp = this.playerMaxHp;
            this.px = 0;
            this.pz = 68;
            this.callbacks.onEventToast?.('HP Habis! Kamu pulih di Grove Street!');
          }
        }
      }

      if (remove) {
        this.scene.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepSimulation(dt: number) {
    this.animTime += dt;
    if (this.webCooldown > 0) this.webCooldown -= dt;
    if (this.webShotAnimTimer > 0) this.webShotAnimTimer -= dt;

    this.stepLivingWorld(dt);

    // ---- OPENING SPIDER-BITE ORIGIN CUTSCENE ----
    if (this.cutscenePhase !== 'done') {
      this.cutsceneTime += dt;
      if (this.cutsceneTime < 2.5) {
        this.cutscenePhase = 'intro';
        animateCharacterRig(this.charRig, 'Idle', this.animTime, dt);
        this.spiderBug.visible = false;
        this.camera.position.set(this.px + Math.sin(this.cutsceneTime * 0.7) * 5.2, 3.6, this.pz + 5.8);
        this.camera.lookAt(this.px, 1.6, this.pz);
      } else if (this.cutsceneTime < 5.2) {
        this.cutscenePhase = 'spider_drop';
        this.emitCutsceneVoice('spider_drop', 'Awas! Laba-laba bercahaya turun dari langit dan menggigit!');
        this.spiderBug.visible = true;
        const dropFrac = Math.min(1, (this.cutsceneTime - 2.5) / 1.9);
        const sy = 5.5 - dropFrac * 3.85;
        this.spiderBug.position.set(this.px + 0.15, sy, this.pz + 0.2);
        this.spiderBug.rotation.y = this.animTime * 4;
        animateCharacterRig(this.charRig, 'Idle', this.animTime, dt);
        this.camera.position.set(this.px + 3.2, 3.1, this.pz + 4.2);
        this.camera.lookAt(this.px, 1.8, this.pz);
      } else if (this.cutsceneTime < 8.6) {
        this.cutscenePhase = 'bite_cough';
        this.emitCutsceneVoice('bite_cough', 'Uhuk! Uhuk! Kok leherku panas banget ya... uhuk!');
        this.spiderBug.visible = false;
        animateCharacterRig(this.charRig, 'Cough', this.animTime, dt);
        this.camera.position.set(this.px + Math.sin(this.animTime * 10) * 0.08, 2.2, this.pz + 4.2);
        this.camera.lookAt(this.px, 1.35, this.pz);
      } else if (this.cutsceneTime < 11.8) {
        this.cutscenePhase = 'transform';
        if (!this.isSpiderMode) {
          this.applyCharacterSkin('spider', 'spider_default');
          this.isSpiderMode = true;
        }
        this.emitCutsceneVoice('transform', 'Wah! Kekuatan laba-laba hadir di dalam diriku!');
        this.transformAura.visible = true;
        this.transformAura.position.set(this.px, 1.3, this.pz);
        this.transformAura.rotation.y = this.animTime * 4;
        const s = 0.8 + Math.sin(this.animTime * 10) * 0.25;
        this.transformAura.scale.setScalar(s);
        animateCharacterRig(this.charRig, 'Victory', this.animTime, dt);
        this.camera.position.set(this.px + Math.sin(this.cutsceneTime * 1.4) * 5.2, 3.0, this.pz + 5.2);
        this.camera.lookAt(this.px, 1.6, this.pz);
      } else {
        this.skipCutscene();
      }
      this.playerRoot.position.set(this.px, this.py, this.pz);
      this.playerRoot.rotation.y = this.yaw;
      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.1) {
        this.hudThrottle = 0;
        this.emitHud();
      }
      return;
    }

    // ---- NORMAL PLAYABLE OPEN WORLD CONTROLS ----
    let gas = this.virtualInput.throttle;
    let steer = this.virtualInput.steer;
    let moveX = this.virtualInput.moveX;
    let moveZ = this.virtualInput.moveZ;
    let pitchCmd = this.virtualInput.pitchCmd;

    if (this.keys.has('w') || this.keys.has('arrowup')) {
      gas += 1;
      moveZ -= 1;
    }
    if (this.keys.has('s') || this.keys.has('arrowdown')) {
      gas -= 1;
      moveZ += 1;
    }
    if (this.keys.has('a') || this.keys.has('arrowleft')) {
      steer -= 1;
      moveX -= 1;
    }
    if (this.keys.has('d') || this.keys.has('arrowright')) {
      steer += 1;
      moveX += 1;
    }
    if (this.keys.has('q')) pitchCmd -= 1;
    if (this.keys.has('r')) pitchCmd += 1;

    gas = Math.max(-1, Math.min(1, gas));
    steer = Math.max(-1, Math.min(1, steer));
    moveX = Math.max(-1, Math.min(1, moveX));
    moveZ = Math.max(-1, Math.min(1, moveZ));

    let action: 'idle' | 'run' | 'jump' | 'dance' | 'drive' = 'idle';

    if (this.vehicle === 'foot') {
      const mag = Math.hypot(moveX, moveZ);
      if (mag > 0.12) {
        this.danceTimer = 0;
        const speedFoot = this.isSpiderMode ? 14.2 : 11.0;
        const sin = Math.sin(this.cameraYawOffset);
        const cos = Math.cos(this.cameraYawOffset);
        const wx = (moveX * cos + moveZ * sin) / mag;
        const wz = (-moveX * sin + moveZ * cos) / mag;
        const next = this.resolveBuildingCollision(this.px + wx * speedFoot * dt, this.pz + wz * speedFoot * dt, 0.7);
        this.px = next.x;
        this.pz = next.z;
        const targetYaw = Math.atan2(wx, wz);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 12);
        this.speed = speedFoot;
        action = this.grounded ? 'run' : 'jump';
        this.footstepTimer += dt;
        if (this.grounded && this.footstepTimer >= 0.25) {
          this.footstepTimer = 0;
          audioEngine.playFootstep(this.px < -95 ? 'wood' : 'asphalt', 0.65);
        }
      } else {
        this.speed = 0;
        action = this.danceTimer > 0 ? 'dance' : this.grounded ? 'idle' : 'jump';
      }

      const groundY = this.sampleRampHeight(this.px, this.pz);
      this.vy -= 26 * dt;
      this.py += this.vy * dt;
      if (this.py <= groundY) {
        this.py = groundY;
        this.vy = 0;
        this.grounded = true;
      }

      if (this.danceTimer > 0) this.danceTimer -= dt;
      animateCharacterRig(
        this.charRig,
        this.webShotAnimTimer > 0
          ? 'WebShot'
          : action === 'dance'
            ? 'Dance'
            : action === 'jump'
              ? 'Jump'
              : action === 'run'
                ? 'Run'
                : 'Idle',
        this.animTime,
        dt
      );
    } else if (this.vehicle === 'car' || this.vehicle === 'cross') {
      action = 'drive';
      const maxSpd = this.vehicle === 'car' ? 38 : 30;
      const accel = this.vehicle === 'car' ? 26 : 24;
      if (gas > 0) this.speed = Math.min(maxSpd, this.speed + accel * dt);
      else if (gas < 0) this.speed = Math.max(-14, this.speed - 28 * dt);
      else this.speed *= Math.pow(0.28, dt);

      const turnRate = this.vehicle === 'car' ? 2.1 : 2.5;
      const dirSign = this.speed >= -0.2 ? 1 : -1;
      if (Math.abs(this.speed) > 0.4) {
        this.yaw -= steer * turnRate * dirSign * dt * Math.min(1, Math.abs(this.speed) / 8);
      }

      const nx = this.px + Math.sin(this.yaw) * this.speed * dt;
      const nz = this.pz + Math.cos(this.yaw) * this.speed * dt;
      const resolved = this.resolveBuildingCollision(nx, nz, this.vehicle === 'car' ? 1.45 : 0.9);
      this.px = resolved.x;
      this.pz = resolved.z;

      const groundY = this.sampleRampHeight(this.px, this.pz);
      if (groundY > 1.8 && Math.abs(this.speed) > 15 && this.grounded) {
        this.vy = 11.5;
        this.grounded = false;
        audioEngine.playSpring();
      }
      this.vy -= 28 * dt;
      this.py += this.vy * dt;
      if (this.py <= groundY) {
        this.py = groundY;
        this.vy = 0;
        this.grounded = true;
      }

      this.roll += (steer * (this.vehicle === 'cross' ? -0.26 : -0.08) - this.roll) * Math.min(1, dt * 8);
      this.pitch += (0 - this.pitch) * Math.min(1, dt * 10);

      this.wheelSpin += this.speed * dt * 1.9;
      if (this.vehicle === 'car') {
        this.carRig.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));
      } else {
        this.crossRig.frontWheel.rotation.x = this.wheelSpin;
        this.crossRig.rearWheel.rotation.x = this.wheelSpin;
        animateCharacterRig(this.charRig, 'Ride', this.animTime, dt);
      }

      audioEngine.updateVehicleEngine(
        this.vehicle,
        gas > 0 ? gas : 0,
        Math.min(1.2, Math.abs(this.speed) / maxSpd),
        !this.grounded,
        false
      );
    } else if (this.vehicle === 'plane') {
      action = 'drive';
      if (gas > 0) this.speed = Math.min(54, this.speed + 26 * dt);
      else if (gas < 0) this.speed = Math.max(0, this.speed - 24 * dt);
      else this.speed *= Math.pow(0.75, dt);

      this.yaw -= steer * 1.45 * dt;
      const climbCmd = pitchCmd !== 0 ? pitchCmd : this.speed > 18 ? 0.12 : 0;
      const desiredPitch = Math.max(-0.45, Math.min(0.45, -climbCmd * 0.4));
      this.pitch += (desiredPitch - this.pitch) * Math.min(1, dt * 5);
      this.roll += (steer * -0.42 - this.roll) * Math.min(1, dt * 6);

      this.px += Math.sin(this.yaw) * this.speed * dt;
      this.pz += Math.cos(this.yaw) * this.speed * dt;
      if (this.speed > 14 || pitchCmd > 0) this.py += climbCmd * 16 * dt;
      else this.py -= 10 * dt;
      this.px = Math.max(-210, Math.min(210, this.px));
      this.pz = Math.max(-210, Math.min(210, this.pz));
      this.py = Math.max(0, Math.min(130, this.py));
      this.grounded = this.py <= 0.15;

      this.planeRig.propeller.rotation.z += dt * (10 + this.speed * 0.8);
      audioEngine.updateVehicleEngine('plane', gas > 0 ? gas : 0, Math.min(1.2, this.speed / 48), !this.grounded, false);
    }

    // Apply local player transform
    this.playerRoot.position.set(this.px, this.py, this.pz);
    this.playerRoot.rotation.order = 'YXZ';
    this.playerRoot.rotation.y = this.yaw;
    this.playerRoot.rotation.x = this.pitch;
    this.playerRoot.rotation.z = this.roll;

    // Update bouncing Roblox 3D guide arrow pointing toward current mission target!
    const meta = this.getMissionMeta();
    if (meta.target && this.vehicle !== 'plane') {
      this.guideArrow.visible = true;
      this.guideArrow.position.set(0, 3.15 + Math.sin(this.animTime * 5) * 0.22, 0);
      const worldArrowPos = new THREE.Vector3(this.px, this.py + 3.15, this.pz);
      const dx = meta.target.x - worldArrowPos.x;
      const dz = meta.target.z - worldArrowPos.z;
      const worldYaw = Math.atan2(dx, dz);
      this.guideArrow.rotation.set(0, worldYaw - this.yaw, 0);
    } else {
      this.guideArrow.visible = false;
    }

    if (this.localEmojiTimer > 0) {
      this.localEmojiTimer -= dt;
      if (this.localEmojiSprite) {
        this.localEmojiSprite.position.y = (this.vehicle === 'plane' ? 4.4 : 3.2) + Math.sin(this.animTime * 8) * 0.12;
      }
      if (this.localEmojiTimer <= 0) {
        this.activeEmote = '';
        if (this.localEmojiSprite) {
          this.localEmojiSprite.parent?.remove(this.localEmojiSprite);
          this.localEmojiSprite.material.map?.dispose();
          this.localEmojiSprite.material.dispose();
          this.localEmojiSprite = null;
        }
      }
    }

    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.0;
      const pickRadius = this.vehicle === 'plane' ? 8.5 : 3.0;
      if (Math.hypot(this.px - c.x, this.py + 1.2 - c.y, this.pz - c.z) < pickRadius) {
        c.collected = true;
        c.mesh.visible = false;
        this.coinsCollected += 1;
        audioEngine.playCoin();
        this.callbacks.onCoinEarned(25, 18);
      }
    }

    for (const pv of this.peers.values()) {
      const k = Math.min(1, dt * 10);
      pv.group.position.x += (pv.targetX - pv.group.position.x) * k;
      pv.group.position.y += (pv.targetY - pv.group.position.y) * k;
      pv.group.position.z += (pv.targetZ - pv.group.position.z) * k;
      pv.group.rotation.y += (pv.targetYaw - pv.group.rotation.y) * k;
      if (pv.state.vehicle === 'foot') {
        const clip =
          pv.state.action === 'dance' ? 'Dance' : pv.state.action === 'jump' ? 'Jump' : pv.state.action === 'run' ? 'Run' : 'Idle';
        animateCharacterRig(pv.charRig, clip, this.animTime, dt);
      } else if (pv.state.vehicle === 'cross') {
        animateCharacterRig(pv.charRig, 'Ride', this.animTime, dt);
      } else if (pv.state.vehicle === 'plane') {
        pv.planeRig.propeller.rotation.z += dt * 28;
      }
    }

    const camDist = this.vehicle === 'plane' ? 18 : this.vehicle === 'car' ? 12.5 : this.vehicle === 'cross' ? 9.5 : 7.8;
    const camH = this.vehicle === 'plane' ? 7.2 : this.vehicle === 'car' ? 5.2 : 4.2;
    const orbitYaw = this.vehicle === 'foot' ? this.cameraYawOffset : this.yaw + Math.PI;
    const targetCamX = this.px + Math.sin(orbitYaw) * camDist;
    const targetCamZ = this.pz + Math.cos(orbitYaw) * camDist;
    const targetCamY = Math.max(1.8, this.py + camH);

    const damp = Math.min(1, dt * 8);
    this.camera.position.x += (targetCamX - this.camera.position.x) * damp;
    this.camera.position.y += (targetCamY - this.camera.position.y) * damp;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * damp;
    this.camera.lookAt(this.px, this.py + 1.8, this.pz);

    if (this.oceanMat) {
      this.oceanMat.opacity = 0.88 + Math.sin(this.animTime * 2) * 0.04;
    }

    this.netSyncTimer += dt;
    if (this.netSyncTimer >= 0.1) {
      this.netSyncTimer = 0;
      this.callbacks.onBroadcastState({
        x: Number(this.px.toFixed(2)),
        y: Number(this.py.toFixed(2)),
        z: Number(this.pz.toFixed(2)),
        yaw: Number(this.yaw.toFixed(3)),
        vehicle: this.vehicle,
        action,
        coins: this.coinsCollected,
      });
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.1) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private emitHud() {
    const near = this.vehicle === 'foot' ? this.findNearbyVehicle() : null;
    const missionMeta = this.getMissionMeta();
    this.callbacks.onHudUpdate({
      vehicle: this.vehicle,
      districtName: this.getDistrictName(this.px, this.pz),
      speedKmh: Math.round(Math.abs(this.speed) * 3.1),
      altitudeM: Math.max(0, Math.round(this.py)),
      coinsCollected: this.coinsCollected,
      nearbyVehicle: near ? near.kind : null,
      nearBuilding: this.getNearBuilding(),
      activeEmote: this.activeEmote,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      onlineCount: this.peers.size + 1,
      fps: Math.round(this.fpsSamples),
      isSpiderMode: this.isSpiderMode,
      playerHp: this.playerHp,
      playerMaxHp: this.playerMaxHp,
      heroLevel: this.heroLevel,
      heroPower: this.heroPower,
      cutscenePhase: this.cutscenePhase,
      cutsceneCaption: this.cutsceneCaption,
      missionStep: this.missionStep,
      missionTitle: missionMeta.title,
      missionHint: missionMeta.hint,
      trainingHits: this.trainingHits,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossDefeated: this.bossDefeated,
      nearBoss: !this.bossDefeated && Math.hypot(this.px - this.dragonX, this.pz - this.dragonZ) < 38,
      radarVehicles: this.parkedVehicles.map((v) => ({ x: v.x, z: v.z, kind: v.kind })),
      radarPeers: Array.from(this.peers.values()).map((p) => ({
        x: p.group.position.x,
        z: p.group.position.z,
        name: p.state.name,
        vehicle: p.state.vehicle,
      })),
      radarMission: missionMeta.target,
    });
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.timerId = window.setTimeout(this.tick, 0);
    else this.rafId = window.requestAnimationFrame(this.tick);
  }

  private tick = (now = performance.now()) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.fpsSamples = this.fpsSamples * 0.9 + (1 / Math.max(0.005, dt)) * 0.1;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public dispose() {
    this.disposed = true;
    audioEngine.stopDubbing();
    audioEngine.stopMotocrossEngine();
    window.cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.resizeObserver.disconnect();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
    this.textures.forEach((t) => t.dispose());
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
