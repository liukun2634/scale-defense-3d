import './styles.css';
import { BLUEPRINTS, SYNERGY_CONFIGS, SYNERGY_ORDER, TOWER_CONFIGS, TOWER_ORDER, TRAFFIC_CONFIGS } from './config';
import { ScaleDefenseGame } from './game';
import { I18N, detectInitialLang, saveLangPreference } from './i18n';
import type {
  GamePhase,
  Lang,
  SelectedTowerInfo,
  SynergyId,
  TargetStrategy,
  TelemetrySnapshot,
  TowerType,
  TrafficType,
} from './types';

let currentLang: Lang = detectInitialLang();
let latestTelemetry: TelemetrySnapshot | null = null;
let latestSelected: SelectedTowerInfo | null = null;
let toastTimer: number | null = null;
let hintsOpen = false;
let lastSynergySignature = '';
let lastPreviewSignature = '';

const STRATEGY_ORDER: TargetStrategy[] = ['smart', 'first', 'strongest', 'cluster'];

// DOM refs
const container = document.getElementById('canvas-container')!;
const calloutLayer = document.getElementById('callout-layer')!;
const githubStarCount = document.getElementById('github-star-count')!;
const hudHp = document.getElementById('hud-hp')!;
const hudBudget = document.getElementById('hud-budget')!;
const hudWave = document.getElementById('hud-wave')!;
const hudQps = document.getElementById('hud-qps')!;
const hudP99 = document.getElementById('hud-p99')!;
const hudCache = document.getElementById('hud-cache')!;
const hudErr = document.getElementById('hud-err')!;
const hudFps = document.getElementById('hud-fps')!;

const btnNextWave = document.getElementById('btn-next-wave') as HTMLButtonElement;
const btnBreaker = document.getElementById('btn-breaker') as HTMLButtonElement;
const btnHints = document.getElementById('btn-hints') as HTMLButtonElement;
const btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const btnCamera = document.getElementById('btn-camera') as HTMLButtonElement;
const btnBloom = document.getElementById('btn-bloom') as HTMLButtonElement;
const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
const btnLang = document.getElementById('btn-lang') as HTMLButtonElement;

const wavePreviewBar = document.getElementById('wave-preview-bar')!;
const hintsDrawer = document.getElementById('hints-drawer')!;
const btnCloseHints = document.getElementById('btn-close-hints') as HTMLButtonElement;
const btnClearBlueprint = document.getElementById('btn-clear-blueprint') as HTMLButtonElement;
const counterRulesListEl = document.getElementById('counter-rules-list')!;
const synergyListEl = document.getElementById('synergy-list')!;
const blueprintListEl = document.getElementById('blueprint-list')!;

const bossBarWrap = document.getElementById('boss-bar-wrap')!;
const bossNameEl = document.getElementById('boss-name')!;
const bossPhasePill = document.getElementById('boss-phase-pill')!;
const bossHpText = document.getElementById('boss-hp-text')!;
const bossFill = document.getElementById('boss-fill')!;

const incidentToast = document.getElementById('incident-toast')!;
const incidentBadge = document.getElementById('incident-badge')!;
const incidentTitle = document.getElementById('incident-title')!;
const incidentTip = document.getElementById('incident-tip')!;

const inspectorPanel = document.getElementById('inspector-panel')!;
const inspName = document.getElementById('insp-name')!;
const inspTier = document.getElementById('insp-tier')!;
const inspDesc = document.getElementById('insp-desc')!;
const inspSynergies = document.getElementById('insp-synergies')!;
const inspStrategyPills = document.getElementById('insp-strategy-pills')!;
const inspDmg = document.getElementById('insp-dmg')!;
const inspRange = document.getElementById('insp-range')!;
const inspRate = document.getElementById('insp-rate')!;
const inspKills = document.getElementById('insp-kills')!;
const inspUpgradeCost = document.getElementById('insp-upgrade-cost')!;
const inspSellVal = document.getElementById('insp-sell-val')!;
const btnUpgrade = document.getElementById('btn-upgrade') as HTMLButtonElement;
const btnSell = document.getElementById('btn-sell') as HTMLButtonElement;
const btnCloseInsp = document.getElementById('btn-close-insp') as HTMLButtonElement;

const towerDeck = document.getElementById('tower-deck')!;

const modalBackdrop = document.getElementById('modal-backdrop')!;
const modalEyebrow = document.getElementById('modal-eyebrow')!;
const modalTitle = document.getElementById('modal-title')!;
const modalBody = document.getElementById('modal-body')!;
const modalLegend = document.getElementById('modal-legend')!;
const modalStats = document.getElementById('modal-stats')!;
const btnModalPrimary = document.getElementById('btn-modal-primary') as HTMLButtonElement;
const btnModalSecondary = document.getElementById('btn-modal-secondary') as HTMLButtonElement;

function dict() {
  return I18N[currentLang];
}

function showToast(kind: 'wave' | 'info' | 'warn' | 'error', badge: string, title: string, detail = '', durationMs = 4600): void {
  incidentToast.className = `incident-toast ${kind === 'warn' ? 'warn' : kind === 'error' ? 'error' : ''}`;
  incidentBadge.textContent = badge;
  incidentTitle.textContent = title;
  incidentTip.textContent = detail;
  incidentTip.style.display = detail ? 'block' : 'none';
  incidentToast.classList.remove('hidden');

  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    incidentToast.classList.add('hidden');
  }, durationMs);
}

const game = new ScaleDefenseGame(container, {
  onTelemetry(snap) {
    latestTelemetry = snap;
    renderTelemetry(snap);
  },
  onSelectionChange(info) {
    latestSelected = info;
    renderInspector(info);
  },
  onAlert(kind, rawCode, detail) {
    const d = dict();
    if (rawCode === 'BUDGET') {
      showToast('error', 'BUDGET', d.notEnoughBudget, '', 2600);
    } else if (rawCode === 'BREAKER') {
      showToast('wave', 'BREAKER', d.breakerToastTitle, d.breakerToastDetail, 3600);
    } else if (rawCode.startsWith('SYNERGY:')) {
      const synId = rawCode.split(':')[1] as SynergyId;
      const synCopy = d.synergies[synId];
      showToast('wave', 'SYNERGY', d.synergyActivated(synCopy.name, synCopy.effect), synCopy.recipe, 4200);
      renderTowerDeck();
      if (hintsOpen) renderHintsDrawer();
    } else if (rawCode.startsWith('PLACED:')) {
      const type = rawCode.split(':')[1] as TowerType;
      showToast('info', 'DEPLOY', d.towerPlaced(d.towers[type].name), d.towers[type].shortDesc, 2500);
      renderTowerDeck();
      if (hintsOpen) renderHintsDrawer();
    } else if (rawCode.startsWith('CLEARED:')) {
      const [, waveStr, bonusStr] = rawCode.split(':');
      showToast('wave', 'SLA OK', d.waveCleared(Number(waveStr), Number(bonusStr)), '', 4000);
    } else if (rawCode.startsWith('DBHIT:')) {
      const [, tType, dmgStr] = rawCode.split(':');
      const trafficName = d.traffic[tType as TrafficType]?.name ?? tType;
      showToast('warn', 'DB WARN', d.dbHitAlert(trafficName, Number(dmgStr)), '', 3000);
    } else {
      showToast(kind, kind.toUpperCase(), rawCode, detail);
    }
  },
  onPhaseChange(phase) {
    renderModal(phase);
  },
  onCallout(screenX, screenY, text, color) {
    if (calloutLayer.childElementCount > 14) return;
    const el = document.createElement('div');
    el.className = 'floating-callout';
    el.textContent = text;
    el.style.left = `${Math.round(screenX)}px`;
    el.style.top = `${Math.round(screenY)}px`;
    el.style.color = color;
    calloutLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 1050);
  },
});

function renderTelemetry(snap: TelemetrySnapshot): void {
  const d = dict();
  hudHp.textContent = `${snap.hp}%`;
  hudHp.className = `metric-value ${snap.hp > 60 ? 'emerald' : snap.hp > 30 ? 'amber' : 'crimson'}`;

  hudBudget.textContent = `$${snap.budget}`;
  hudWave.textContent = snap.endless ? `${snap.wave} / ∞` : `${snap.wave} / ${snap.totalWaves}`;
  hudQps.textContent = snap.qps.toLocaleString();
  hudP99.textContent = `${snap.p99Ms}ms`;
  hudP99.className = `metric-value ${snap.p99Ms < 80 ? 'emerald' : snap.p99Ms < 180 ? 'amber' : 'crimson'}`;
  hudCache.textContent = `${snap.cacheHitRate}%`;
  hudErr.textContent = `${snap.errorRate.toFixed(1)}%`;
  hudErr.className = `metric-value ${snap.errorRate === 0 ? 'emerald' : snap.errorRate < 5 ? 'amber' : 'crimson'}`;
  hudFps.textContent = `${snap.fps}`;
  hudFps.className = `metric-value ${snap.fps >= 45 ? 'emerald' : snap.fps >= 25 ? 'amber' : 'crimson'}`;

  btnNextWave.disabled = snap.waveActive || snap.phase !== 'playing';
  btnNextWave.textContent = snap.waveActive ? d.waveRunning : d.startWave;

  // Circuit Breaker button status
  const breakerReady = snap.phase === 'playing' && !snap.paused && snap.circuitBreakerCooldown <= 0;
  btnBreaker.disabled = !breakerReady;
  btnBreaker.classList.toggle('engaged', snap.circuitBreakerActive > 0);
  if (snap.circuitBreakerActive > 0) {
    btnBreaker.textContent = `⚡ ${d.breakerActive} ${snap.circuitBreakerActive.toFixed(1)}s`;
  } else if (snap.circuitBreakerCooldown > 0) {
    btnBreaker.textContent = `⚡ ${snap.circuitBreakerCooldown}s`;
  } else {
    btnBreaker.textContent = d.breakerBtn;
  }

  btnSpeed.textContent = `${snap.speed}x`;
  btnSpeed.classList.toggle('active', snap.speed > 1);
  btnPause.textContent = snap.paused ? '▶' : '⏸';
  btnPause.classList.toggle('active', snap.paused);

  // Incoming Wave Threat Preview Bar (visible between waves)
  const preview = snap.nextWavePreview;
  const previewSig = preview ? `${currentLang}:${preview.wave}` : 'none';
  if (previewSig !== lastPreviewSignature) {
    lastPreviewSignature = previewSig;
    if (!preview) {
      wavePreviewBar.classList.add('hidden');
    } else {
      wavePreviewBar.classList.remove('hidden');
      const threatChips = preview.threats
        .map((th) => {
          const hex = `#${TRAFFIC_CONFIGS[th.type].color.toString(16).padStart(6, '0')}`;
          return `<span class="preview-chip" style="--chip-color:${hex}"><span class="preview-dot"></span>${d.traffic[th.type].name} ×${th.count}</span>`;
        })
        .join('');
      const recNames = preview.recommendedTowers.map((tw) => d.towers[tw].name).join(' + ');
      wavePreviewBar.innerHTML = `
        <span class="preview-label">${d.nextWaveLabel} W${preview.wave}:</span>
        ${threatChips}
        <span class="preview-divider">|</span>
        <span class="preview-rec">🎯 ${d.recommendedLabel}: ${recNames}</span>
      `;
    }
  }

  // Boss Bar with live 3-Phase Shield Counter
  if (snap.activeBoss) {
    bossBarWrap.classList.remove('hidden');
    bossNameEl.textContent = currentLang === 'zh' ? snap.activeBoss.nameZh : snap.activeBoss.nameEn;
    bossPhasePill.textContent = `🛡 ${d.bossPhases[snap.activeBoss.bossPhase]}`;
    const pct = Math.max(0, Math.round((snap.activeBoss.hp / snap.activeBoss.maxHp) * 100));
    bossHpText.textContent = `${snap.activeBoss.hp} / ${snap.activeBoss.maxHp} (${pct}%)`;
    bossFill.style.width = `${pct}%`;
  } else {
    bossBarWrap.classList.add('hidden');
  }

  // Update affordability styles on deck & upgrade button
  const cards = towerDeck.querySelectorAll<HTMLButtonElement>('.tower-card');
  cards.forEach((card) => {
    const tType = card.dataset.tower as TowerType;
    const cost = TOWER_CONFIGS[tType].cost;
    card.classList.toggle('cant-afford', snap.budget < cost);
    card.classList.toggle('selected', game.getBuildMode() === tType);
  });

  if (latestSelected) {
    btnUpgrade.disabled = latestSelected.upgradeCost === null || snap.budget < latestSelected.upgradeCost;
  }

  const synSig = SYNERGY_ORDER.map((id) => snap.activeSynergies[id]).join(',');
  if (hintsOpen && synSig !== lastSynergySignature) {
    lastSynergySignature = synSig;
    renderHintsDrawer();
  }
}

function renderHintsDrawer(): void {
  const d = dict();
  const counts = latestTelemetry?.activeSynergies;

  counterRulesListEl.innerHTML = '';
  for (const r of d.counterRules) {
    const row = document.createElement('div');
    row.className = 'counter-rule-row';
    row.style.setProperty('--rule-color', r.color);
    row.innerHTML = `<strong>${r.threat}:</strong>${r.rule}`;
    counterRulesListEl.appendChild(row);
  }

  synergyListEl.innerHTML = '';
  for (const synId of SYNERGY_ORDER) {
    const def = SYNERGY_CONFIGS[synId];
    const copy = d.synergies[synId];
    const activeLinks = counts ? counts[synId] : 0;
    const isActive = activeLinks > 0;

    const row = document.createElement('div');
    row.className = `synergy-row ${isActive ? 'active' : ''}`;
    row.style.setProperty('--syn-color', def.colorHex);
    row.innerHTML = `
      <div class="synergy-row-top">
        <div>
          <span class="synergy-name">${copy.name}</span>
          <span class="synergy-recipe"> · ${copy.recipe}</span>
        </div>
        <span class="synergy-status">${isActive ? `${d.activeBadge} ×${activeLinks}` : d.inactiveBadge}</span>
      </div>
      <div class="synergy-effect">${copy.effect}</div>
    `;
    synergyListEl.appendChild(row);
  }

  const activeBp = game.getHighlightedBlueprint();
  blueprintListEl.innerHTML = '';
  for (const bp of BLUEPRINTS) {
    const copy = d.blueprints[bp.id];
    const isHighlighted = activeBp === bp.id;
    const card = document.createElement('div');
    card.className = `blueprint-card ${isHighlighted ? 'highlighted' : ''}`;

    const slotHtml = bp.slots
      .map((s) => {
        const cfg = TOWER_CONFIGS[s.tower];
        return `<span class="slot-chip" style="--slot-color:${cfg.accentHex}">${d.towers[s.tower].name} (${s.x},${s.z})</span>`;
      })
      .join('');

    card.innerHTML = `
      <div class="blueprint-top">
        <span class="blueprint-name">${copy.name}</span>
        <span class="blueprint-stage">${copy.stage}</span>
      </div>
      <div class="blueprint-desc">${copy.desc}</div>
      <div class="blueprint-slots">${slotHtml}</div>
      <button class="blueprint-btn">${isHighlighted ? d.hideOnMap : d.showOnMap}</button>
    `;

    card.querySelector('.blueprint-btn')!.addEventListener('click', () => {
      const next = isHighlighted ? null : bp.id;
      game.setHighlightedBlueprint(next);
      renderHintsDrawer();
      if (next) {
        hintsOpen = false;
        hintsDrawer.classList.add('hidden');
        btnHints.classList.remove('active');
      }
    });

    blueprintListEl.appendChild(card);
  }
}

function renderTowerDeck(): void {
  const d = dict();
  const activeBuild = game.getBuildMode();
  const budget = latestTelemetry?.budget ?? 320;

  towerDeck.innerHTML = '';
  for (const tType of TOWER_ORDER) {
    const cfg = TOWER_CONFIGS[tType];
    const copy = d.towers[tType];
    const btn = document.createElement('button');
    btn.className = 'tower-card';
    btn.dataset.tower = tType;
    btn.style.setProperty('--accent', cfg.accentHex);
    if (activeBuild === tType) btn.classList.add('selected');
    if (budget < cfg.cost) btn.classList.add('cant-afford');
    btn.title = copy.shortDesc;

    btn.innerHTML = `
      <div class="tower-card-top">
        <span class="tower-swatch"><span class="tower-dot"></span>[${cfg.shortcut}]</span>
        <span class="tower-cost">$${cfg.cost}</span>
      </div>
      <div class="tower-name">${copy.name}</div>
      <div class="tower-counter">${copy.counterTag}</div>
    `;

    btn.addEventListener('click', () => {
      const next = game.getBuildMode() === tType ? null : tType;
      game.setBuildMode(next);
      renderTowerDeck();
    });

    towerDeck.appendChild(btn);
  }
}

function renderInspector(info: SelectedTowerInfo | null): void {
  if (!info) {
    inspectorPanel.classList.add('hidden');
    return;
  }
  const d = dict();
  const copy = d.towers[info.type];
  const cfg = TOWER_CONFIGS[info.type];

  inspectorPanel.classList.remove('hidden');
  inspName.textContent = copy.name;
  inspTier.textContent = `Lv.${info.level} / ${info.maxLevel} · ${copy.role}`;
  inspTier.style.color = cfg.accentHex;
  inspDesc.textContent = copy.shortDesc;

  // Render active synergies on this tower
  inspSynergies.innerHTML = '';
  if (info.synergies.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'syn-empty';
    empty.textContent = d.noSynergyYet;
    inspSynergies.appendChild(empty);
  } else {
    for (const synId of info.synergies) {
      const chip = document.createElement('span');
      chip.className = 'syn-chip';
      chip.style.setProperty('--syn-color', SYNERGY_CONFIGS[synId].colorHex);
      chip.textContent = `⚡ ${d.synergies[synId].name}`;
      chip.title = d.synergies[synId].effect;
      inspSynergies.appendChild(chip);
    }
  }

  // Render targeting strategy selector pills
  inspStrategyPills.innerHTML = '';
  for (const strat of STRATEGY_ORDER) {
    const pill = document.createElement('button');
    pill.className = `strategy-pill ${info.strategy === strat ? 'active' : ''}`;
    pill.textContent = d.strategies[strat];
    pill.addEventListener('click', () => {
      game.setSelectedTowerStrategy(strat);
    });
    inspStrategyPills.appendChild(pill);
  }

  const dmgDiff = info.effectiveDamage - info.baseDamage;
  inspDmg.innerHTML = dmgDiff > 0 ? `${info.effectiveDamage}<span class="stat-boost">+${dmgDiff}</span>` : `${info.effectiveDamage}`;

  const rangeDiff = Number((info.effectiveRange - info.baseRange).toFixed(1));
  inspRange.innerHTML = rangeDiff > 0 ? `${info.effectiveRange.toFixed(1)}m<span class="stat-boost">+${rangeDiff}</span>` : `${info.effectiveRange.toFixed(1)}m`;

  const rateDiff = Number((info.effectiveFireRate - info.baseFireRate).toFixed(1));
  inspRate.innerHTML = rateDiff > 0 ? `${info.effectiveFireRate.toFixed(1)}/s<span class="stat-boost">+${rateDiff}</span>` : `${info.effectiveFireRate.toFixed(1)}/s`;

  inspKills.textContent = `${info.kills}`;

  const upgradeLabel = btnUpgrade.querySelector('span[data-i18n="upgrade"]')!;
  if (info.upgradeCost === null) {
    upgradeLabel.textContent = d.maxLevel;
    inspUpgradeCost.textContent = 'MAX';
    btnUpgrade.disabled = true;
  } else {
    upgradeLabel.textContent = d.upgrade;
    inspUpgradeCost.textContent = `$${info.upgradeCost}`;
    btnUpgrade.disabled = (latestTelemetry?.budget ?? 0) < info.upgradeCost;
  }
  inspSellVal.textContent = `+$${info.sellValue}`;
}

function renderModal(phase: GamePhase): void {
  const d = dict();
  if (phase === 'playing') {
    modalBackdrop.classList.add('hidden');
    return;
  }

  modalBackdrop.classList.remove('hidden');
  modalLegend.innerHTML = '';
  modalStats.innerHTML = '';

  if (phase === 'title') {
    modalEyebrow.textContent = 'THREE.JS · SYSTEM ARCHITECTURE 3D TOWER DEFENSE';
    modalTitle.textContent = d.titleHeadline;
    modalBody.textContent = d.titleBody;

    modalLegend.classList.remove('hidden');
    modalStats.classList.add('hidden');
    (['read', 'crawler', 'ddos', 'flash', 'slowsql', 'boss'] as TrafficType[]).forEach((tt) => {
      const hex = `#${TRAFFIC_CONFIGS[tt].color.toString(16).padStart(6, '0')}`;
      const pill = document.createElement('div');
      pill.className = 'legend-pill';
      pill.innerHTML = `
        <span class="legend-dot" style="background:${hex};box-shadow:0 0 8px ${hex}"></span>
        <div>
          <strong>${d.traffic[tt].name}</strong>
          <span class="legend-tag">${d.traffic[tt].tag}</span>
        </div>
      `;
      modalLegend.appendChild(pill);
    });

    btnModalPrimary.textContent = d.startBtn;
    btnModalSecondary.classList.add('hidden');
    btnModalPrimary.onclick = () => {
      game.startGame();
      renderTowerDeck();
    };
  } else if (phase === 'victory' || phase === 'gameover') {
    const isWin = phase === 'victory';
    modalEyebrow.textContent = isWin ? d.victoryEyebrow : d.gameoverEyebrow;
    modalTitle.textContent = isWin ? d.victoryTitle : d.gameoverTitle;
    modalBody.textContent = isWin ? d.victoryBody : d.gameoverBody;

    modalLegend.classList.add('hidden');
    modalStats.classList.remove('hidden');

    const snap = latestTelemetry;
    const items = [
      { label: d.statHandled, val: `${snap?.totalHandled ?? 0}` },
      { label: d.statWaves, val: `${snap?.wave ?? 0}` },
      { label: d.statSla, val: `${snap?.hp ?? 0}%` },
      { label: d.statCache, val: `${snap?.cacheHitRate ?? 0}%` },
    ];
    for (const item of items) {
      const box = document.createElement('div');
      box.className = 'modal-stat-box';
      box.innerHTML = `<span>${item.label}</span><strong>${item.val}</strong>`;
      modalStats.appendChild(box);
    }

    btnModalPrimary.textContent = d.restartBtn;
    btnModalPrimary.onclick = () => {
      game.restartGame();
      renderTowerDeck();
    };

    if (isWin) {
      btnModalSecondary.textContent = d.endlessBtn;
      btnModalSecondary.classList.remove('hidden');
      btnModalSecondary.onclick = () => {
        game.enterEndlessMode();
        renderTowerDeck();
      };
    } else {
      btnModalSecondary.classList.add('hidden');
    }
  }
}

function applyTranslations(): void {
  const d = dict();
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as keyof typeof d;
    const val = d[key];
    if (typeof val === 'string') {
      el.textContent = val;
    }
  });
  btnLang.textContent = currentLang === 'zh' ? 'EN' : '中文';
  renderTowerDeck();
  if (hintsOpen) renderHintsDrawer();
  if (latestTelemetry) renderTelemetry(latestTelemetry);
  if (latestSelected) renderInspector(latestSelected);
  if (latestTelemetry && latestTelemetry.phase !== 'playing') {
    renderModal(latestTelemetry.phase);
  }
}

async function fetchGithubStarCount(): Promise<void> {
  try {
    const res = await fetch('https://api.github.com/repos/liukun2634/scale-defense-3d', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { stargazers_count?: number };
    if (typeof data.stargazers_count === 'number') {
      githubStarCount.textContent = data.stargazers_count.toLocaleString();
    }
  } catch {
    // keep default star icon gracefully when offline/rate-limited
  }
}

function launchWaveWithAlert(): void {
  const waveCfg = game.startNextWave();
  if (!waveCfg) return;
  const d = dict();
  const title = currentLang === 'zh' ? waveCfg.nameZh : waveCfg.nameEn;
  const tip = currentLang === 'zh' ? waveCfg.tipZh : waveCfg.tipEn;
  const hasBoss = waveCfg.groups.some((g) => g.type === 'boss');
  showToast(hasBoss ? 'error' : 'wave', d.incidentWave(waveCfg.wave), title, tip, 6500);
}

// Button bindings
btnNextWave.addEventListener('click', launchWaveWithAlert);
btnBreaker.addEventListener('click', () => {
  game.triggerCircuitBreaker();
});
btnHints.addEventListener('click', () => {
  hintsOpen = !hintsOpen;
  hintsDrawer.classList.toggle('hidden', !hintsOpen);
  btnHints.classList.toggle('active', hintsOpen);
  if (hintsOpen) renderHintsDrawer();
});
btnCloseHints.addEventListener('click', () => {
  hintsOpen = false;
  hintsDrawer.classList.add('hidden');
  btnHints.classList.remove('active');
});
btnClearBlueprint.addEventListener('click', () => {
  game.setHighlightedBlueprint(null);
  renderHintsDrawer();
});
btnSpeed.addEventListener('click', () => {
  game.toggleSpeed();
});
btnPause.addEventListener('click', () => {
  game.togglePause();
});
btnCamera.addEventListener('click', () => {
  game.resetCamera();
});
btnBloom.addEventListener('click', () => {
  const on = game.toggleBloom();
  btnBloom.classList.toggle('active', on);
  btnBloom.style.opacity = on ? '1' : '0.5';
});
btnSound.addEventListener('click', () => {
  const on = game.toggleSound();
  btnSound.textContent = on ? '🔊' : '🔇';
});
btnLang.addEventListener('click', () => {
  currentLang = currentLang === 'zh' ? 'en' : 'zh';
  saveLangPreference(currentLang);
  applyTranslations();
});

btnUpgrade.addEventListener('click', () => {
  const res = game.upgradeSelectedTower();
  const d = dict();
  if (res.ok && res.type && res.level) {
    showToast('info', 'SCALE UP', d.towerUpgraded(d.towers[res.type].name, res.level), '', 2400);
  } else {
    showToast('error', 'BUDGET', d.notEnoughBudget, '', 2400);
  }
});

btnSell.addEventListener('click', () => {
  game.sellSelectedTower();
});

btnCloseInsp.addEventListener('click', () => {
  game.selectTower(null);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (latestTelemetry?.phase !== 'playing') return;

  if (e.key >= '1' && e.key <= '6') {
    const idx = Number(e.key) - 1;
    const tType = TOWER_ORDER[idx];
    if (tType) {
      game.setBuildMode(game.getBuildMode() === tType ? null : tType);
      renderTowerDeck();
    }
  } else if (e.key === 'Escape') {
    game.setBuildMode(null);
    game.selectTower(null);
    renderTowerDeck();
  } else if (e.code === 'Space') {
    e.preventDefault();
    launchWaveWithAlert();
  } else if (e.key.toLowerCase() === 'q') {
    game.triggerCircuitBreaker();
  } else if (e.key.toLowerCase() === 'r') {
    game.resetCamera();
  }
});

// Initial render (Bloom defaults off for smooth 60 FPS on integrated GPUs; click ✨ to toggle)
btnBloom.classList.remove('active');
btnBloom.style.opacity = '0.6';
applyTranslations();
renderModal('title');
void fetchGithubStarCount();
