import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sound } from './audio';
import {
  BLUEPRINTS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_BUDGET,
  MAX_DB_HP,
  PATH_TILES,
  PATH_TILE_SET,
  SYNERGY_CONFIGS,
  SYNERGY_ORDER,
  TILE_SIZE,
  TOWER_CONFIGS,
  TRAFFIC_CONFIGS,
  TRAFFIC_COUNTERS,
  WAVES,
  generateEndlessWave,
  gridKey,
  gridToWorld,
} from './config';
import {
  buildDatacenterEnvironment,
  createBlueprintMarker,
  createEnemyModel,
  createTowerModel,
  type EnemyMeshHandles,
  type EnvironmentHandles,
  type TowerMeshHandles,
} from './models';
import type {
  BlueprintId,
  BossPhase,
  GamePhase,
  NextWavePreview,
  SelectedTowerInfo,
  SynergyId,
  TargetStrategy,
  TelemetrySnapshot,
  TowerType,
  TrafficType,
  WaveConfig,
} from './types';

interface TowerInstance {
  id: string;
  type: TowerType;
  gridX: number;
  gridZ: number;
  worldPos: THREE.Vector3;
  level: number;
  maxLevel: number;
  damage: number;
  range: number;
  fireRate: number;
  strategy: TargetStrategy;
  synergies: SynergyId[];
  dmgMult: number;
  rateMult: number;
  rangeMult: number;
  splashMult: number;
  extraTargets: number;
  extraCacheBonus: number;
  extraSlowDuration: number;
  cooldown: number;
  kills: number;
  totalSpent: number;
  mesh: TowerMeshHandles;
}

interface SynergyLinkVisual {
  mesh: THREE.Mesh;
  pulse: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
}

interface EnemyInstance {
  id: number;
  type: TrafficType;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  dbDamage: number;
  armor: number;
  isBoss: boolean;
  scrubbed: boolean;
  shaped: boolean;
  armorBroken: boolean;
  bossPhase: BossPhase;
  lastBypassHintAt: number;
  pathIndex: number;
  pathT: number;
  distanceTraveled: number;
  slowTimer: number;
  slowFactor: number;
  dead: boolean;
  mesh: EnemyMeshHandles;
}

interface BeamEffect {
  line: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ProjectileEffect {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  target: THREE.Vector3;
  progress: number;
  duration: number;
  color: number;
  onArrive: () => void;
}

interface ShockwaveEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SpawnQueueEntry {
  type: TrafficType;
  delay: number;
}

export interface GameCallbacks {
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onSelectionChange: (tower: SelectedTowerInfo | null) => void;
  onAlert: (kind: 'wave' | 'info' | 'warn' | 'error', title: string, detail: string) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onCallout?: (screenX: number, screenY: number, text: string, color: string) => void;
}

export class ScaleDefenseGame {
  private container: HTMLElement;
  private callbacks: GameCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private controls: OrbitControls;
  private env: EnvironmentHandles;

  private worldPathPoints: THREE.Vector3[];
  private fiberCurve: THREE.CatmullRomCurve3;

  private towers = new Map<string, TowerInstance>();
  private towerByTile = new Map<string, TowerInstance>();
  private enemies: EnemyInstance[] = [];
  private beams: BeamEffect[] = [];
  private projectiles: ProjectileEffect[] = [];
  private shockwaves: ShockwaveEffect[] = [];
  private particles: ParticleBurst[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private buildModeType: TowerType | null = null;
  private ghostHandles: TowerMeshHandles | null = null;
  private selectedTowerId: string | null = null;

  private rangeRing: THREE.Mesh;
  private hoverPadHighlight: THREE.Mesh;

  // Synergy 3D links & Blueprint hint overlay
  private synergyLinksGroup = new THREE.Group();
  private synergyLinks: SynergyLinkVisual[] = [];
  private previewLinksGroup = new THREE.Group();
  private blueprintGroup = new THREE.Group();
  private activeBlueprintId: BlueprintId | null = null;
  private activeSynergyCounts: Record<SynergyId, number> = {
    edge_shield: 0,
    multi_cache: 0,
    peak_shaving: 0,
    rw_split: 0,
    horizontal_cluster: 0,
  };

  // Game state
  private phase: GamePhase = 'title';
  private hp = MAX_DB_HP;
  private budget = INITIAL_BUDGET;
  private wave = 0;
  private endless = false;
  private waveActive = false;
  private currentWaveConfig: WaveConfig | null = null;
  private spawnQueue: SpawnQueueEntry[] = [];
  private spawnTimer = 0;

  private paused = false;
  private speed = 1;
  private bloomEnabled = false;

  // Circuit Breaker active skill (35s cooldown, 4.5s duration)
  private circuitBreakerCooldown = 0;
  private circuitBreakerActive = 0;

  // Telemetry & FPS metrics
  private totalHandled = 0;
  private totalLeaked = 0;
  private cacheHits = 0;
  private recentKillsWindow: number[] = [];
  private nextEnemyId = 1;
  private nextTowerId = 1;
  private fpsFrameCount = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Zero-allocation picking & shared effect geometries
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);
  private tmpHit = new THREE.Vector3();
  private tmpFlowPt = new THREE.Vector3();
  private tmpFlowDummy = new THREE.Object3D();
  private lastHoverKey: string | null = null;
  private sharedBeamGeo: THREE.CylinderGeometry;
  private sharedOrbGeo: THREE.SphereGeometry;
  private sharedRingGeo: THREE.RingGeometry;
  private sharedParticleGeo: THREE.BoxGeometry;

  // Camera shake & loop
  private shakeIntensity = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastTelemetryEmit = 0;
  private rafId = 0;

  private defaultCamPos = new THREE.Vector3(0, 23.5, 22.5);
  private defaultTarget = new THREE.Vector3(0, 0, 1.2);

  constructor(container: HTMLElement, callbacks: GameCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Shared unit geometries for zero-allocation combat effects
    this.sharedBeamGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    this.sharedBeamGeo.translate(0, 0.5, 0);
    this.sharedBeamGeo.rotateX(Math.PI / 2);
    this.sharedOrbGeo = new THREE.SphereGeometry(0.24, 8, 8);
    this.sharedRingGeo = new THREE.RingGeometry(0.78, 1.0, 24);
    this.sharedParticleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050914);
    this.scene.fog = new THREE.FogExp2(0x050914, 0.014);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 160);
    this.camera.position.copy(this.defaultCamPos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // Optional half-resolution Bloom post-processing (toggleable via ✨ button)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.38,
      0.45,
      0.62,
    );
    this.composer.addPass(this.bloomPass);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 48;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.update();

    // Lighting
    this.setupLighting();

    // Path & environment
    this.worldPathPoints = PATH_TILES.map((t) => {
      const wp = gridToWorld(t.x, t.z);
      return new THREE.Vector3(wp.x, 0.12, wp.z);
    });
    this.fiberCurve = new THREE.CatmullRomCurve3(this.worldPathPoints, false, 'catmullrom', 0.05);

    this.env = buildDatacenterEnvironment(this.worldPathPoints);
    this.scene.add(this.env.group);

    // Range indicator ring
    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      }),
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.2;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);

    // Tile hover highlight
    this.hoverPadHighlight = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE - 0.1, 0.18, TILE_SIZE - 0.1),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.32,
      }),
    );
    this.hoverPadHighlight.visible = false;
    this.scene.add(this.hoverPadHighlight);

    this.scene.add(this.synergyLinksGroup);
    this.scene.add(this.previewLinksGroup);
    this.scene.add(this.blueprintGroup);

    this.bindEvents();
    this.emitTelemetry(true);
    this.loop();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f1a33, 1.25);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xe0f2fe, 1.7);
    dir.position.set(14, 28, 16);
    this.scene.add(dir);

    const rimLight = new THREE.DirectionalLight(0x6366f1, 0.65);
    rimLight.position.set(-18, 12, -16);
    this.scene.add(rimLight);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', this.onResize);
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * O(1) mathematical ground-plane picking — zero mesh raycast overhead!
   */
  private pickBuildableTile(): { gridX: number; gridZ: number } | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpHit)) return null;

    const gx = Math.round(this.tmpHit.x / TILE_SIZE + (GRID_COLS - 1) / 2);
    const gz = Math.round(this.tmpHit.z / TILE_SIZE + (GRID_ROWS - 1) / 2);
    if (gx < 0 || gx >= GRID_COLS || gz < 0 || gz >= GRID_ROWS) return null;
    if (PATH_TILE_SET.has(gridKey(gx, gz))) return null;
    return { gridX: gx, gridZ: gz };
  }

  private onPointerMove = (e: PointerEvent): void => {
    this.updatePointer(e);
    if (this.phase !== 'playing') return;

    const hit = this.pickBuildableTile();
    const nextKey = hit ? `${hit.gridX},${hit.gridZ}:${this.buildModeType ?? ''}` : null;
    if (nextKey === this.lastHoverKey) return;
    this.lastHoverKey = nextKey;

    if (hit) {
      const { gridX, gridZ } = hit;
      const wp = gridToWorld(gridX, gridZ);

      if (this.buildModeType) {
        const occupied = this.towerByTile.has(gridKey(gridX, gridZ));
        const cfg = TOWER_CONFIGS[this.buildModeType];
        const canAfford = this.budget >= cfg.cost;
        const valid = !occupied && canAfford;

        this.hoverPadHighlight.position.set(wp.x, 0.08, wp.z);
        (this.hoverPadHighlight.material as THREE.MeshBasicMaterial).color.setHex(valid ? 0x10b981 : 0xef4444);
        this.hoverPadHighlight.visible = true;

        if (this.ghostHandles) {
          this.ghostHandles.root.position.set(wp.x, 0, wp.z);
          this.ghostHandles.root.visible = true;
        }

        this.rangeRing.position.set(wp.x, 0.2, wp.z);
        this.rangeRing.scale.setScalar(cfg.range);
        (this.rangeRing.material as THREE.MeshBasicMaterial).color.setHex(valid ? cfg.color : 0xef4444);
        this.rangeRing.visible = true;

        this.updatePreviewSynergyLinks(this.buildModeType, new THREE.Vector3(wp.x, 0.55, wp.z), valid);
      } else {
        this.clearGroup(this.previewLinksGroup);
        this.hoverPadHighlight.position.set(wp.x, 0.08, wp.z);
        (this.hoverPadHighlight.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        this.hoverPadHighlight.visible = true;
      }
    } else {
      this.hoverPadHighlight.visible = false;
      this.clearGroup(this.previewLinksGroup);
      if (this.ghostHandles) this.ghostHandles.root.visible = false;
      if (!this.selectedTowerId) this.rangeRing.visible = false;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    sound.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);

    // Quick right-click (without orbit drag) cancels build mode or selection
    if (e.button === 2 && dist <= 6) {
      if (this.buildModeType) {
        this.setBuildMode(null);
        this.emitTelemetry(true);
      } else if (this.selectedTowerId) {
        this.selectTower(null);
      }
      return;
    }

    if (e.button !== 0 || dist > 6) return; // was a pan drag, not a click

    this.updatePointer(e);
    const hit = this.pickBuildableTile();
    if (hit) {
      const { gridX, gridZ } = hit;
      const key = gridKey(gridX, gridZ);
      const existing = this.towerByTile.get(key);

      if (existing) {
        this.setBuildMode(null);
        this.selectTower(existing.id);
        return;
      }

      if (this.buildModeType) {
        this.tryBuildTower(this.buildModeType, gridX, gridZ, e.shiftKey);
        return;
      }
    }

    // Clicking empty space clears tower selection
    if (!this.buildModeType) {
      this.selectTower(null);
    }
  };

  // --- Public API for UI ---

  public startGame(): void {
    sound.unlock();
    this.resetWorld();
    this.resetCamera();
    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitTelemetry(true);
  }

  public enterEndlessMode(): void {
    this.endless = true;
    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitTelemetry(true);
    this.startNextWave();
  }

  public restartGame(): void {
    this.startGame();
  }

  public resetCamera(): void {
    this.camera.position.copy(this.defaultCamPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  public togglePause(): boolean {
    this.paused = !this.paused;
    this.emitTelemetry(true);
    return this.paused;
  }

  public toggleSpeed(): number {
    this.speed = this.speed === 1 ? 2 : 1;
    this.emitTelemetry(true);
    return this.speed;
  }

  public toggleBloom(): boolean {
    this.bloomEnabled = !this.bloomEnabled;
    return this.bloomEnabled;
  }

  public toggleSound(): boolean {
    sound.enabled = !sound.enabled;
    return sound.enabled;
  }

  public triggerCircuitBreaker(): boolean {
    if (this.phase !== 'playing' || this.paused || this.circuitBreakerCooldown > 0) return false;
    sound.unlock();
    this.circuitBreakerCooldown = 35;
    this.circuitBreakerActive = 4.5;
    sound.playCircuitBreaker();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);

    // Global datacenter shockwave & throttle + Burst Shield break
    this.spawnShockwave(new THREE.Vector3(0, 0.35, 0), 22, 0x00e5ff);
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.slowFactor = Math.min(e.slowFactor, 0.25);
      e.slowTimer = Math.max(e.slowTimer, 4.5);
      if (e.type === 'flash' && !e.shaped) {
        e.shaped = true;
        if (e.mesh.shieldMesh) e.mesh.shieldMesh.visible = false;
        this.emitCallout(e.mesh.root.position, 'SHAPED!', '#fbbf24');
      }
    }
    this.callbacks.onAlert('wave', 'BREAKER', '');
    this.emitTelemetry(true);
    return true;
  }

  private emitCallout(worldPos: THREE.Vector3, text: string, color: string): void {
    if (!this.callbacks.onCallout) return;
    const p = worldPos.clone();
    p.y += 1.65;
    p.project(this.camera);
    if (p.z > 1) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const sx = ((p.x + 1) / 2) * rect.width;
    const sy = ((-p.y + 1) / 2) * rect.height;
    this.callbacks.onCallout(sx, sy, text, color);
  }

  public setBuildMode(type: TowerType | null): void {
    if (this.ghostHandles) {
      this.scene.remove(this.ghostHandles.root);
      this.ghostHandles = null;
    }

    this.buildModeType = type;
    this.lastHoverKey = null;
    this.clearGroup(this.previewLinksGroup);

    if (type) {
      this.selectTower(null);
      this.ghostHandles = createTowerModel(type, true);
      this.ghostHandles.root.visible = false;
      this.scene.add(this.ghostHandles.root);
    } else if (!this.selectedTowerId) {
      this.rangeRing.visible = false;
    }
  }

  public getBuildMode(): TowerType | null {
    return this.buildModeType;
  }

  public setHighlightedBlueprint(id: BlueprintId | null): void {
    this.activeBlueprintId = id;
    this.refreshBlueprintOverlay();
  }

  public getHighlightedBlueprint(): BlueprintId | null {
    return this.activeBlueprintId;
  }

  public setSelectedTowerStrategy(strategy: TargetStrategy): void {
    if (!this.selectedTowerId) return;
    const t = this.towers.get(this.selectedTowerId);
    if (!t) return;
    t.strategy = strategy;
    this.callbacks.onSelectionChange(this.toSelectedInfo(t));
  }

  public selectTower(id: string | null): void {
    this.selectedTowerId = id;
    if (!id) {
      if (!this.buildModeType) this.rangeRing.visible = false;
      this.callbacks.onSelectionChange(null);
      return;
    }
    const t = this.towers.get(id);
    if (!t) {
      this.callbacks.onSelectionChange(null);
      return;
    }
    const cfg = TOWER_CONFIGS[t.type];
    this.rangeRing.position.set(t.worldPos.x, 0.2, t.worldPos.z);
    this.rangeRing.scale.setScalar(t.range * t.rangeMult);
    (this.rangeRing.material as THREE.MeshBasicMaterial).color.setHex(cfg.color);
    this.rangeRing.visible = true;
    this.callbacks.onSelectionChange(this.toSelectedInfo(t));
  }

  public upgradeSelectedTower(): { ok: boolean; type?: TowerType; level?: number } {
    if (!this.selectedTowerId) return { ok: false };
    const t = this.towers.get(this.selectedTowerId);
    if (!t || t.level >= t.maxLevel) return { ok: false };

    const cost = this.getUpgradeCost(t);
    if (this.budget < cost) {
      sound.playError();
      return { ok: false };
    }

    this.budget -= cost;
    t.totalSpent += cost;
    t.level += 1;
    t.damage = Math.round(t.damage * 1.48);
    t.range = Number((t.range * 1.12).toFixed(2));
    t.fireRate = Number((t.fireRate * 1.16).toFixed(2));

    // Reveal tier halo ring & boost scale slightly
    const ring = t.mesh.tierRings[t.level - 2];
    if (ring) ring.visible = true;
    t.mesh.turret.scale.setScalar(1 + (t.level - 1) * 0.09);

    this.spawnBurst(t.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0)), TOWER_CONFIGS[t.type].color, 14);
    sound.playUpgrade();

    this.selectTower(t.id);
    this.emitTelemetry(true);
    return { ok: true, type: t.type, level: t.level };
  }

  public sellSelectedTower(): boolean {
    if (!this.selectedTowerId) return false;
    const t = this.towers.get(this.selectedTowerId);
    if (!t) return false;

    const refund = Math.floor(t.totalSpent * 0.75);
    this.budget += refund;
    this.scene.remove(t.mesh.root);
    this.towers.delete(t.id);
    this.towerByTile.delete(gridKey(t.gridX, t.gridZ));
    this.recomputeSynergies(false);
    this.refreshBlueprintOverlay();
    this.spawnBurst(t.worldPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfbbf24, 10);
    sound.playSell();

    this.selectTower(null);
    this.emitTelemetry(true);
    return true;
  }

  public startNextWave(): WaveConfig | null {
    if (this.phase !== 'playing' || this.waveActive) return null;
    sound.unlock();

    this.wave += 1;
    const waveCfg = this.wave <= WAVES.length ? WAVES[this.wave - 1] : generateEndlessWave(this.wave);
    this.currentWaveConfig = waveCfg;
    this.waveActive = true;
    this.spawnQueue = [];

    for (const grp of waveCfg.groups) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnQueue.push({
          type: grp.type,
          delay: i === 0 ? 0.2 : grp.interval,
        });
      }
      if (grp.delayAfter && this.spawnQueue.length > 0) {
        this.spawnQueue.push({ type: grp.type, delay: -grp.delayAfter }); // negative = pure pause marker
      }
    }

    this.spawnTimer = 0.25;
    const hasBoss = waveCfg.groups.some((g) => g.type === 'boss');
    sound.playWaveStart(hasBoss);
    this.emitTelemetry(true);
    return waveCfg;
  }

  // --- Internal World Logic ---

  private resetWorld(): void {
    for (const t of this.towers.values()) this.scene.remove(t.mesh.root);
    this.towers.clear();
    this.towerByTile.clear();

    for (const e of this.enemies) this.scene.remove(e.mesh.root);
    this.enemies = [];

    for (const b of this.beams) this.scene.remove(b.line);
    this.beams = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const sw of this.shockwaves) this.scene.remove(sw.mesh);
    this.shockwaves = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];

    this.hp = MAX_DB_HP;
    this.budget = INITIAL_BUDGET;
    this.wave = 0;
    this.endless = false;
    this.waveActive = false;
    this.currentWaveConfig = null;
    this.spawnQueue = [];
    this.paused = false;
    this.speed = 1;
    this.circuitBreakerCooldown = 0;
    this.circuitBreakerActive = 0;
    this.totalHandled = 0;
    this.totalLeaked = 0;
    this.cacheHits = 0;
    this.recentKillsWindow = [];
    this.setBuildMode(null);
    this.selectTower(null);
    this.clearGroup(this.synergyLinksGroup);
    this.synergyLinks = [];
    this.clearGroup(this.previewLinksGroup);
    this.activeBlueprintId = null;
    this.clearGroup(this.blueprintGroup);
    this.activeSynergyCounts = {
      edge_shield: 0,
      multi_cache: 0,
      peak_shaving: 0,
      rw_split: 0,
      horizontal_cluster: 0,
    };
    this.updateDbVisuals();
  }

  private defaultStrategyFor(type: TowerType): TargetStrategy {
    if (type === 'kafka') return 'cluster';
    if (type === 'shard') return 'strongest';
    return 'smart';
  }

  private tryBuildTower(type: TowerType, gx: number, gz: number, keepBuildMode = false): void {
    const key = gridKey(gx, gz);
    if (PATH_TILE_SET.has(key) || this.towerByTile.has(key)) return;

    const cfg = TOWER_CONFIGS[type];
    if (this.budget < cfg.cost) {
      sound.playError();
      this.callbacks.onAlert('error', 'BUDGET', '');
      return;
    }

    this.budget -= cfg.cost;
    const wp = gridToWorld(gx, gz);
    const mesh = createTowerModel(type, false);
    mesh.root.position.set(wp.x, 0, wp.z);
    this.scene.add(mesh.root);

    const inst: TowerInstance = {
      id: `tower-${this.nextTowerId++}`,
      type,
      gridX: gx,
      gridZ: gz,
      worldPos: new THREE.Vector3(wp.x, 0, wp.z),
      level: 1,
      maxLevel: 3,
      damage: cfg.damage,
      range: cfg.range,
      fireRate: cfg.fireRate,
      strategy: this.defaultStrategyFor(type),
      synergies: [],
      dmgMult: 1,
      rateMult: 1,
      rangeMult: 1,
      splashMult: 1,
      extraTargets: 0,
      extraCacheBonus: 0,
      extraSlowDuration: 0,
      cooldown: 0,
      kills: 0,
      totalSpent: cfg.cost,
      mesh,
    };

    this.towers.set(inst.id, inst);
    this.towerByTile.set(key, inst);
    this.spawnBurst(new THREE.Vector3(wp.x, 0.85, wp.z), cfg.color, 10);
    sound.playBuild();

    const newlyActivated = this.recomputeSynergies(true);
    this.refreshBlueprintOverlay();
    this.clearGroup(this.previewLinksGroup);

    if (newlyActivated.length > 0) {
      this.callbacks.onAlert('wave', `SYNERGY:${newlyActivated[0]}`, '');
    } else {
      this.callbacks.onAlert('info', `PLACED:${type}`, '');
    }

    // Exit build mode immediately after placing one tower (hold Shift to keep placing)
    if (!keepBuildMode || this.budget < cfg.cost) {
      this.setBuildMode(null);
    }
    this.emitTelemetry(true);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  private matchSynergyPair(typeA: TowerType, typeB: TowerType, dist: number): SynergyId[] {
    const matched: SynergyId[] = [];
    for (const id of SYNERGY_ORDER) {
      const def = SYNERGY_CONFIGS[id];
      if (dist > def.maxDistance) continue;
      if (def.pair === 'same_cluster') {
        if (typeA === typeB && def.sameClusterTypes?.includes(typeA)) {
          matched.push(id);
        }
      } else {
        const [p1, p2] = def.pair;
        if ((typeA === p1 && typeB === p2) || (typeA === p2 && typeB === p1)) {
          matched.push(id);
        }
      }
    }
    return matched;
  }

  private createLinkTube(start: THREE.Vector3, end: THREE.Vector3, color: number, radius: number, opacity: number): THREE.Mesh {
    const len = start.distanceTo(end);
    const mesh = new THREE.Mesh(
      this.sharedBeamGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity }),
    );
    mesh.position.copy(start);
    mesh.lookAt(end);
    mesh.scale.set(radius, radius, len);
    return mesh;
  }

  private recomputeSynergies(detectNew: boolean): SynergyId[] {
    const prevCounts = { ...this.activeSynergyCounts };
    const nextCounts: Record<SynergyId, number> = {
      edge_shield: 0,
      multi_cache: 0,
      peak_shaving: 0,
      rw_split: 0,
      horizontal_cluster: 0,
    };

    const list = Array.from(this.towers.values());
    const towerSynergySets = new Map<string, Set<SynergyId>>();
    for (const t of list) {
      towerSynergySets.set(t.id, new Set());
      t.dmgMult = 1;
      t.rateMult = 1;
      t.rangeMult = 1;
      t.splashMult = 1;
      t.extraTargets = 0;
      t.extraCacheBonus = 0;
      t.extraSlowDuration = 0;
    }

    this.clearGroup(this.synergyLinksGroup);
    this.synergyLinks = [];

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dist = a.worldPos.distanceTo(b.worldPos);
        const matches = this.matchSynergyPair(a.type, b.type, dist);
        if (matches.length === 0) continue;

        for (const synId of matches) {
          nextCounts[synId] += 1;
          towerSynergySets.get(a.id)!.add(synId);
          towerSynergySets.get(b.id)!.add(synId);

          const def = SYNERGY_CONFIGS[synId];
          const pA = a.worldPos.clone().add(new THREE.Vector3(0, 0.52, 0));
          const pB = b.worldPos.clone().add(new THREE.Vector3(0, 0.52, 0));
          const tube = this.createLinkTube(pA, pB, def.color, 0.045, 0.72);
          const pulse = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xffffff }),
          );
          pulse.position.copy(pA);
          this.synergyLinksGroup.add(tube, pulse);
          this.synergyLinks.push({ mesh: tube, pulse, start: pA, end: pB, progress: (i + j) * 0.23 % 1 });
        }
      }
    }

    // Apply unique synergy bonuses per tower (prevents runaway stacking while rewarding smart multi-combo layouts)
    for (const t of list) {
      const set = towerSynergySets.get(t.id)!;
      t.synergies = Array.from(set);
      for (const synId of t.synergies) {
        const def = SYNERGY_CONFIGS[synId];
        t.dmgMult += def.dmgBonus;
        t.rateMult += def.rateBonus;
        t.rangeMult += def.rangeBonus;
        if (def.splashBonus) t.splashMult += def.splashBonus;
        if (def.extraTargets && t.type === 'redis') t.extraTargets += def.extraTargets;
        if (def.extraCacheBonus && t.type === 'redis') t.extraCacheBonus += def.extraCacheBonus;
        if (def.extraSlowDuration && t.type === 'limiter') t.extraSlowDuration += def.extraSlowDuration;
      }
    }

    this.activeSynergyCounts = nextCounts;

    // Update currently inspected tower UI & range ring
    if (this.selectedTowerId) {
      const sel = this.towers.get(this.selectedTowerId);
      if (sel) {
        this.rangeRing.scale.setScalar(sel.range * sel.rangeMult);
        this.callbacks.onSelectionChange(this.toSelectedInfo(sel));
      }
    }

    if (!detectNew) return [];
    const newly: SynergyId[] = [];
    for (const id of SYNERGY_ORDER) {
      if (nextCounts[id] > prevCounts[id]) {
        newly.push(id);
      }
    }
    return newly;
  }

  private updatePreviewSynergyLinks(type: TowerType, hoverPos: THREE.Vector3, valid: boolean): void {
    this.clearGroup(this.previewLinksGroup);
    if (!valid) return;
    for (const t of this.towers.values()) {
      const dist = Math.hypot(t.worldPos.x - hoverPos.x, t.worldPos.z - hoverPos.z);
      const matches = this.matchSynergyPair(type, t.type, dist);
      if (matches.length > 0) {
        const def = SYNERGY_CONFIGS[matches[0]];
        const endPos = t.worldPos.clone().add(new THREE.Vector3(0, 0.55, 0));
        const previewTube = this.createLinkTube(hoverPos, endPos, def.color, 0.06, 0.9);
        this.previewLinksGroup.add(previewTube);
      }
    }
  }

  private refreshBlueprintOverlay(): void {
    this.clearGroup(this.blueprintGroup);
    if (!this.activeBlueprintId) return;
    const bp = BLUEPRINTS.find((b) => b.id === this.activeBlueprintId);
    if (!bp) return;

    for (const slot of bp.slots) {
      const existing = this.towerByTile.get(gridKey(slot.x, slot.z));
      if (existing && existing.type === slot.tower) continue; // already built!
      const wp = gridToWorld(slot.x, slot.z);
      const marker = createBlueprintMarker(slot.tower);
      marker.position.set(wp.x, 0, wp.z);
      this.blueprintGroup.add(marker);
    }
  }

  private getUpgradeCost(t: TowerInstance): number {
    const base = TOWER_CONFIGS[t.type].cost;
    return Math.round(base * (t.level === 1 ? 0.9 : 1.45));
  }

  private toSelectedInfo(t: TowerInstance): SelectedTowerInfo {
    return {
      id: t.id,
      type: t.type,
      level: t.level,
      maxLevel: t.maxLevel,
      baseDamage: t.damage,
      effectiveDamage: Math.round(t.damage * t.dmgMult),
      baseRange: t.range,
      effectiveRange: Number((t.range * t.rangeMult).toFixed(2)),
      baseFireRate: t.fireRate,
      effectiveFireRate: Number((t.fireRate * t.rateMult).toFixed(2)),
      strategy: t.strategy,
      synergies: t.synergies,
      kills: t.kills,
      upgradeCost: t.level < t.maxLevel ? this.getUpgradeCost(t) : null,
      sellValue: Math.floor(t.totalSpent * 0.75),
    };
  }

  private spawnEnemy(type: TrafficType): void {
    const cfg = TRAFFIC_CONFIGS[type];
    const hpScale = this.wave <= WAVES.length
      ? 1 + (this.wave - 1) * 0.11
      : 1 + (WAVES.length - 1) * 0.11 + (this.wave - WAVES.length) * 0.28;
    const maxHp = Math.round(cfg.hp * hpScale);
    const mesh = createEnemyModel(type);
    const start = this.worldPathPoints[0];
    mesh.root.position.set(start.x, 0, start.z);
    this.scene.add(mesh.root);

    this.enemies.push({
      id: this.nextEnemyId++,
      type,
      hp: maxHp,
      maxHp,
      speed: cfg.speed,
      reward: cfg.reward,
      dbDamage: cfg.dbDamage,
      armor: cfg.armor ?? 0,
      isBoss: Boolean(cfg.isBoss),
      scrubbed: !(type === 'ddos' || type === 'crawler'),
      shaped: type !== 'flash',
      armorBroken: type !== 'slowsql',
      bossPhase: 'waf',
      lastBypassHintAt: -10,
      pathIndex: 0,
      pathT: 0,
      distanceTraveled: 0,
      slowTimer: 0,
      slowFactor: 1,
      dead: false,
      mesh,
    });
  }

  private updateSpawning(dt: number): void {
    if (!this.waveActive) return;

    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      while (this.spawnTimer <= 0 && this.spawnQueue.length > 0) {
        const next = this.spawnQueue.shift()!;
        if (next.delay < 0) {
          this.spawnTimer += Math.abs(next.delay);
          break;
        }
        this.spawnEnemy(next.type);
        if (this.spawnQueue.length > 0) {
          const upcoming = this.spawnQueue[0];
          this.spawnTimer += upcoming.delay < 0 ? Math.abs(upcoming.delay) : upcoming.delay;
          if (upcoming.delay < 0) {
            this.spawnQueue.shift();
            break;
          }
        }
      }
    } else if (this.enemies.length === 0) {
      // Wave cleared!
      this.waveActive = false;
      const bonus = this.currentWaveConfig?.rewardBonus ?? 50;
      this.budget += bonus;
      sound.playWaveClear();
      this.callbacks.onAlert('wave', `CLEARED:${this.wave}:${bonus}`, '');

      if (!this.endless && this.wave >= WAVES.length) {
        this.phase = 'victory';
        this.callbacks.onPhaseChange('victory');
      }
      this.emitTelemetry(true);
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.scene.remove(e.mesh.root);
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        e.mesh.slowRing.visible = true;
        e.mesh.slowRing.rotation.z += dt * 3;
        if (e.slowTimer <= 0) {
          e.slowFactor = 1;
          e.mesh.slowRing.visible = false;
        }
      }

      const moveDist = e.speed * e.slowFactor * dt;
      e.distanceTraveled += moveDist;

      let remaining = moveDist;
      while (remaining > 0 && e.pathIndex < this.worldPathPoints.length - 1) {
        const a = this.worldPathPoints[e.pathIndex];
        const b = this.worldPathPoints[e.pathIndex + 1];
        const segLen = a.distanceTo(b);
        const distLeft = segLen * (1 - e.pathT);

        if (remaining >= distLeft) {
          remaining -= distLeft;
          e.pathIndex += 1;
          e.pathT = 0;
        } else {
          e.pathT += remaining / segLen;
          remaining = 0;
        }
      }

      if (e.pathIndex >= this.worldPathPoints.length - 1) {
        // Reached Primary Database!
        this.hp = Math.max(0, this.hp - e.dbDamage);
        this.totalLeaked += 1;
        this.shakeIntensity = Math.max(this.shakeIntensity, e.isBoss ? 0.65 : 0.25);
        this.spawnBurst(e.mesh.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff2a5f, 16);
        sound.playDbHit();
        this.updateDbVisuals();
        this.callbacks.onAlert('warn', `DBHIT:${e.type}:${e.dbDamage}`, '');

        this.scene.remove(e.mesh.root);
        this.enemies.splice(i, 1);

        if (this.hp <= 0 && this.phase === 'playing') {
          this.phase = 'gameover';
          this.waveActive = false;
          this.callbacks.onPhaseChange('gameover');
          this.emitTelemetry(true);
        }
        continue;
      }

      const a = this.worldPathPoints[e.pathIndex];
      const b = this.worldPathPoints[e.pathIndex + 1];
      e.mesh.root.position.lerpVectors(a, b, e.pathT);

      // Animate packet spin, bob & active wireframe shield
      e.mesh.body.rotation.y += dt * (e.isBoss ? 1.2 : 2.6);
      e.mesh.body.rotation.x += dt * (e.isBoss ? 0.5 : 1.1);
      e.mesh.body.position.y = (e.isBoss ? 1.55 : 0.72) + Math.sin(this.elapsed * 4.5 + e.id) * 0.1;
      if (e.mesh.shieldMesh && e.mesh.shieldMesh.visible) {
        e.mesh.shieldMesh.rotation.y -= dt * 1.4;
        e.mesh.shieldMesh.position.y = e.mesh.body.position.y;
      }

      // Billboard HP bar toward camera
      if (e.mesh.hpBarGroup.visible) {
        e.mesh.hpBarGroup.quaternion.copy(this.camera.quaternion);
      }
    }
  }

  private findBestClusterTarget(inRange: EnemyInstance[], splashRadius: number): { lead: EnemyInstance; centroid: THREE.Vector3 } {
    let bestLead = inRange[0];
    let bestScore = -1;
    let bestCentroid = inRange[0].mesh.root.position.clone();

    for (const candidate of inRange) {
      let neighbors = 0;
      let sumX = 0;
      let sumZ = 0;
      const cx = candidate.mesh.root.position.x;
      const cz = candidate.mesh.root.position.z;

      for (const other of this.enemies) {
        if (other.dead) continue;
        const d = Math.hypot(other.mesh.root.position.x - cx, other.mesh.root.position.z - cz);
        if (d <= splashRadius) {
          neighbors += 1;
          sumX += other.mesh.root.position.x;
          sumZ += other.mesh.root.position.z;
        }
      }

      const score = neighbors * 100 + candidate.distanceTraveled;
      if (score > bestScore) {
        bestScore = score;
        bestLead = candidate;
        bestCentroid = new THREE.Vector3(sumX / neighbors, 0.75, sumZ / neighbors);
      }
    }

    return { lead: bestLead, centroid: bestCentroid };
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers.values()) {
      // Idle animations
      for (const sp of t.mesh.spinners) {
        sp.rotation.y += dt * 1.9;
        if (t.type === 'kafka') sp.rotation.z += dt * 1.4;
      }
      for (const bob of t.mesh.bobbers) {
        bob.obj.position.y = bob.baseY + Math.sin(this.elapsed * 3.8 + bob.phase) * bob.amp;
      }
      for (const ring of t.mesh.tierRings) {
        if (ring.visible) ring.rotation.z += dt * 1.2;
      }

      t.cooldown -= dt;
      if (t.cooldown > 0 || this.enemies.length === 0) continue;

      const cfg = TOWER_CONFIGS[t.type];
      const effRange = t.range * t.rangeMult;
      const effDamage = t.damage * t.dmgMult;
      const effFireRate = t.fireRate * t.rateMult;

      const inRangeAll = this.enemies.filter((e) => {
        if (e.dead) return false;
        const dx = e.mesh.root.position.x - t.worldPos.x;
        const dz = e.mesh.root.position.z - t.worldPos.z;
        return dx * dx + dz * dz <= effRange * effRange;
      });

      if (inRangeAll.length === 0) continue;

      // Filter out traffic types that bypass / are immune to this architecture layer!
      const inRange = inRangeAll.filter((e) => (cfg.multipliers[e.type] ?? 1) > 0);
      if (inRange.length === 0) {
        // Show clear educational bypass hint when immune traffic slips past this layer
        const slipped = inRangeAll[0];
        if (this.elapsed - slipped.lastBypassHintAt > 2.6) {
          slipped.lastBypassHintAt = this.elapsed;
          if (slipped.type === 'slowsql') {
            this.emitCallout(slipped.mesh.root.position, 'CACHE MISS · NEED SHARD', '#10b981');
          } else if (slipped.type === 'ddos' || slipped.type === 'crawler') {
            this.emitCallout(slipped.mesh.root.position, 'BYPASS · NEED WAF', '#ff5252');
          }
        }
        continue;
      }

      // Apply per-tower targeting algorithm (with smart shield-breaker priority!)
      if (t.strategy === 'first') {
        inRange.sort((a, b) => b.distanceTraveled - a.distanceTraveled);
      } else if (t.strategy === 'strongest') {
        inRange.sort((a, b) => (b.hp - a.hp) || (b.distanceTraveled - a.distanceTraveled));
      } else {
        inRange.sort((a, b) => {
          const score = (e: EnemyInstance): number => {
            const mult = cfg.multipliers[e.type] ?? 1;
            let s = e.distanceTraveled + (mult > 1.4 ? 18 : 0);
            if (t.type === 'waf' && !e.scrubbed) s += 26;
            if (t.type === 'limiter' && !e.shaped) s += 24;
            if (t.type === 'shard' && (!e.armorBroken || (e.isBoss && e.bossPhase === 'shard'))) s += 32;
            if (e.isBoss && ((e.bossPhase === 'waf' && t.type === 'waf') || (e.bossPhase === 'kafka' && t.type === 'kafka'))) {
              s += 30;
            }
            return s;
          };
          return score(b) - score(a);
        });
      }

      const splashR = ((cfg.splashRadius ?? 3.0) + (t.level - 1) * 0.45) * t.splashMult;
      const clusterPick = t.strategy === 'cluster' ? this.findBestClusterTarget(inRange, splashR) : null;
      const primary = clusterPick ? clusterPick.lead : inRange[0];
      const muzzle = t.worldPos.clone().add(t.mesh.muzzleOffset);

      // Aim turret at target (Redis cluster & Token Bucket are omnidirectional)
      if (t.type !== 'limiter' && t.type !== 'redis') {
        const aimPos = clusterPick ? clusterPick.centroid : primary.mesh.root.position;
        const aimAngle = Math.atan2(aimPos.x - t.worldPos.x, aimPos.z - t.worldPos.z);
        t.mesh.turret.rotation.y = aimAngle;
      }

      t.cooldown = 1 / effFireRate;
      sound.playShot(t.type);

      if (t.type === 'limiter') {
        // AoE Token-Bucket Shockwave
        this.spawnShockwave(t.worldPos.clone().add(new THREE.Vector3(0, 0.25, 0)), effRange, cfg.color);
        const slowFactor = Math.max(0.3, (cfg.slowFactor ?? 0.5) - (t.level - 1) * 0.06);
        const slowDur = (cfg.slowDuration ?? 2.2) + t.extraSlowDuration;
        for (const target of inRange) {
          target.slowFactor = Math.min(target.slowFactor, slowFactor);
          target.slowTimer = Math.max(target.slowTimer, slowDur);
          this.applyDamage(t, target, effDamage);
        }
      } else if (t.type === 'kafka') {
        // Explosive Splash Orb targeting densest cluster centroid when strategy === 'cluster'
        const targetPos = clusterPick
          ? clusterPick.centroid
          : primary.mesh.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
        this.spawnProjectile(muzzle, targetPos, cfg.color, 0.22, () => {
          this.spawnShockwave(new THREE.Vector3(targetPos.x, 0.25, targetPos.z), splashR, cfg.color);
          this.spawnBurst(targetPos, cfg.color, 10);
          for (const candidate of this.enemies) {
            if (candidate.dead) continue;
            const d = Math.hypot(candidate.mesh.root.position.x - targetPos.x, candidate.mesh.root.position.z - targetPos.z);
            if (d <= splashR) {
              this.applyDamage(t, candidate, effDamage);
            }
          }
        });
      } else {
        // Instant cyber laser beam(s)
        const maxTargets = (cfg.multiTarget ?? 1) + t.extraTargets + (t.type === 'redis' && t.level >= 3 ? 1 : 0);
        const chosen = inRange.slice(0, maxTargets);
        for (const target of chosen) {
          const hitPos = target.mesh.root.position.clone().add(new THREE.Vector3(0, target.isBoss ? 1.5 : 0.75, 0));
          this.spawnBeam(muzzle, hitPos, cfg.color, t.type === 'shard' ? 0.14 : 0.06, t.type === 'shard' ? 0.22 : 0.11);
          this.applyDamage(t, target, effDamage);
        }
      }
    }
  }

  private applyDamage(tower: TowerInstance, enemy: EnemyInstance, rawDamage: number): void {
    if (enemy.dead) return;
    const cfg = TOWER_CONFIGS[tower.type];
    const baseMult = cfg.multipliers[enemy.type] ?? 1.0;
    if (baseMult <= 0) return; // immune to this layer

    let stateMult = 1.0;

    // State-breaking layered defense mechanics!
    if ((enemy.type === 'ddos' || enemy.type === 'crawler') && !enemy.scrubbed) {
      if (tower.type === 'waf') {
        enemy.scrubbed = true;
        if (enemy.mesh.shieldMesh) enemy.mesh.shieldMesh.visible = false;
        this.emitCallout(enemy.mesh.root.position, 'SCRUBBED!', '#ff5252');
      } else {
        // Unscrubbed DDoS / Bots resist non-WAF layers heavily
        stateMult = 0.25;
      }
    }

    if (enemy.type === 'flash' && !enemy.shaped) {
      if (tower.type === 'limiter') {
        enemy.shaped = true;
        if (enemy.mesh.shieldMesh) enemy.mesh.shieldMesh.visible = false;
        this.emitCallout(enemy.mesh.root.position, 'SHAPED!', '#fbbf24');
      } else if (tower.type === 'kafka') {
        // Kafka peak-shaving queue blasts straight through Burst Shields!
        stateMult = 1.0;
      } else {
        // Single-target towers are mitigated by Burst Surge Shield until shaped
        stateMult = 0.35;
      }
    }

    if (enemy.type === 'slowsql' && !enemy.armorBroken && tower.type === 'shard') {
      enemy.armorBroken = true;
      if (enemy.mesh.shieldMesh) enemy.mesh.shieldMesh.visible = false;
      this.emitCallout(enemy.mesh.root.position, 'INDEX BREAK!', '#10b981');
    }

    if (enemy.isBoss) {
      const matchesPhase =
        (enemy.bossPhase === 'waf' && tower.type === 'waf') ||
        (enemy.bossPhase === 'kafka' && (tower.type === 'kafka' || tower.type === 'limiter')) ||
        (enemy.bossPhase === 'shard' && tower.type === 'shard');
      stateMult = matchesPhase ? 1.85 : 0.38;
    }

    const effectiveArmor = tower.type === 'shard' || enemy.armorBroken ? 0 : enemy.armor;
    const finalDmg = Math.max(2, rawDamage * baseMult * stateMult - effectiveArmor);

    enemy.hp -= finalDmg;

    // Boss 3-Phase Dynamic Shield Transitions (100%->65% WAF, 65%->30% Kafka/Limiter, 30%->0% DB Shard)
    if (enemy.isBoss && enemy.hp > 0) {
      const hpRatio = enemy.hp / enemy.maxHp;
      const nextPhase: BossPhase = hpRatio > 0.65 ? 'waf' : hpRatio > 0.3 ? 'kafka' : 'shard';
      if (nextPhase !== enemy.bossPhase) {
        enemy.bossPhase = nextPhase;
        const phaseColor = nextPhase === 'kafka' ? 0xa855f7 : 0x10b981;
        if (enemy.mesh.shieldMesh) {
          (enemy.mesh.shieldMesh.material as THREE.MeshBasicMaterial).color.setHex(phaseColor);
        }
        this.spawnShockwave(enemy.mesh.root.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 7, phaseColor);
        this.emitCallout(
          enemy.mesh.root.position,
          nextPhase === 'kafka' ? 'PHASE 2 · NEED KAFKA!' : 'PHASE 3 · NEED SHARDS!',
          nextPhase === 'kafka' ? '#c084fc' : '#10b981',
        );
      }
    }

    // Update 3D health bar
    enemy.mesh.hpBarGroup.visible = true;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.mesh.hpFill.scale.x = Math.max(0.001, ratio);
    enemy.mesh.hpFillMat.color.setHex(ratio > 0.55 ? 0x22c55e : ratio > 0.25 ? 0xfbbf24 : 0xef4444);

    if (enemy.hp <= 0) {
      enemy.dead = true;
      tower.kills += 1;
      this.totalHandled += 1;
      this.recentKillsWindow.push(this.elapsed);

      let earned = enemy.reward;
      if (tower.type === 'redis' || tower.type === 'cdn') {
        this.cacheHits += 1;
      }
      if (cfg.cacheBonus) {
        const bonus = cfg.cacheBonus + tower.extraCacheBonus + (tower.level - 1);
        earned += bonus;
        this.emitCallout(enemy.mesh.root.position, `+$${earned}`, '#fbbf24');
      }
      this.budget += earned;

      if (enemy.isBoss) {
        this.shakeIntensity = 0.75;
        this.spawnBurst(enemy.mesh.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xfacc15, 32);
      } else {
        this.spawnBurst(enemy.mesh.root.position.clone().add(new THREE.Vector3(0, 0.75, 0)), TRAFFIC_CONFIGS[enemy.type].color, 7);
      }

      if (this.selectedTowerId === tower.id) {
        this.callbacks.onSelectionChange(this.toSelectedInfo(tower));
      }
    }
  }

  private spawnBeam(start: THREE.Vector3, end: THREE.Vector3, color: number, radius: number, duration: number): void {
    const len = start.distanceTo(end);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(this.sharedBeamGeo, mat);
    mesh.position.copy(start);
    mesh.lookAt(end);
    mesh.scale.set(radius, radius, len);
    this.scene.add(mesh);

    this.beams.push({ line: mesh, life: duration, maxLife: duration });
  }

  private spawnProjectile(
    start: THREE.Vector3,
    target: THREE.Vector3,
    color: number,
    duration: number,
    onArrive: () => void,
  ): void {
    const mesh = new THREE.Mesh(this.sharedOrbGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, start, target, progress: 0, duration, color, onArrive });
  }

  private spawnShockwave(center: THREE.Vector3, maxScale: number, color: number): void {
    const mesh = new THREE.Mesh(
      this.sharedRingGeo,
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(center);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: 0.36, maxLife: 0.36, maxScale });
  }

  private spawnBurst(origin: THREE.Vector3, color: number, count: number): void {
    const maxParticles = 60;
    const budget = Math.min(count, Math.max(0, maxParticles - this.particles.length));
    for (let i = 0; i < budget; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 6.5,
        1.8 + Math.random() * 4.2,
        (Math.random() - 0.5) * 6.5,
      );
      this.particles.push({ mesh, velocity, life: 0.42, maxLife: 0.42 });
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        (b.line.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        (b.line.material as THREE.MeshBasicMaterial).opacity = b.life / b.maxLife;
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt / p.duration;
      if (p.progress >= 1) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        p.onArrive();
        this.projectiles.splice(i, 1);
      } else {
        p.mesh.position.lerpVectors(p.start, p.target, p.progress);
        p.mesh.position.y += Math.sin(p.progress * Math.PI) * 1.65;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(0.2 + t * sw.maxScale);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        pt.velocity.y -= 11 * dt;
        pt.mesh.position.addScaledVector(pt.velocity, dt);
        pt.mesh.rotation.x += dt * 6;
        pt.mesh.rotation.y += dt * 5;
        const alpha = pt.life / pt.maxLife;
        (pt.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
        pt.mesh.scale.setScalar(alpha);
      }
    }
  }

  private updateEnvironment(dt: number): void {
    // Rotate ingress rings
    this.env.ingressRings[0].rotation.z += dt * 1.1;
    this.env.ingressRings[1].rotation.z -= dt * 2.0;

    // Rotate Primary DB core rings & floating crystal
    this.env.dbRings[0].rotation.z += dt * 0.9;
    this.env.dbRings[1].rotation.y += dt * 1.4;
    this.env.dbRings[1].rotation.x += dt * 0.7;
    this.env.dbRings[2].rotation.y += dt * 1.8;
    this.env.dbRings[2].position.y = 2.65 + Math.sin(this.elapsed * 3) * 0.12;

    // Animate glowing data pulses in 1 batched InstancedMesh (zero Vector3 allocations)
    const progresses = this.env.flowDotProgress;
    for (let i = 0; i < progresses.length; i++) {
      progresses[i] = (progresses[i] + dt * 0.095) % 1;
      this.fiberCurve.getPoint(progresses[i], this.tmpFlowPt);
      this.tmpFlowDummy.position.set(this.tmpFlowPt.x, 0.13, this.tmpFlowPt.z);
      this.tmpFlowDummy.updateMatrix();
      this.env.flowDotsMesh.setMatrixAt(i, this.tmpFlowDummy.matrix);
    }
    this.env.flowDotsMesh.instanceMatrix.needsUpdate = true;

    // Gentle drift of ambient particles
    this.env.ambientParticles.rotation.y += dt * 0.03;

    // Subtle LED pulse on 3 shared background rack materials
    this.env.rackLeds.forEach((mat, i) => {
      mat.emissiveIntensity = 0.8 + Math.sin(this.elapsed * 3.5 + i * 1.3) * 0.55;
    });

    // Animate glowing data pulses traveling along active 3D Synergy Links
    for (const link of this.synergyLinks) {
      link.progress = (link.progress + dt * 0.85) % 1;
      link.pulse.position.lerpVectors(link.start, link.end, link.progress);
    }

    // Gentle pulse on 3D Blueprint Hint markers
    for (const marker of this.blueprintGroup.children) {
      marker.rotation.y += dt * 0.9;
    }
  }

  private updateDbVisuals(): void {
    const ratio = this.hp / MAX_DB_HP;
    const color = ratio > 0.6 ? 0x10b981 : ratio > 0.3 ? 0xf59e0b : 0xef4444;
    this.env.dbCoreMat.color.setHex(color);
    this.env.dbCoreMat.emissive.setHex(color);
    this.env.dbLight.color.setHex(color);
  }

  private buildNextWavePreview(): NextWavePreview | null {
    if (this.phase !== 'playing' || this.waveActive) return null;
    const nextNum = this.wave + 1;
    if (!this.endless && nextNum > WAVES.length) return null;
    const cfg = nextNum <= WAVES.length ? WAVES[nextNum - 1] : generateEndlessWave(nextNum);

    const threatMap = new Map<TrafficType, number>();
    const recSet = new Set<TowerType>();
    for (const grp of cfg.groups) {
      threatMap.set(grp.type, (threatMap.get(grp.type) ?? 0) + grp.count);
      for (const t of TRAFFIC_COUNTERS[grp.type]) {
        recSet.add(t);
      }
    }

    return {
      wave: cfg.wave,
      nameZh: cfg.nameZh,
      nameEn: cfg.nameEn,
      threats: Array.from(threatMap.entries()).map(([type, count]) => ({ type, count })),
      recommendedTowers: Array.from(recSet).slice(0, 4),
    };
  }

  private emitTelemetry(force = false): void {
    if (!force && this.elapsed - this.lastTelemetryEmit < 0.15) return;
    this.lastTelemetryEmit = this.elapsed;

    // Prune kill timestamps older than 3s for smooth QPS readout
    const cutoff = this.elapsed - 3;
    while (this.recentKillsWindow.length > 0 && this.recentKillsWindow[0] < cutoff) {
      this.recentKillsWindow.shift();
    }

    const activeLoad = this.enemies.length;
    const liveQps = Math.round(activeLoad * 185 + this.recentKillsWindow.length * 140);
    const p99Ms = Math.round(12 + activeLoad * 4.5 + (MAX_DB_HP - this.hp) * 1.2);
    const totalAttempts = this.totalHandled + this.totalLeaked;
    const cacheHitRate = this.totalHandled > 0 ? Math.round((this.cacheHits / this.totalHandled) * 100) : 0;
    const errorRate = totalAttempts > 0 ? Number(((this.totalLeaked / totalAttempts) * 100).toFixed(1)) : 0;

    const boss = this.enemies.find((e) => e.isBoss && !e.dead);

    this.callbacks.onTelemetry({
      hp: this.hp,
      maxHp: MAX_DB_HP,
      budget: this.budget,
      wave: this.wave,
      totalWaves: WAVES.length,
      endless: this.endless,
      qps: liveQps,
      p99Ms,
      cacheHitRate,
      errorRate,
      totalHandled: this.totalHandled,
      totalLeaked: this.totalLeaked,
      waveActive: this.waveActive,
      paused: this.paused,
      speed: this.speed,
      fps: this.currentFps,
      phase: this.phase,
      circuitBreakerCooldown: Math.ceil(this.circuitBreakerCooldown),
      circuitBreakerActive: Number(this.circuitBreakerActive.toFixed(1)),
      nextWavePreview: this.buildNextWavePreview(),
      activeSynergies: { ...this.activeSynergyCounts },
      activeBoss: boss
        ? {
            nameZh: '双11 零点流量洪峰 (P0)',
            nameEn: '11.11 Midnight Peak Tsunami (P0)',
            hp: Math.max(0, Math.round(boss.hp)),
            maxHp: boss.maxHp,
            bossPhase: boss.bossPhase,
          }
        : null,
    });
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, this.clock.getDelta());

    this.fpsFrameCount += 1;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrameCount / this.fpsAccum);
      this.fpsFrameCount = 0;
      this.fpsAccum = 0;
    }

    // Gentle orbit on title screen for cinematic backdrop
    if (this.phase === 'title') {
      this.elapsed += rawDt;
      const angle = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(angle) * 26, 21, Math.cos(angle) * 24);
      this.camera.lookAt(0, 0.5, 0.5);
      this.updateEnvironment(rawDt);
      this.renderFrame();
      return;
    }

    const simDt = this.paused ? 0 : rawDt * this.speed;
    this.elapsed += simDt;

    if (this.phase === 'playing' && !this.paused) {
      if (this.circuitBreakerCooldown > 0) this.circuitBreakerCooldown = Math.max(0, this.circuitBreakerCooldown - simDt);
      if (this.circuitBreakerActive > 0) this.circuitBreakerActive = Math.max(0, this.circuitBreakerActive - simDt);
      this.updateSpawning(simDt);
      this.updateEnemies(simDt);
      this.updateTowers(simDt);
      this.updateEffects(simDt);
    }

    this.updateEnvironment(rawDt);
    this.controls.update();

    // Camera shake decay
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.05, rawDt);
    } else {
      this.shakeIntensity = 0;
    }

    this.emitTelemetry(false);
    this.renderFrame();
  };

  private renderFrame(): void {
    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
