import type { Lang, TowerType, TrafficType } from './types';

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

export interface I18nDict {
  subtitle: string;
  sla: string;
  budget: string;
  wave: string;
  cacheHit: string;
  startWave: string;
  waveRunning: string;
  dmg: string;
  range: string;
  rate: string;
  handled: string;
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
  incidentWave: (n: number) => string;
  notEnoughBudget: string;
  towerPlaced: (name: string) => string;
  towerUpgraded: (name: string, lv: number) => string;
  waveCleared: (n: number, bonus: number) => string;
  dbHitAlert: (name: string, dmg: number) => string;
  towers: Record<TowerType, TowerCopy>;
  traffic: Record<TrafficType, TrafficCopy>;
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
    dmg: '吞吐打击力',
    range: '覆盖半径',
    rate: '并发速率',
    handled: '已拦截请求',
    upgrade: '扩容升级',
    maxLevel: '已达顶配',
    sell: '下线回收',
    controlsHint: '左键部署/选中 · 右键旋转视角 · 滚轮缩放 · 1-6 切换组件 · Space 发起波次 · Esc 取消',
    titleHeadline: 'ScaleDefense 3D',
    titleBody:
      '真实互联网高并发攻防演练！一波波正常请求、爬虫、DDoS 洪泛、秒杀洪峰与慢 SQL 正涌向你的核心主库。合理规划预算，部署 CDN、WAF、Redis、限流器、Kafka 与分片节点，守护系统 99.99% SLA！',
    startBtn: '进入机房 · 开始部署',
    victoryEyebrow: 'SLA 99.99% ACHIEVED',
    victoryTitle: '扛住双11零点洪峰！',
    victoryBody: '你的分布式架构经受住了全链路压测与零点流量海啸，核心主库安然无恙！可以继续开启无尽自动扩缩容压测。',
    endlessBtn: '开启无尽压测',
    restartBtn: '重新部署架构',
    gameoverEyebrow: 'P0 OUTAGE · PRIMARY DB DOWN',
    gameoverTitle: '核心主库已宕机 (503)',
    gameoverBody: '高并发流量击穿了你的防线，数据库连接池彻底耗尽。复盘瓶颈，调整缓存与削峰策略再来一次！',
    statHandled: '总处理请求',
    statWaves: '扛过波次',
    statSla: '剩余 SLA',
    statCache: '缓存命中率',
    incidentWave: (n) => `WAVE ${n} · 流量告警`,
    notEnoughBudget: '云预算不足，无法部署或扩容',
    towerPlaced: (name) => `已上线节点：${name}`,
    towerUpgraded: (name, lv) => `${name} 已扩容至 Lv.${lv}`,
    waveCleared: (n, bonus) => `第 ${n} 波压测通过！SLA 奖励 +$${bonus}`,
    dbHitAlert: (name, dmg) => `主库遭受 ${name} 穿透，SLA -${dmg}%`,
    towers: {
      cdn: {
        name: 'CDN 边缘节点',
        role: '边缘加速层',
        shortDesc: '超远射程高速拦截，对正常读请求造成 2x 伤害。',
        counterTag: '克制: 读请求',
      },
      waf: {
        name: 'WAF 防火墙',
        role: '安全清洗层',
        shortDesc: '高频清洗脉冲，对 DDoS 洪泛与恶意爬虫造成 2.5x 伤害。',
        counterTag: '克制: DDoS / 爬虫',
      },
      redis: {
        name: 'Redis 缓存集群',
        role: '内存缓存层',
        shortDesc: '同时并发命中多条请求，缓存击杀额外返还 +$3 预算。',
        counterTag: '多目标 + 赚预算',
      },
      limiter: {
        name: 'Rate Limiter 限流器',
        role: '令牌桶整形层',
        shortDesc: '范围脉冲减速 50% 并持续削峰，防止下游被打垮。',
        counterTag: '范围减速 + AoE',
      },
      kafka: {
        name: 'Kafka 消息队列',
        role: '异步削峰层',
        shortDesc: '范围溅射爆破，专门吞噬高密度秒杀洪峰集群。',
        counterTag: '克制: 秒杀集群',
      },
      shard: {
        name: 'DB 读写分片',
        role: '存储扩展层',
        shortDesc: '高额破甲重型激光，专治慢 SQL 锁表与高血量 Boss。',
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
    dmg: 'Throughput DMG',
    range: 'Coverage Radius',
    rate: 'Fire Rate',
    handled: 'Requests Handled',
    upgrade: 'Scale Up',
    maxLevel: 'Max Tier',
    sell: 'Decommission',
    controlsHint: 'Left-click Build/Inspect · Right-drag Orbit · Scroll Zoom · Keys 1-6 Select · Space Next Wave · Esc Cancel',
    titleHeadline: 'ScaleDefense 3D',
    titleBody:
      'Defend your Primary Database from real-world traffic storms! Deploy CDN, WAF, Redis Cache, Rate Limiters, Kafka Queues, and DB Shards to survive DDoS floods, Flash-Sale spikes, Slow SQL locks, and the Midnight Peak Boss.',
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
      'Traffic overwhelmed your connection pool and took down the core database. Rebalance caching, rate limiting, and sharding to hold 99.99% SLA!',
    statHandled: 'Requests Handled',
    statWaves: 'Waves Survived',
    statSla: 'Remaining SLA',
    statCache: 'Cache Hit Rate',
    incidentWave: (n) => `WAVE ${n} · TRAFFIC ALERT`,
    notEnoughBudget: 'Insufficient Cloud Budget',
    towerPlaced: (name) => `Deployed: ${name}`,
    towerUpgraded: (name, lv) => `Scaled ${name} to Lv.${lv}`,
    waveCleared: (n, bonus) => `Wave ${n} mitigated! SLA Bonus +$${bonus}`,
    dbHitAlert: (name, dmg) => `${name} hit Primary DB! SLA -${dmg}%`,
    towers: {
      cdn: {
        name: 'CDN Edge Node',
        role: 'Edge Delivery',
        shortDesc: 'Ultra-long range interceptor. Deals 2x damage to Read requests.',
        counterTag: 'Counters: Reads',
      },
      waf: {
        name: 'WAF Firewall',
        role: 'Edge Security',
        shortDesc: 'Rapid scrubbing pulses. Deals 2.5x damage to DDoS & Crawlers.',
        counterTag: 'Counters: DDoS / Bots',
      },
      redis: {
        name: 'Redis Cache',
        role: 'In-Memory Cache',
        shortDesc: 'Multi-target cache beam. Earns +$3 bonus budget per cache-hit kill.',
        counterTag: 'Multi-hit + Income',
      },
      limiter: {
        name: 'Rate Limiter',
        role: 'Token Bucket',
        shortDesc: 'AoE shockwave slows traffic by 50% and smooths burst spikes.',
        counterTag: 'AoE Slow + Shaper',
      },
      kafka: {
        name: 'Kafka Queue',
        role: 'Async Peak Shaving',
        shortDesc: 'Explosive splash orbs that shred dense Flash-Sale clusters.',
        counterTag: 'Counters: Flash Sales',
      },
      shard: {
        name: 'DB Read Shard',
        role: 'Storage Scaling',
        shortDesc: 'Armor-piercing railgun built to melt Slow SQL & Boss traffic.',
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
