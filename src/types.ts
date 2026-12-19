export type Lang = 'zh' | 'en';

export type TowerType = 'cdn' | 'waf' | 'redis' | 'limiter' | 'kafka' | 'shard';

export type TrafficType = 'read' | 'crawler' | 'ddos' | 'flash' | 'slowsql' | 'boss';

export type GamePhase = 'title' | 'playing' | 'victory' | 'gameover';

export type TargetStrategy = 'smart' | 'first' | 'strongest' | 'cluster';

export type SynergyId =
  | 'edge_shield'
  | 'multi_cache'
  | 'peak_shaving'
  | 'rw_split'
  | 'horizontal_cluster';

export type BlueprintId = 'opener_cache' | 'seckill_shave' | 'boss_breaker';

export interface GridCoord {
  x: number;
  z: number;
}

export interface TowerConfig {
  type: TowerType;
  cost: number;
  color: number;
  accentHex: string;
  range: number;
  damage: number;
  fireRate: number; // shots per second
  splashRadius?: number;
  slowFactor?: number; // 0..1 multiplier
  slowDuration?: number;
  multiTarget?: number;
  cacheBonus?: number; // bonus budget on kill
  multipliers: Partial<Record<TrafficType, number>>;
  shortcut: string;
}

export interface SynergyDefinition {
  id: SynergyId;
  color: number;
  colorHex: string;
  pair: [TowerType, TowerType] | 'same_cluster';
  sameClusterTypes?: TowerType[];
  maxDistance: number;
  dmgBonus: number;
  rateBonus: number;
  rangeBonus: number;
  splashBonus?: number;
  extraTargets?: number;
  extraCacheBonus?: number;
  extraSlowDuration?: number;
}

export interface BlueprintSlot {
  x: number;
  z: number;
  tower: TowerType;
}

export interface BlueprintConfig {
  id: BlueprintId;
  synergies: SynergyId[];
  slots: BlueprintSlot[];
}

export interface TrafficConfig {
  type: TrafficType;
  hp: number;
  speed: number; // world units per second
  reward: number;
  dbDamage: number;
  color: number;
  scale: number;
  armor?: number; // flat damage reduction unless countered
  isBoss?: boolean;
}

export interface WaveSpawnGroup {
  type: TrafficType;
  count: number;
  interval: number; // seconds between spawns
  delayAfter?: number; // pause after group finishes
}

export interface WaveConfig {
  wave: number;
  nameZh: string;
  nameEn: string;
  tipZh: string;
  tipEn: string;
  rewardBonus: number;
  groups: WaveSpawnGroup[];
}

export type BossPhase = 'waf' | 'kafka' | 'shard';

export interface FloatingCallout {
  worldX: number;
  worldY: number;
  worldZ: number;
  text: string;
  color: string;
}

export interface NextWavePreview {
  wave: number;
  nameZh: string;
  nameEn: string;
  threats: { type: TrafficType; count: number }[];
  recommendedTowers: TowerType[];
}

export interface TelemetrySnapshot {
  hp: number;
  maxHp: number;
  budget: number;
  wave: number;
  totalWaves: number;
  endless: boolean;
  qps: number;
  p99Ms: number;
  cacheHitRate: number;
  errorRate: number;
  totalHandled: number;
  totalLeaked: number;
  waveActive: boolean;
  paused: boolean;
  speed: number;
  fps: number;
  phase: GamePhase;
  circuitBreakerCooldown: number;
  circuitBreakerActive: number;
  nextWavePreview: NextWavePreview | null;
  activeSynergies: Record<SynergyId, number>;
  activeBoss: { nameZh: string; nameEn: string; hp: number; maxHp: number; bossPhase: BossPhase } | null;
}

export interface SelectedTowerInfo {
  id: string;
  type: TowerType;
  level: number;
  maxLevel: number;
  baseDamage: number;
  effectiveDamage: number;
  baseRange: number;
  effectiveRange: number;
  baseFireRate: number;
  effectiveFireRate: number;
  strategy: TargetStrategy;
  synergies: SynergyId[];
  kills: number;
  upgradeCost: number | null;
  sellValue: number;
}
