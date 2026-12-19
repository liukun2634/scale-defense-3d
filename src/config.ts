import type {
  BlueprintConfig,
  GridCoord,
  SynergyDefinition,
  SynergyId,
  TowerConfig,
  TowerType,
  TrafficConfig,
  TrafficType,
  WaveConfig,
} from './types';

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
    // Slow SQL bypasses CDN (0 = immune); unscrubbed DDoS/Crawler & unshaped Flash are handled in state logic
    multipliers: { read: 2.2, crawler: 1.0, ddos: 0.9, flash: 1.0, slowsql: 0, boss: 0.7 },
    shortcut: '1',
  },
  waf: {
    type: 'waf',
    cost: 85,
    color: 0xff5252,
    accentHex: '#ff5252',
    range: 5.8,
    damage: 16,
    fireRate: 3.1,
    // Dedicated DDoS & Crawler scrubber; weak vs Slow SQL (application-layer DB lock)
    multipliers: { ddos: 2.8, crawler: 2.6, read: 0.75, flash: 0.8, slowsql: 0.2, boss: 1.15 },
    shortcut: '2',
  },
  redis: {
    type: 'redis',
    cost: 110,
    color: 0xf43f5e,
    accentHex: '#f43f5e',
    range: 5.4,
    damage: 18,
    fireRate: 2.25,
    multiTarget: 2,
    cacheBonus: 3,
    // DDoS, Crawlers & Slow SQL bypass Redis cache completely (0 = immune!)
    multipliers: { read: 2.0, flash: 1.35, ddos: 0, crawler: 0, slowsql: 0, boss: 0.75 },
    shortcut: '3',
  },
  limiter: {
    type: 'limiter',
    cost: 80,
    color: 0xfbbf24,
    accentHex: '#fbbf24',
    range: 5.0,
    damage: 12,
    fireRate: 1.2,
    splashRadius: 5.0,
    slowFactor: 0.45,
    slowDuration: 2.4,
    // Shapes Flash Sale burst shields and slows all swarms; light damage vs Slow SQL
    multipliers: { ddos: 1.4, flash: 1.5, crawler: 1.3, read: 0.85, slowsql: 0.25, boss: 0.8 },
    shortcut: '4',
  },
  kafka: {
    type: 'kafka',
    cost: 130,
    color: 0xa855f7,
    accentHex: '#a855f7',
    range: 6.4,
    damage: 36,
    fireRate: 0.92,
    splashRadius: 3.4,
    // Peak-shaving powerhouse: ignores Flash Sale burst shield and async-buffers Slow SQL
    multipliers: { flash: 2.4, ddos: 1.5, read: 0.95, crawler: 1.0, slowsql: 1.25, boss: 1.15 },
    shortcut: '5',
  },
  shard: {
    type: 'shard',
    cost: 155,
    color: 0x10b981,
    accentHex: '#10b981',
    range: 7.0,
    damage: 82,
    fireRate: 0.75,
    // Heavy armor-piercer for Slow SQL & Boss; penalized on raw Read floods (cache them first!)
    multipliers: { slowsql: 2.6, boss: 2.0, flash: 0.9, read: 0.45, ddos: 0.35, crawler: 0.4 },
    shortcut: '6',
  },
};

export const TRAFFIC_COUNTERS: Record<TrafficType, TowerType[]> = {
  read: ['cdn', 'redis'],
  crawler: ['waf'],
  ddos: ['waf', 'limiter'],
  flash: ['kafka', 'limiter'],
  slowsql: ['shard', 'kafka'],
  boss: ['waf', 'kafka', 'shard', 'limiter'],
};

export const SYNERGY_ORDER: SynergyId[] = [
  'edge_shield',
  'multi_cache',
  'peak_shaving',
  'rw_split',
  'horizontal_cluster',
];

export const SYNERGY_CONFIGS: Record<SynergyId, SynergyDefinition> = {
  edge_shield: {
    id: 'edge_shield',
    color: 0x38bdf8,
    colorHex: '#38bdf8',
    pair: ['cdn', 'waf'],
    maxDistance: 5.2,
    dmgBonus: 0.15,
    rateBonus: 0.25,
    rangeBonus: 0.16,
  },
  multi_cache: {
    id: 'multi_cache',
    color: 0xf43f5e,
    colorHex: '#f43f5e',
    pair: ['cdn', 'redis'],
    maxDistance: 5.2,
    dmgBonus: 0.22,
    rateBonus: 0.12,
    rangeBonus: 0.08,
    extraTargets: 1,
    extraCacheBonus: 2,
  },
  peak_shaving: {
    id: 'peak_shaving',
    color: 0xc084fc,
    colorHex: '#c084fc',
    pair: ['limiter', 'kafka'],
    maxDistance: 5.2,
    dmgBonus: 0.28,
    rateBonus: 0.15,
    rangeBonus: 0.1,
    splashBonus: 0.35,
    extraSlowDuration: 1.1,
  },
  rw_split: {
    id: 'rw_split',
    color: 0x10b981,
    colorHex: '#10b981',
    pair: ['redis', 'shard'],
    maxDistance: 5.2,
    dmgBonus: 0.32,
    rateBonus: 0.18,
    rangeBonus: 0.08,
  },
  horizontal_cluster: {
    id: 'horizontal_cluster',
    color: 0xfbbf24,
    colorHex: '#fbbf24',
    pair: 'same_cluster',
    sameClusterTypes: ['redis', 'kafka', 'shard'],
    maxDistance: 4.4,
    dmgBonus: 0.2,
    rateBonus: 0.16,
    rangeBonus: 0.06,
  },
};

export const BLUEPRINTS: BlueprintConfig[] = [
  {
    id: 'opener_cache',
    synergies: ['edge_shield', 'multi_cache'],
    slots: [
      { x: 3, z: 3, tower: 'waf' },
      { x: 5, z: 3, tower: 'cdn' },
      { x: 5, z: 4, tower: 'redis' },
    ],
  },
  {
    id: 'seckill_shave',
    synergies: ['peak_shaving', 'horizontal_cluster'],
    slots: [
      { x: 6, z: 7, tower: 'limiter' },
      { x: 6, z: 5, tower: 'kafka' },
      { x: 7, z: 5, tower: 'kafka' },
    ],
  },
  {
    id: 'boss_breaker',
    synergies: ['rw_split', 'horizontal_cluster'],
    slots: [
      { x: 10, z: 4, tower: 'redis' },
      { x: 10, z: 5, tower: 'shard' },
      { x: 11, z: 5, tower: 'shard' },
      { x: 10, z: 6, tower: 'limiter' },
    ],
  },
];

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
    tipZh: '提示：把 CDN 与 Redis 紧挨部署在入口拐角，可激活「多级缓存」组合加成！',
    tipEn: 'Hint: Place CDN next to Redis near the first turn to activate Multi-Tier Cache synergy!',
    rewardBonus: 45,
    groups: [{ type: 'read', count: 10, interval: 0.85 }],
  },
  {
    wave: 2,
    nameZh: '早高峰 + 静态资源激增',
    nameEn: 'Morning Peak · Read Surge',
    tipZh: 'Redis 激活多级缓存组合后可同时命中 3 条请求，每击杀返还 +$5 云预算。',
    tipEn: 'With Multi-Tier Cache active, Redis hits 3 targets at once and refunds +$5/kill.',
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
    tipZh: '把 WAF 防火墙贴近 CDN 部署可激活「边缘安全清洗」(+25% 射速/+16% 射程)！',
    tipEn: 'Place WAF Firewall beside CDN for Edge Shield (+25% fire rate / +16% range)!',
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
    tipZh: '高密度 DDoS 来袭！WAF 边缘清洗 + Rate Limiter 令牌桶减速可防穿透。',
    tipEn: 'Dense DDoS swarm! Combine WAF Edge Shield with Rate Limiter AoE slow.',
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
    tipZh: '在中路弯道相邻部署 限流器 + Kafka 激活「削峰填谷」(+35% 溅射范围 / +28% 伤害)！',
    tipEn: 'Pair Rate Limiter + Kafka mid-lane for Peak-Shaving (+35% splash / +28% DMG)!',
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
    tipZh: '把 DB 读写分片贴近 Redis 激活「读写分离」(+32% 破甲输出)，专治慢查询！',
    tipEn: 'Place DB Shard next to Redis for R/W Split (+32% armor-piercing DMG) vs Slow SQL!',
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
    tipZh: '相邻部署两个同款 Redis / Kafka / 分片节点可触发「同构集群扩容」连线加成！',
    tipEn: 'Place 2+ identical Redis / Kafka / Shards together for Horizontal Cluster scaling!',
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
    tipZh: '点右上角「💡 架构参考」可直接在 3D 机房高亮推荐组合点位。',
    tipEn: 'Click "💡 Hints" in the top bar to highlight recommended synergy layouts on the 3D grid.',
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
    tipZh: '大促前最后一次全链路演练，把分片集群设为「最高血量优先」准备迎战 Boss！',
    tipEn: 'Final pre-Boss stress test — set DB Shards to "Highest HP" targeting for the Boss!',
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
    tipZh: '终极流量海啸降临！用限流器拖住 Boss，靠「读写分离 + 双分片集群」火力集火！',
    tipEn: 'The Midnight Tsunami Boss is here! Slow with Limiters and focus R/W Split Shard clusters!',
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
