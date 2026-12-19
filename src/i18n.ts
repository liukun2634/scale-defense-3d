import type { BlueprintId, BossPhase, Lang, SynergyId, TargetStrategy, TowerType, TrafficType } from './types';

export interface TowerCopy {
  name: string;
  role: string;
  shortDesc: string;
  counterTag: string;
}

export interface TrafficCopy {
  name: string;
  tag: string;
}

export interface SynergyCopy {
  name: string;
  recipe: string;
  effect: string;
}

export interface BlueprintCopy {
  name: string;
  stage: string;
  desc: string;
}

export interface I18nDict {
  subtitle: string;
  sla: string;
  budget: string;
  wave: string;
  cacheHit: string;
  startWave: string;
  waveRunning: string;
  hintsBtn: string;
  breakerBtn: string;
  breakerActive: string;
  breakerToastTitle: string;
  breakerToastDetail: string;
  nextWaveLabel: string;
  recommendedLabel: string;
  starLabel: string;
  counterRulesHeading: string;
  bossPhases: Record<BossPhase, string>;
  counterRules: { threat: string; rule: string; color: string }[];
  dmg: string;
  range: string;
  rate: string;
  handled: string;
  strategyLabel: string;
  synergyLabel: string;
  noSynergyYet: string;
  upgrade: string;
  maxLevel: string;
  sell: string;
  controlsHint: string;
  titleHeadline: string;
  titleBody: string;
  startBtn: string;
  victoryEyebrow: string;
  victoryTitle: string;
  victoryBody: string;
  endlessBtn: string;
  restartBtn: string;
  gameoverEyebrow: string;
  gameoverTitle: string;
  gameoverBody: string;
  statHandled: string;
  statWaves: string;
  statSla: string;
  statCache: string;
  hintsTitle: string;
  hintsSub: string;
  synergiesHeading: string;
  blueprintsHeading: string;
  activeBadge: string;
  inactiveBadge: string;
  showOnMap: string;
  hideOnMap: string;
  clearHints: string;
  incidentWave: (n: number) => string;
  notEnoughBudget: string;
  towerPlaced: (name: string) => string;
  towerUpgraded: (name: string, lv: number) => string;
  synergyActivated: (name: string, effect: string) => string;
  waveCleared: (n: number, bonus: number) => string;
  dbHitAlert: (name: string, dmg: number) => string;
  strategies: Record<TargetStrategy, string>;
  synergies: Record<SynergyId, SynergyCopy>;
  blueprints: Record<BlueprintId, BlueprintCopy>;
  towers: Record<TowerType, TowerCopy>;
  traffic: Record<TrafficType, TrafficCopy>;
}

const LANG_STORAGE_KEY = 'scaledefense_lang';

const ZH_TIMEZONES = new Set([
  'Asia/Shanghai',
  'Asia/Chongqing',
  'Asia/Harbin',
  'Asia/Urumqi',
  'Asia/Hong_Kong',
  'Asia/Macau',
  'Asia/Taipei',
]);

/**
 * Auto-detect initial language by URL query (?lang=), saved preference, browser language, or regional timezone.
 */
export function detectInitialLang(): Lang {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang')?.toLowerCase();
    if (q === 'zh' || q === 'en') return q;

    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;

    const langs = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
    if (langs.some((l) => l.toLowerCase().startsWith('zh'))) return 'zh';

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && ZH_TIMEZONES.has(tz)) return 'zh';
  } catch {
    // fallback safely
  }
  return 'en';
}

export function saveLangPreference(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage failures
  }
}

export const I18N: Record<Lang, I18nDict> = {
  zh: {
    subtitle: '高并发架构塔防',
    sla: '核心库 SLA',
    budget: '云预算',
    wave: '流量波次',
    cacheHit: '缓存命中',
    startWave: '发起下一波',
    waveRunning: '流量压测中...',
    hintsBtn: '💡 架构参考',
    breakerBtn: '⚡ 熔断 [Q]',
    breakerActive: '熔断生效中',
    breakerToastTitle: '全局熔断降级已触发！',
    breakerToastDetail: '4.5 秒内全图流量降速 75% 并强制击碎秒杀突发护盾',
    nextWaveLabel: '即将来袭',
    recommendedLabel: '必需/推荐',
    starLabel: 'Star',
    counterRulesHeading: '分层拦截与破盾机制（重要）',
    bossPhases: {
      waf: '阶段 1/3 · DDoS 边缘盾（需 WAF 清洗）',
      kafka: '阶段 2/3 · 秒杀洪峰盾（需 Kafka / 限流削峰）',
      shard: '阶段 3/3 · 锁表重甲（需 DB 分片破甲）',
    },
    counterRules: [
      { threat: 'DDoS / 爬虫', rule: '绕过 Redis（免疫）！必须由 WAF 防火墙清洗破盾', color: '#ff5252' },
      { threat: '慢 SQL 锁表', rule: '穿透 CDN & Redis（免疫）！必须靠 DB 读写分片破甲', color: '#10b981' },
      { threat: '秒杀洪峰', rule: '自带突发减伤盾！需 限流器破盾 或 Kafka 队列直穿爆破', color: '#a855f7' },
      { threat: '正常读请求', rule: '由 CDN + Redis 高效消化并返现；漏给 DB 分片会过载减伤', color: '#00e5ff' },
    ],
    dmg: '吞吐打击力',
    range: '覆盖半径',
    rate: '并发速率',
    handled: '已拦截请求',
    strategyLabel: '调度算法',
    synergyLabel: '已激活架构组合',
    noSynergyYet: '暂无组合 — 相邻部署关联组件触发加成',
    upgrade: '扩容升级',
    maxLevel: '已达顶配',
    sell: '下线回收',
    controlsHint: '左键部署/选中 · 右键旋转 · 滚轮缩放 · 1-6 选组件 · Space 下一波 · 点击「💡 架构参考」查看组合加成',
    titleHeadline: 'ScaleDefense 3D',
    titleBody:
      '真实互联网高并发攻防演练！部署 CDN、WAF 防火墙、Redis 集群、令牌桶限流、Kafka 分区队列与数据库分片，相邻部署经典架构组合即可激活强力 3D 协同加成，扛住 DDoS、秒杀洪峰与双11海啸！',
    startBtn: '进入机房 · 开始部署',
    victoryEyebrow: 'SLA 99.99% ACHIEVED',
    victoryTitle: '扛住双11零点洪峰！',
    victoryBody: '你的分布式架构经受住了全链路压测与零点流量海啸，核心主库安然无恙！可以继续开启无尽自动扩缩容压测。',
    endlessBtn: '开启无尽压测',
    restartBtn: '重新部署架构',
    gameoverEyebrow: 'P0 OUTAGE · PRIMARY DB DOWN',
    gameoverTitle: '核心主库已宕机 (503)',
    gameoverBody: '高并发流量击穿了你的防线，数据库连接池彻底耗尽。打开「💡 架构参考」调整缓存与削峰组合再来一次！',
    statHandled: '总处理请求',
    statWaves: '扛过波次',
    statSla: '剩余 SLA',
    statCache: '缓存命中率',
    hintsTitle: '架构组合与推荐蓝图 (Hints)',
    hintsSub: '相邻部署（2.5 格内）自动建立 3D 能量链路并叠加真实属性加成',
    synergiesHeading: '协同架构组合 (Synergy Combos)',
    blueprintsHeading: '推荐参考配置（点击高亮 3D 机房点位）',
    activeBadge: '已激活',
    inactiveBadge: '未激活',
    showOnMap: '在 3D 机房高亮',
    hideOnMap: '关闭高亮',
    clearHints: '清除高亮',
    incidentWave: (n) => `WAVE ${n} · 流量告警`,
    notEnoughBudget: '云预算不足，无法部署或扩容',
    towerPlaced: (name) => `已上线节点：${name}`,
    towerUpgraded: (name, lv) => `${name} 已扩容至 Lv.${lv}`,
    synergyActivated: (name, effect) => `架构组合生效：${name}（${effect}）`,
    waveCleared: (n, bonus) => `第 ${n} 波压测通过！SLA 奖励 +$${bonus}`,
    dbHitAlert: (name, dmg) => `主库遭受 ${name} 穿透，SLA -${dmg}%`,
    strategies: {
      smart: '智能克制',
      first: '最前优先',
      strongest: '最高血量',
      cluster: '最密集群',
    },
    synergies: {
      edge_shield: {
        name: '边缘安全清洗',
        recipe: 'CDN + WAF',
        effect: '射速 +25% · 射程 +16% · 伤害 +15%',
      },
      multi_cache: {
        name: '多级缓存加速',
        recipe: 'CDN + Redis',
        effect: '伤害 +22% · 多目标 +1 · 命中返现 +$2',
      },
      peak_shaving: {
        name: '削峰填谷链路',
        recipe: '限流器 + Kafka',
        effect: '伤害 +28% · 溅射 +35% · 减速 +1.1s',
      },
      rw_split: {
        name: '缓存读写分离',
        recipe: 'Redis + DB 分片',
        effect: '破甲输出 +32% · 射速 +18%',
      },
      horizontal_cluster: {
        name: '同构集群扩容',
        recipe: '2× Redis / Kafka / 分片',
        effect: '集群伤害 +20% · 射速 +16%',
      },
    },
    blueprints: {
      opener_cache: {
        name: '开局黄金铁三角',
        stage: 'Wave 1–4 推荐',
        desc: '入口弯道部署 WAF + CDN + Redis，同时激活「边缘清洗」与「多级缓存」，前期稳吃读请求和 DDoS 并高速攒预算。',
      },
      seckill_shave: {
        name: '中路秒杀削峰阵列',
        stage: 'Wave 5–8 推荐',
        desc: 'U 型中岛部署 令牌桶限流 + 双 Kafka 集群，激活「削峰填谷 + 横向扩容」，双侧覆盖秒杀集群与洪峰。',
      },
      boss_breaker: {
        name: '终局破甲分片集群',
        stage: 'Wave 6–10 & Boss',
        desc: '主库前弯道部署 Redis + 双 DB 分片 + 限流器，激活「读写分离 + 集群扩容」，瞬间融化慢 SQL 与双11 Boss。',
      },
    },
    towers: {
      cdn: {
        name: 'CDN 边缘节点',
        role: '边缘加速层',
        shortDesc: '全球雷达边缘加速，对读请求造成 2x 伤害；邻近 WAF/Redis 触发协同。',
        counterTag: '克制: 读请求',
      },
      waf: {
        name: 'WAF 防火墙',
        role: '安全清洗层',
        shortDesc: '能量盾防火墙，高频扫描清洗 DDoS 与爬虫 (2.5x)；邻近 CDN 激活边缘清洗。',
        counterTag: '克制: DDoS / 爬虫',
      },
      redis: {
        name: 'Redis 缓存集群',
        role: '内存集群层',
        shortDesc: '1主2从三节点集群，多目标并发命中并返还预算；邻近 CDN/分片大幅增效。',
        counterTag: '多目标 + 赚预算',
      },
      limiter: {
        name: 'Rate Limiter 限流器',
        role: '令牌桶整形层',
        shortDesc: '令牌桶脉冲范围减速 50% 并持续削峰；邻近 Kafka 激活削峰填谷。',
        counterTag: '范围减速 + AoE',
      },
      kafka: {
        name: 'Kafka 消息队列',
        role: '异步削峰层',
        shortDesc: '三分区异步队列，自动瞄准最密集流量质心范围爆破，专克秒杀集群。',
        counterTag: '克制: 秒杀集群',
      },
      shard: {
        name: 'DB 读写分片',
        role: '存储分片层',
        shortDesc: '主从分片重型破甲激光，无视护甲融化慢 SQL 与 Boss；邻近 Redis 触发读写分离。',
        counterTag: '克制: 慢SQL / Boss',
      },
    },
    traffic: {
      read: { name: '正常读请求', tag: 'GET /api' },
      crawler: { name: '恶意爬虫', tag: 'BOT /scrape' },
      ddos: { name: 'DDoS 洪泛', tag: 'SYN Flood' },
      flash: { name: '秒杀洪峰', tag: 'POST /seckill' },
      slowsql: { name: '慢 SQL 锁表', tag: 'SELECT * JOIN' },
      boss: { name: '双11 零点洪峰', tag: 'P0 TSUNAMI' },
    },
  },
  en: {
    subtitle: 'High-Concurrency 3D TD',
    sla: 'DB SLA',
    budget: 'Cloud Budget',
    wave: 'Traffic Wave',
    cacheHit: 'Cache Hit',
    startWave: 'Launch Wave',
    waveRunning: 'Load Testing...',
    hintsBtn: '💡 Hints',
    breakerBtn: '⚡ Breaker [Q]',
    breakerActive: 'BREAKER ON',
    breakerToastTitle: 'Circuit Breaker Engaged!',
    breakerToastDetail: 'All traffic throttled by 75% for 4.5s & Burst Shields shattered!',
    nextWaveLabel: 'Incoming',
    recommendedLabel: 'Counters',
    starLabel: 'Star',
    counterRulesHeading: 'Layered Counters & Shield Breaking',
    bossPhases: {
      waf: 'Phase 1/3 · DDoS Edge Shield (WAF Scrubbing Required)',
      kafka: 'Phase 2/3 · Seckill Burst Shield (Kafka / Limiter Required)',
      shard: 'Phase 3/3 · Core Lock Armor (DB Shards Required)',
    },
    counterRules: [
      { threat: 'DDoS / Crawlers', rule: 'Bypass Redis (Immune)! Must be scrubbed by WAF Firewall', color: '#ff5252' },
      { threat: 'Slow SQL Lock', rule: 'Misses CDN & Redis (Immune)! Must be pierced by DB Shards', color: '#10b981' },
      { threat: 'Flash Sale Spike', rule: 'Burst Shield cuts single-target DMG! Use Rate Limiter or Kafka AoE', color: '#a855f7' },
      { threat: 'Read Requests', rule: 'Cache with CDN + Redis for bonus budget; raw reads overload DB Shards', color: '#00e5ff' },
    ],
    dmg: 'Throughput DMG',
    range: 'Coverage Radius',
    rate: 'Fire Rate',
    handled: 'Requests Handled',
    strategyLabel: 'Targeting Algorithm',
    synergyLabel: 'Active Synergies',
    noSynergyYet: 'None yet — place related nodes nearby for bonuses',
    upgrade: 'Scale Up',
    maxLevel: 'Max Tier',
    sell: 'Decommission',
    controlsHint: 'Click Build/Inspect · Right-drag Orbit · Scroll Zoom · 1-6 Select · Space Wave · Click "💡 Hints" for Synergy Blueprints',
    titleHeadline: 'ScaleDefense 3D',
    titleBody:
      'Defend your Primary Database from real-world traffic storms! Deploy CDN, WAF Firewall, Redis Clusters, Token-Bucket Limiters, Kafka Partitions & DB Shards — and link neighboring components to unlock Architecture Synergies!',
    startBtn: 'Enter Datacenter',
    victoryEyebrow: 'SLA 99.99% ACHIEVED',
    victoryTitle: 'Zero-Downtime Victory!',
    victoryBody:
      'Your distributed architecture survived every traffic surge and the Midnight Peak Boss. Continue into Endless Stress-Test mode to push your QPS limits!',
    endlessBtn: 'Endless Stress Test',
    restartBtn: 'Redeploy Stack',
    gameoverEyebrow: 'P0 OUTAGE · PRIMARY DB DOWN',
    gameoverTitle: 'Primary Database 503',
    gameoverBody:
      'Traffic overwhelmed your connection pool and took down the core database. Open "💡 Hints" to try proven synergy blueprints!',
    statHandled: 'Requests Handled',
    statWaves: 'Waves Survived',
    statSla: 'Remaining SLA',
    statCache: 'Cache Hit Rate',
    hintsTitle: 'Synergy Combos & Blueprints (Hints)',
    hintsSub: 'Place synergistic nodes within 2.5 tiles to form glowing 3D links & stack real buffs',
    synergiesHeading: 'Architecture Synergy Combos',
    blueprintsHeading: 'Recommended Layouts (Highlight on 3D Grid)',
    activeBadge: 'ACTIVE',
    inactiveBadge: 'LOCKED',
    showOnMap: 'Highlight on 3D Grid',
    hideOnMap: 'Hide Highlight',
    clearHints: 'Clear Grid',
    incidentWave: (n) => `WAVE ${n} · TRAFFIC ALERT`,
    notEnoughBudget: 'Insufficient Cloud Budget',
    towerPlaced: (name) => `Deployed: ${name}`,
    towerUpgraded: (name, lv) => `Scaled ${name} to Lv.${lv}`,
    synergyActivated: (name, effect) => `Synergy Linked: ${name} (${effect})`,
    waveCleared: (n, bonus) => `Wave ${n} mitigated! SLA Bonus +$${bonus}`,
    dbHitAlert: (name, dmg) => `${name} hit Primary DB! SLA -${dmg}%`,
    strategies: {
      smart: 'Smart Counter',
      first: 'First in Lane',
      strongest: 'Highest HP',
      cluster: 'Densest Cluster',
    },
    synergies: {
      edge_shield: {
        name: 'Edge Security Shield',
        recipe: 'CDN + WAF',
        effect: '+25% Fire Rate · +16% Range · +15% DMG',
      },
      multi_cache: {
        name: 'Multi-Tier Cache',
        recipe: 'CDN + Redis',
        effect: '+22% DMG · +1 Target · +$2 Hit Bonus',
      },
      peak_shaving: {
        name: 'Peak-Shaving Pipeline',
        recipe: 'Limiter + Kafka',
        effect: '+28% DMG · +35% Splash · +1.1s Slow',
      },
      rw_split: {
        name: 'Read/Write Separation',
        recipe: 'Redis + DB Shard',
        effect: '+32% Piercing DMG · +18% Fire Rate',
      },
      horizontal_cluster: {
        name: 'Horizontal Cluster',
        recipe: '2× Redis / Kafka / Shard',
        effect: '+20% Cluster DMG · +16% Fire Rate',
      },
    },
    blueprints: {
      opener_cache: {
        name: 'Edge-Cache Opener Trio',
        stage: 'Best for Wave 1–4',
        desc: 'Place WAF + CDN + Redis at the first corner to trigger both Edge Shield & Multi-Tier Cache, farming budget early.',
      },
      seckill_shave: {
        name: 'Mid-Lane Peak Shaver',
        stage: 'Best for Wave 5–8',
        desc: 'Build Rate Limiter + Twin Kafka on the center U-turn island to unlock Peak-Shaving + Horizontal Cluster against Flash Sales.',
      },
      boss_breaker: {
        name: 'R/W Split Boss Killer',
        stage: 'Wave 6–10 & Boss',
        desc: 'Place Redis + Twin DB Shards + Limiter before the DB to trigger R/W Split + Cluster Scaling and melt Slow SQL & Bosses.',
      },
    },
    towers: {
      cdn: {
        name: 'CDN Edge Node',
        role: 'Edge Delivery',
        shortDesc: 'Global radar array. 2x damage vs Reads; links with WAF or Redis for synergies.',
        counterTag: 'Counters: Reads',
      },
      waf: {
        name: 'WAF Firewall',
        role: 'Edge Security',
        shortDesc: 'Energy barrier firewall with laser scanner. 2.5x vs DDoS & Bots; links with CDN.',
        counterTag: 'Counters: DDoS / Bots',
      },
      redis: {
        name: 'Redis Cluster',
        role: 'In-Memory Cluster',
        shortDesc: '3-node Master/Replica cluster. Multi-hit + bonus income; links with CDN & DB Shards.',
        counterTag: 'Multi-hit + Income',
      },
      limiter: {
        name: 'Rate Limiter',
        role: 'Token Bucket',
        shortDesc: 'Token-bucket AoE shockwave slows traffic by 50%; links with Kafka for Peak-Shaving.',
        counterTag: 'AoE Slow + Shaper',
      },
      kafka: {
        name: 'Kafka Queue',
        role: 'Async Peak Shaving',
        shortDesc: '3-partition broker pipeline targeting densest cluster centroids to shred Flash Sales.',
        counterTag: 'Counters: Flash Sales',
      },
      shard: {
        name: 'DB Read Shard',
        role: 'Storage Sharding',
        shortDesc: 'Master-Replica sharded DB railgun piercing armor on Slow SQL & Bosses; links with Redis.',
        counterTag: 'Counters: Slow SQL / Boss',
      },
    },
    traffic: {
      read: { name: 'Read Request', tag: 'GET /api' },
      crawler: { name: 'Web Crawler', tag: 'BOT /scrape' },
      ddos: { name: 'DDoS Flood', tag: 'SYN Flood' },
      flash: { name: 'Flash Sale Spike', tag: 'POST /seckill' },
      slowsql: { name: 'Slow SQL Lock', tag: 'SELECT * JOIN' },
      boss: { name: '11.11 Midnight Peak', tag: 'P0 TSUNAMI' },
    },
  },
};
