# ScaleDefense 3D — High-Concurrency System Architecture Tower Defense

> **Defend your Primary Database from real-world traffic storms in a 3D cyber datacenter.**
> Built with **Three.js + TypeScript + Vite** — 100% procedural 3D models & Web Audio synthesized SFX, zero external assets, instant load.

[中文介绍](#中文说明) · [Quick Start](#quick-start) · [Architecture Guide](#architecture-mapping)

---

## Features

- **6 Real-World Infrastructure Towers** (each with custom procedural 3D geometry & 3 visual upgrade tiers):
  - **CDN Edge Node** — Ultra-long range sniping; 2× damage against `GET /api` read traffic.
  - **WAF Firewall** — Rapid scrubbing pulses; 2.5× damage against `SYN Flood` DDoS & web crawlers.
  - **Redis Cache Cluster** — Multi-target cache-hit beams; refunds `+$3` cloud budget per cache-hit kill.
  - **Rate Limiter** — Token-bucket AoE shockwave that slows bursts by 50% and smooths downstream load.
  - **Kafka Message Queue** — Peak-shaving splash orbs that shred dense `POST /seckill` Flash-Sale clusters.
  - **DB Read Shard** — Armor-piercing railgun built specifically for `SELECT * JOIN` Slow SQL & Bosses.
- **Live SRE Telemetry HUD**: Real-time **DB SLA (%)**, **QPS**, **P99 Latency (ms)**, **Cache Hit Rate**, and **5xx Error Rate**.
- **10 Handcrafted Traffic Waves + Endless Auto-Scaling Mode** — culminates in the **P0 BOSS: 11.11 Midnight Peak Tsunami**.
- **Bilingual (`中文 / EN`)** one-click toggle, Bloom post-processing toggle (runs smoothly even on integrated GPUs), and procedural Web Audio SFX.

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
