export type Lang = 'zh' | 'en';

export type TowerType = 'cdn' | 'waf' | 'redis' | 'limiter' | 'kafka' | 'shard';

export type TrafficType = 'read' | 'crawler' | 'ddos' | 'flash' | 'slowsql' | 'boss';

export type GamePhase = 'title' | 'playing' | 'victory' | 'gameover';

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
  phase: GamePhase;
  activeBoss: { nameZh: string; nameEn: string; hp: number; maxHp: number } | null;
}

export interface SelectedTowerInfo {
  id: string;
  type: TowerType;
  level: number;
  maxLevel: number;
  damage: number;
  range: number;
  fireRate: number;
  kills: number;
  upgradeCost: number | null;
  sellValue: number;
}
