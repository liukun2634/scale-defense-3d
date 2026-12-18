import type { GridCoord, TowerConfig, TowerType, TrafficConfig, TrafficType, WaveConfig } from './types';

export const GRID_COLS = 16;
export const GRID_ROWS = 12;
export const TILE_SIZE = 2.0;

export const INITIAL_BUDGET = 320;
export const MAX_DB_HP = 100;

export const PATH_WAYPOINTS: GridCoord[] = [
  { x: 0, z: 2 },
  { x: 4, z: 2 },
  { x: 4, z: 9 },
  { x: 8, z: 9 },
  { x: 8, z: 2 },
  { x: 12, z: 2 },
  { x: 12, z: 7 },
  { x: 15, z: 7 },
];

export function expandPathTiles(waypoints: GridCoord[]): GridCoord[] {
  const tiles: GridCoord[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = Math.sign(b.x - a.x);
    const dz = Math.sign(b.z - a.z);
    let cx = a.x;
    let cz = a.z;
    if (i === 0) tiles.push({ x: cx, z: cz });
    while (cx !== b.x || cz !== b.z) {
      cx += dx;
      cz += dz;
      tiles.push({ x: cx, z: cz });
    }
  }
  return tiles;
}

export const PATH_TILES: GridCoord[] = expandPathTiles(PATH_WAYPOINTS);

export function gridKey(x: number, z: number): string {
  return `${x},${z}`;
}

export const PATH_TILE_SET = new Set(PATH_TILES.map((t) => gridKey(t.x, t.z)));

export function gridToWorld(x: number, z: number): { x: number; z: number } {
  return {
    x: (x - (GRID_COLS - 1) / 2) * TILE_SIZE,
    z: (z - (GRID_ROWS - 1) / 2) * TILE_SIZE,
  };
}

export const TOWER_ORDER: TowerType[] = ['cdn', 'waf', 'redis', 'limiter', 'kafka', 'shard'];

export const TOWER_CONFIGS: Record<TowerType, TowerConfig> = {
  cdn: {
    type: 'cdn',
    cost: 60,
    color: 0x00e5ff,
    accentHex: '#00e5ff',
    range: 7.4,
    damage: 16,
    fireRate: 1.9,
    multipliers: { read: 2.0, crawler: 1.1, flash: 1.15, slowsql: 0.65 },
    shortcut: '1',
  },
  waf: {
    type: 'waf',
    cost: 85,
    color: 0xff5252,
    accentHex: '#ff5252',
    range: 5.6,
    damage: 15,
    fireRate: 3.1,
    multipliers: { ddos: 2.6, crawler: 2.4, read: 0.85, slowsql: 0.6 },
    shortcut: '2',
  },
  redis: {
    type: 'redis',
    cost: 110,
    color: 0xf43f5e,
    accentHex: '#f43f5e',
    range: 5.2,
    damage: 17,
    fireRate: 2.2,
    multiTarget: 2,
    cacheBonus: 3,
    multipliers: { read: 1.8, flash: 1.45, slowsql: 0.55 },
    shortcut: '3',
  },
  limiter: {
    type: 'limiter',
    cost: 80,
    color: 0xfbbf24,
    accentHex: '#fbbf24',
    range: 4.8,
    damage: 11,
    fireRate: 1.15,
    splashRadius: 4.8,
    slowFactor: 0.48,
    slowDuration: 2.2,
    multipliers: { ddos: 1.5, flash: 1.4, crawler: 1.3 },
    shortcut: '4',
  },
  kafka: {
    type: 'kafka',
    cost: 130,
    color: 0xa855f7,
    accentHex: '#a855f7',
    range: 6.2,
    damage: 34,
    fireRate: 0.9,
    splashRadius: 3.2,
    multipliers: { flash: 2.1, ddos: 1.7, read: 1.1, slowsql: 1.0 },
    shortcut: '5',
  },
  shard: {
    type: 'shard',
    cost: 155,
    color: 0x10b981,
    accentHex: '#10b981',
    range: 6.8,
    damage: 78,
    fireRate: 0.72,
    multipliers: { slowsql: 2.3, boss: 1.85, flash: 1.0 },
    shortcut: '6',
  },
};

export const TRAFFIC_CONFIGS: Record<TrafficType, TrafficConfig> = {
  read: {
    type: 'read',
    hp: 42,
    speed: 3.4,
    reward: 9,
    dbDamage: 5,
    color: 0x38bdf8,
    scale: 0.46,
  },
  crawler: {
    type: 'crawler',
    hp: 58,
    speed: 4.6,
    reward: 11,
    dbDamage: 6,
    color: 0xf97316,
    scale: 0.48,
  },
  ddos: {
    type: 'ddos',
    hp: 30,
    speed: 5.2,
    reward: 6,
    dbDamage: 4,
    color: 0xff3b5c,
    scale: 0.4,
  },
  flash: {
    type: 'flash',
    hp: 86,
    speed: 4.1,
    reward: 13,
    dbDamage: 8,
    color: 0xfacc15,
    scale: 0.52,
  },
  slowsql: {
    type: 'slowsql',
    hp: 320,
    speed: 1.95,
    reward: 32,
    dbDamage: 16,
    color: 0xc084fc,
    scale: 0.74,
    armor: 8,
  },
  boss: {
    type: 'boss',
    hp: 2600,
    speed: 1.55,
    reward: 200,
    dbDamage: 55,
    color: 0xff1e56,
    scale: 1.25,
    armor: 12,
    isBoss: true,
  },
};

export const WAVES: WaveConfig[] = [
  {
    wave: 1,
    nameZh: '服务上线 · 正常读流量',
    nameEn: 'Production Launch · Read Traffic',
    tipZh: '在入口拐角部署 CDN 边缘节点 或 Redis 缓存，快速消化 GET 请求并积累预算。',
    tipEn: 'Deploy CDN Edge or Redis Cache near corners to absorb GET traffic and earn budget.',
    rewardBonus: 45,
    groups: [{ type: 'read', count: 10, interval: 0.85 }],
  },
  {
    wave: 2,
    nameZh: '早高峰 + 静态资源激增',
    nameEn: 'Morning Peak · Read Surge',
    tipZh: 'Redis 缓存可同时命中多条读请求，击杀还能返还额外预算。',
    tipEn: 'Redis hits multiple targets at once and grants +$3 bonus budget per kill.',
    rewardBonus: 55,
    groups: [
      { type: 'read', count: 14, interval: 0.65, delayAfter: 1.4 },
      { type: 'crawler', count: 4, interval: 0.85 },
    ],
  },
  {
    wave: 3,
    nameZh: '恶意爬虫扫描风暴',
    nameEn: 'Bot & Crawler Scraping Storm',
    tipZh: '高速爬虫正在抓取接口！部署 WAF 防火墙（2.4x 克制）精准清洗。',
    tipEn: 'Fast scrapers incoming! WAF Firewall deals 2.4x damage to Crawlers.',
    rewardBonus: 65,
    groups: [
      { type: 'crawler', count: 12, interval: 0.55, delayAfter: 1.2 },
      { type: 'read', count: 10, interval: 0.55 },
    ],
  },
  {
    wave: 4,
    nameZh: 'SYN Flood DDoS 攻击',
    nameEn: 'SYN Flood DDoS Attack',
    tipZh: '高密度 DDoS 洪泛来袭！WAF + Rate Limiter 限流器减速组合效果极佳。',
    tipEn: 'Dense DDoS swarm detected! Pair WAF with Rate Limiter AoE slow.',
    rewardBonus: 75,
    groups: [
      { type: 'ddos', count: 24, interval: 0.28, delayAfter: 1.5 },
      { type: 'crawler', count: 8, interval: 0.45 },
    ],
  },
  {
    wave: 5,
    nameZh: '整点秒杀洪峰 (POST /seckill)',
    nameEn: 'Flash-Sale Burst Spike',
    tipZh: '高并发秒杀集群逼近！Kafka 消息队列的范围削峰溅射可瞬间清场。',
    tipEn: 'Flash-Sale clusters surging! Kafka Queue splash AoE shreds dense bursts.',
    rewardBonus: 90,
    groups: [
      { type: 'flash', count: 14, interval: 0.42, delayAfter: 1.6 },
      { type: 'read', count: 12, interval: 0.35 },
    ],
  },
  {
    wave: 6,
    nameZh: '慢 SQL 锁表危机',
    nameEn: 'Slow SQL Lock Contention',
    tipZh: '重甲慢查询（SELECT * JOIN）会无视小额伤害！部署 DB 读写分片破甲击穿。',
    tipEn: 'Armored Slow SQL queries resist light hits! Build DB Read Shards to pierce armor.',
    rewardBonus: 105,
    groups: [
      { type: 'slowsql', count: 5, interval: 2.1, delayAfter: 1.2 },
      { type: 'read', count: 12, interval: 0.45 },
    ],
  },
  {
    wave: 7,
    nameZh: '缓存击穿 · 混合压测',
    nameEn: 'Cache Stampede · Mixed Surge',
    tipZh: '热点 Key 过期引发缓存击穿！升级核心弯道的 Redis 与限流器保持稳态。',
    tipEn: 'Hot key expired! Scale up Redis and Rate Limiters on U-turn islands.',
    rewardBonus: 115,
    groups: [
      { type: 'read', count: 18, interval: 0.3, delayAfter: 0.8 },
      { type: 'slowsql', count: 4, interval: 1.6, delayAfter: 1.0 },
      { type: 'flash', count: 12, interval: 0.38 },
    ],
  },
  {
    wave: 8,
    nameZh: 'DDoS + 秒杀双线夹击',
    nameEn: 'Dual Storm: DDoS + Flash Sale',
    tipZh: '前排 WAF 清洗 DDoS，中路 Kafka + 限流器削峰填谷，注意保护主库连接池！',
    tipEn: 'WAF up front for DDoS, Kafka + Limiter mid-lane for Flash Sales!',
    rewardBonus: 130,
    groups: [
      { type: 'ddos', count: 32, interval: 0.2, delayAfter: 0.9 },
      { type: 'flash', count: 18, interval: 0.32, delayAfter: 1.0 },
      { type: 'crawler', count: 12, interval: 0.35 },
    ],
  },
  {
    wave: 9,
    nameZh: '全链路极限压测',
    nameEn: 'Full-Stack Stress Tsunami',
    tipZh: '大促前最后一次全链路演练，尽快将关键节点扩容到 Lv.3！',
    tipEn: 'Final pre-midnight stress test — scale key nodes to Lv.3 before the Boss!',
    rewardBonus: 150,
    groups: [
      { type: 'slowsql', count: 6, interval: 1.4, delayAfter: 0.8 },
      { type: 'flash', count: 18, interval: 0.28, delayAfter: 0.8 },
      { type: 'ddos', count: 28, interval: 0.18 },
      { type: 'slowsql', count: 4, interval: 1.3 },
    ],
  },
  {
    wave: 10,
    nameZh: 'P0 BOSS · 双11 零点洪峰',
    nameEn: 'P0 BOSS · 11.11 Midnight Peak',
    tipZh: '终极流量海啸降临！用限流器拖住 Boss，集中 DB 读写分片与 Lv.3 火力全开！',
    tipEn: 'The Midnight Tsunami Boss is here! Slow it with Limiters and focus DB Shards!',
    rewardBonus: 260,
    groups: [
      { type: 'ddos', count: 20, interval: 0.22, delayAfter: 1.0 },
      { type: 'boss', count: 1, interval: 1.0, delayAfter: 1.5 },
      { type: 'flash', count: 16, interval: 0.35, delayAfter: 1.0 },
      { type: 'slowsql', count: 4, interval: 1.5 },
    ],
  },
];

export function generateEndlessWave(waveNum: number): WaveConfig {
  const extra = waveNum - WAVES.length;
  return {
    wave: waveNum,
    nameZh: `无尽压测 #${waveNum} · 弹性扩容挑战`,
    nameEn: `Endless Stress #${waveNum} · Auto-Scale`,
    tipZh: `流量强度 x${(1 + extra * 0.22).toFixed(2)}，保持全链路高可用！`,
    tipEn: `Traffic intensity x${(1 + extra * 0.22).toFixed(2)} — hold 99.99% SLA!`,
    rewardBonus: 160 + extra * 25,
    groups: [
      { type: 'ddos', count: 22 + extra * 4, interval: Math.max(0.12, 0.22 - extra * 0.01), delayAfter: 0.8 },
      { type: 'flash', count: 14 + extra * 3, interval: 0.28, delayAfter: 0.8 },
      { type: 'slowsql', count: 4 + Math.floor(extra * 1.2), interval: 1.2, delayAfter: 1.0 },
      ...(waveNum % 3 === 0 ? [{ type: 'boss' as TrafficType, count: 1 + Math.floor(extra / 6), interval: 3.5 }] : []),
    ],
  };
}
