# ScaleDefense 3D — High-Concurrency System Architecture Tower Defense

> **Defend your Primary Database from real-world traffic storms in a 3D cyber datacenter.**
> Built with **Three.js + TypeScript + Vite** — 100% procedural 3D architecture models, real-time Synergy Links, and Web Audio SFX. Zero external assets, instant load.

🚀 **[Live Demo](https://liukun2634.github.io/scale-defense-3d/)** · [中文介绍](#中文说明) · [Quick Start](#quick-start) · [Synergy Combos](#architecture-synergy-combos)

---

## Features

- **6 Iconic 3D Infrastructure Models** (procedurally crafted to match real-world architectures, with 3 visual upgrade tiers):
  - **CDN Edge Node** — Wireframe global PoP hologram + satellite relay dish; 2× damage against `GET /api` reads.
  - **WAF Firewall** — Glowing brick energy barrier wall + shield emblem + sweeping laser scanner; 2.5× damage against `SYN Flood` DDoS & bots.
  - **Redis Cluster** — 3-node Master/Replica topology with live replication beams & floating memory platters; multi-target hit + cloud budget refund.
  - **Rate Limiter** — Translucent Token Bucket with animated golden token discs; AoE 50% slow shockwave.
  - **Kafka Message Queue** — 3-partition broker pipeline with **densest-cluster centroid AoE targeting** to shred `POST /seckill` Flash-Sale swarms.
  - **DB Read Shard** — Primary + 2 Read Replica database cylinders + railgun; ignores armor on `SELECT * JOIN` Slow SQL & Bosses.
- **Architecture Synergy Combos & 3D Energy Links**: Place complementary nodes within 2.5 tiles to form pulsing 3D synergy links and unlock real stat buffs (with live hover preview lines before building!).
- **Interactive Blueprint Hints (`💡 Hints`)**: Built-in reference layouts that project pulsing holographic markers directly onto recommended 3D datacenter tiles.
- **Per-Tower Targeting Algorithms**: Switch any node between `Smart Counter`, `First in Lane`, `Highest HP`, and `Densest Cluster`.
- **Layered Defense & Shield-Breaking Mechanics**: Real-world traffic bypasses the wrong architecture layer — DDoS/Bots **bypass Redis** until scrubbed by **WAF**, Slow SQL **misses CDN & Redis** and requires **DB Shards**, Flash Sales carry a **Burst Shield** broken by **Rate Limiter** or pierced directly by **Kafka**, and the **11.11 Boss** cycles through 3 dynamic shield phases (`WAF → Kafka → DB Shard`)!
- **Active Skill — Circuit Breaker (`⚡ [Q]`)**: Global emergency throttle that slows all traffic by 75% for 4.5s and shatters active Burst Shields.
- **Incoming Wave Threat Preview**: Shows upcoming traffic composition and required counters before you launch each wave.
- **Auto-Region Bilingual UI (`中文 / EN`)**: Automatically selects Chinese or English based on locale/timezone, with one-click switching + live GitHub `⭐ Star` header badge.

## Architecture Synergy Combos

| Synergy | Components (≤ 2.5 tiles) | Bonus |
|---|---|---|
| **Edge Security Shield** | `CDN` + `WAF` | +25% Fire Rate · +16% Range · +15% DMG |
| **Multi-Tier Cache** | `CDN` + `Redis` | +22% DMG · +1 Target · +$2 Hit Refund |
| **Peak-Shaving Pipeline** | `Rate Limiter` + `Kafka` | +28% DMG · +35% Splash Radius · +1.1s Slow |
| **Read/Write Separation** | `Redis` + `DB Shard` | +32% Piercing DMG · +18% Fire Rate |
| **Horizontal Cluster** | `2× Redis` / `Kafka` / `Shard` | +20% Cluster DMG · +16% Fire Rate |

## Architecture Mapping

| Traffic Threat | Signature | Best Counter |
|---|---|---|
| Read Request (`GET /api`) | Steady balanced requests | **CDN Edge** + **Redis Cache** |
| Web Crawler (`BOT /scrape`) | High-speed endpoint scrapers | **WAF Firewall** |
| DDoS Flood (`SYN Flood`) | Massive fast swarms | **WAF Firewall** + **Rate Limiter** |
| Flash Sale (`POST /seckill`) | High-density burst clusters | **Kafka Queue** + **Rate Limiter** |
| Slow SQL (`SELECT * JOIN`) | Armored heavy queries | **DB Read Shard** |
| 11.11 Midnight Peak (`BOSS`) | P0 Traffic Tsunami | **Rate Limiter** + **Lv.3 DB Shards** |

## Quick Start

```bash
npm install
npm run dev
```

Build for production (ready for GitHub Pages / Vercel):

```bash
npm run build
```

---

## 中文说明

**ScaleDefense 3D（高并发架构 3D 塔防）** 是一款用 **Three.js + TypeScript** 纯代码打造的 3D 赛博机房塔防游戏，将真实后端高并发架构演进游戏化：

- **零外部素材**：所有 3D 机房、光纤总线、防御塔、流量包与音效均由 Three.js 与 Web Audio API 程序化生成，轻量秒开、核显流畅。
- **寓教于乐的架构克制**：用 **CDN + Redis** 消化读流量并赚取预算，用 **WAF** 清洗 DDoS 与爬虫，用 **限流器 + Kafka** 给秒杀洪峰削峰填谷，用 **DB 读写分片** 破甲解决慢 SQL 锁表与双11零点洪峰 Boss。
- **完整 SRE 监控大盘**：顶部实时展示核心库 SLA、QPS、P99 延迟、缓存命中率与 5xx 错误率，支持 1x/2x 倍速、暂停、中英文一键切换。

### 操作说明
- **左键**：部署防御塔 / 选中已有塔查看数据、扩容升级或下线回收
- **右键拖动**：旋转 3D 视角；**滚轮**：缩放视角；**R**：重置相机
- **快捷键 `1`–`6`**：快速切换架构组件；**`Space`**：发起下一波流量；**`Esc`**：取消选中

## License

MIT © [liukun2634](https://github.com/liukun2634)
