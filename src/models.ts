import * as THREE from 'three';
import {
  GRID_COLS,
  GRID_ROWS,
  PATH_TILES,
  PATH_TILE_SET,
  TILE_SIZE,
  TOWER_CONFIGS,
  TRAFFIC_CONFIGS,
  gridKey,
  gridToWorld,
} from './config';
import type { TowerType, TrafficType } from './types';

export interface EnvironmentHandles {
  group: THREE.Group;
  buildableMeshes: THREE.Mesh[];
  ingressRings: THREE.Object3D[];
  dbRings: THREE.Object3D[];
  dbCoreMat: THREE.MeshStandardMaterial;
  dbLight: THREE.PointLight;
  flowDots: { mesh: THREE.Mesh; progress: number }[];
  ambientParticles: THREE.Points;
  rackLeds: THREE.MeshStandardMaterial[];
}

export interface TowerMeshHandles {
  root: THREE.Group;
  turret: THREE.Group;
  spinners: THREE.Object3D[];
  muzzleOffset: THREE.Vector3;
  tierRings: THREE.Mesh[];
}

export interface EnemyMeshHandles {
  root: THREE.Group;
  body: THREE.Object3D;
  hpBarGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  slowRing: THREE.Mesh;
}

export function buildDatacenterEnvironment(worldPathPoints: THREE.Vector3[]): EnvironmentHandles {
  const group = new THREE.Group();
  const buildableMeshes: THREE.Mesh[] = [];
  const rackLeds: THREE.MeshStandardMaterial[] = [];

  const boardW = GRID_COLS * TILE_SIZE;
  const boardH = GRID_ROWS * TILE_SIZE;

  // Deep reflective datacenter under-floor
  const underFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({
      color: 0x050914,
      roughness: 0.85,
      metalness: 0.25,
    }),
  );
  underFloor.rotation.x = -Math.PI / 2;
  underFloor.position.y = -0.55;
  underFloor.receiveShadow = true;
  group.add(underFloor);

  // Main chassis platform
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(boardW + 1.8, 0.52, boardH + 1.8),
    new THREE.MeshStandardMaterial({
      color: 0x0a1324,
      roughness: 0.6,
      metalness: 0.55,
    }),
  );
  chassis.position.y = -0.28;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Neon perimeter trim around platform
  const rimEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(boardW + 1.84, 0.54, boardH + 1.84));
  const rimLine = new THREE.LineSegments(
    rimEdges,
    new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 }),
  );
  rimLine.position.y = -0.28;
  group.add(rimLine);

  // Subtle circuit grid lines on the outer floor
  const outerGrid = new THREE.GridHelper(100, 50, 0x0c2747, 0x08172b);
  outerGrid.position.y = -0.53;
  group.add(outerGrid);

  // Build individual tiles (buildable server pads vs fiber-optic path)
  const padGeo = new THREE.BoxGeometry(TILE_SIZE - 0.16, 0.14, TILE_SIZE - 0.16);
  const pathTileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.08, TILE_SIZE - 0.04);

  const pathTileMat = new THREE.MeshStandardMaterial({
    color: 0x0c1e3a,
    emissive: 0x07264a,
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.6,
  });

  for (let gx = 0; gx < GRID_COLS; gx++) {
    for (let gz = 0; gz < GRID_ROWS; gz++) {
      const pos = gridToWorld(gx, gz);
      const isPath = PATH_TILE_SET.has(gridKey(gx, gz));

      if (isPath) {
        const tile = new THREE.Mesh(pathTileGeo, pathTileMat);
        tile.position.set(pos.x, 0.02, pos.z);
        tile.receiveShadow = true;
        group.add(tile);
      } else {
        const padMat = new THREE.MeshStandardMaterial({
          color: (gx + gz) % 2 === 0 ? 0x101c30 : 0x132238,
          roughness: 0.55,
          metalness: 0.45,
        });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(pos.x, 0.07, pos.z);
        pad.receiveShadow = true;
        pad.userData = { gridX: gx, gridZ: gz, buildable: true };
        group.add(pad);
        buildableMeshes.push(pad);
      }
    }
  }

  // Glowing center fiber-optic conduit along the path
  const fiberCurve = new THREE.CatmullRomCurve3(worldPathPoints, false, 'catmullrom', 0.05);
  const fiberTube = new THREE.Mesh(
    new THREE.TubeGeometry(fiberCurve, 120, 0.07, 6, false),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 }),
  );
  fiberTube.position.y = 0.09;
  group.add(fiberTube);

  // Animated data-flow pulses traveling along the fiber conduit
  const flowDots: { mesh: THREE.Mesh; progress: number }[] = [];
  const dotGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const totalDots = 22;
  for (let i = 0; i < totalDots; i++) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.y = 0.12;
    group.add(dot);
    flowDots.push({ mesh: dot, progress: i / totalDots });
  }

  // Ingress Gateway (Spawn Portal at PATH_TILES[0])
  const startCoord = PATH_TILES[0];
  const startWorld = gridToWorld(startCoord.x, startCoord.z);
  const ingressGroup = new THREE.Group();
  ingressGroup.position.set(startWorld.x - 0.55, 1.35, startWorld.z);

  const ingressRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.08, 12, 32),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  ingressRing1.rotation.y = Math.PI / 2;
  ingressGroup.add(ingressRing1);

  const ingressRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.05, 10, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xff2a5f,
      emissiveIntensity: 1.4,
    }),
  );
  ingressRing2.rotation.y = Math.PI / 2;
  ingressGroup.add(ingressRing2);

  const ingressCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7 }),
  );
  ingressGroup.add(ingressCore);
  group.add(ingressGroup);

  const ingressLight = new THREE.PointLight(0x00e5ff, 3.2, 9);
  ingressLight.position.set(startWorld.x, 1.8, startWorld.z);
  group.add(ingressLight);

  // Primary Database Core (Goal at PATH_TILES[last])
  const endCoord = PATH_TILES[PATH_TILES.length - 1];
  const endWorld = gridToWorld(endCoord.x, endCoord.z);
  const dbGroup = new THREE.Group();
  dbGroup.position.set(endWorld.x + 0.25, 0.1, endWorld.z);

  const dbCoreMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.65,
  });

  const dbShellMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.8,
  });

  // 3 stacked database cylinders
  for (let i = 0; i < 3; i++) {
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.42, 24), dbShellMat);
    platter.position.y = 0.3 + i * 0.64;
    platter.castShadow = true;
    dbGroup.add(platter);

    const glowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.2, 24), dbCoreMat);
    glowBand.position.y = 0.62 + i * 0.64;
    dbGroup.add(glowBand);
  }

  const dbRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.05, 10, 32),
    dbCoreMat,
  );
  dbRing1.rotation.x = Math.PI / 2;
  dbRing1.position.y = 1.25;
  dbGroup.add(dbRing1);

  const dbRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.04, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }),
  );
  dbRing2.position.y = 1.35;
  dbGroup.add(dbRing2);

  const dbBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), dbCoreMat);
  dbBeacon.position.y = 2.65;
  dbGroup.add(dbBeacon);
  group.add(dbGroup);

  const dbLight = new THREE.PointLight(0x10b981, 4.0, 12);
  dbLight.position.set(endWorld.x + 0.25, 2.4, endWorld.z);
  group.add(dbLight);

  // Decorative background server racks around the datacenter perimeter
  const rackGeo = new THREE.BoxGeometry(1.4, 4.2, 1.4);
  const rackMat = new THREE.MeshStandardMaterial({
    color: 0x0b1526,
    roughness: 0.55,
    metalness: 0.7,
  });
  const ledGeo = new THREE.BoxGeometry(0.95, 0.08, 0.06);

  const rackPositions: [number, number][] = [];
  for (let x = -15; x <= 15; x += 5) {
    rackPositions.push([x, -boardH / 2 - 4.2]);
    rackPositions.push([x, boardH / 2 + 4.2]);
  }
  for (let z = -8; z <= 8; z += 4) {
    rackPositions.push([-boardW / 2 - 4.2, z]);
    rackPositions.push([boardW / 2 + 4.2, z]);
  }

  rackPositions.forEach(([rx, rz], idx) => {
    const rack = new THREE.Mesh(rackGeo, rackMat);
    const heightScale = 0.75 + ((idx * 37) % 10) * 0.07;
    rack.scale.y = heightScale;
    rack.position.set(rx, (4.2 * heightScale) / 2 - 0.55, rz);
    group.add(rack);

    const ledColor = idx % 3 === 0 ? 0x00e5ff : idx % 3 === 1 ? 0x10b981 : 0x6366f1;
    const ledMat = new THREE.MeshStandardMaterial({
      color: ledColor,
      emissive: ledColor,
      emissiveIntensity: 1.3,
    });
    rackLeds.push(ledMat);

    for (let s = 0; s < 3; s++) {
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(rx, 0.5 + s * 0.85, rz + (rz < 0 ? 0.72 : -0.72));
      group.add(led);
    }
  });

  // Floating ambient data particles
  const particleCount = 240;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 58;
    positions[i * 3 + 1] = 0.8 + Math.random() * 14;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ambientParticles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.14,
      transparent: true,
      opacity: 0.48,
    }),
  );
  group.add(ambientParticles);

  return {
    group,
    buildableMeshes,
    ingressRings: [ingressRing1, ingressRing2],
    dbRings: [dbRing1, dbRing2, dbBeacon],
    dbCoreMat,
    dbLight,
    flowDots,
    ambientParticles,
    rackLeds,
  };
}

export function createTowerModel(type: TowerType, isGhost = false): TowerMeshHandles {
  const cfg = TOWER_CONFIGS[type];
  const root = new THREE.Group();
  const turret = new THREE.Group();
  const spinners: THREE.Object3D[] = [];
  const tierRings: THREE.Mesh[] = [];

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.75,
    transparent: isGhost,
    opacity: isGhost ? 0.5 : 1,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.color,
    emissiveIntensity: isGhost ? 0.8 : 1.5,
    roughness: 0.25,
    metalness: 0.4,
    transparent: isGhost,
    opacity: isGhost ? 0.65 : 1,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.26, 6), metalMat);
  base.position.y = 0.27;
  base.castShadow = !isGhost;
  base.receiveShadow = !isGhost;
  root.add(base);

  const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 8, 6), accentMat);
  baseTrim.rotation.x = Math.PI / 2;
  baseTrim.position.y = 0.4;
  root.add(baseTrim);

  let muzzleY = 1.45;

  if (type === 'cdn') {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 1.0, 8), metalMat);
    mast.position.y = 0.88;
    mast.castShadow = !isGhost;
    turret.add(mast);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.32, 6, 1, true), accentMat);
    dish.material = accentMat.clone();
    (dish.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    dish.rotation.x = Math.PI / 2 + 0.35;
    dish.position.set(0, 1.38, 0.14);
    turret.add(dish);

    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
    spire.position.set(0, 1.62, 0);
    turret.add(spire);
    spinners.push(spire);
    muzzleY = 1.62;
  } else if (type === 'waf') {
    const bunker = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.72, 8), metalMat);
    bunker.position.y = 0.76;
    bunker.castShadow = !isGhost;
    turret.add(bunker);

    const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 24), accentMat);
    shieldRing.rotation.x = Math.PI / 2;
    shieldRing.position.y = 1.05;
    turret.add(shieldRing);
    spinners.push(shieldRing);

    const barrelL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.68), accentMat);
    barrelL.position.set(-0.18, 1.24, 0.28);
    const barrelR = barrelL.clone();
    barrelR.position.x = 0.18;
    turret.add(barrelL, barrelR);
    muzzleY = 1.26;
  } else if (type === 'redis') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
    core.position.y = 1.18;
    turret.add(core);
    spinners.push(core);

    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 1.18;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), accentMat);
      cube.position.set(Math.cos(a) * 0.56, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.56);
      orbitGroup.add(cube);
    }
    turret.add(orbitGroup);
    spinners.push(orbitGroup);
    muzzleY = 1.3;
  } else if (type === 'limiter') {
    const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.58, 12), metalMat);
    lowerCone.position.y = 0.68;
    turret.add(lowerCone);

    const upperCone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.58, 12), metalMat);
    upperCone.rotation.x = Math.PI;
    upperCone.position.y = 1.28;
    turret.add(upperCone);

    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 10, 24), accentMat);
    pulseRing.rotation.x = Math.PI / 2;
    pulseRing.position.y = 0.98;
    turret.add(pulseRing);
    spinners.push(pulseRing);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), accentMat);
    orb.position.y = 1.68;
    turret.add(orb);
    muzzleY = 1.05;
  } else if (type === 'kafka') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.68), metalMat);
    body.position.y = 0.72;
    body.castShadow = !isGhost;
    turret.add(body);

    const ringBuffer = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.075, 12, 28), accentMat);
    ringBuffer.position.y = 1.36;
    turret.add(ringBuffer);
    spinners.push(ringBuffer);

    const podGroup = new THREE.Group();
    podGroup.position.y = 1.36;
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), accentMat);
      pod.position.set(Math.cos(angle) * 0.52, Math.sin(angle) * 0.52, 0);
      podGroup.add(pod);
    }
    turret.add(podGroup);
    spinners.push(podGroup);
    muzzleY = 1.4;
  } else if (type === 'shard') {
    const monolithL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.45), metalMat);
    monolithL.position.set(-0.28, 1.05, 0);
    monolithL.castShadow = !isGhost;
    const monolithR = monolithL.clone();
    monolithR.position.x = 0.28;
    turret.add(monolithL, monolithR);

    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.48), accentMat);
    stripeL.position.set(-0.28, 1.05, 0);
    const stripeR = stripeL.clone();
    stripeR.position.x = 0.28;
    turret.add(stripeL, stripeR);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.95, 12), accentMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(0, 1.42, 0.36);
    turret.add(rail);
    muzzleY = 1.42;
  }

  root.add(turret);

  // Hidden tier upgrade halo rings (revealed at Lv.2 and Lv.3)
  if (!isGhost) {
    for (let t = 0; t < 2; t++) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.86 + t * 0.12, 0.032, 8, 24),
        new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.85 }),
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.52 + t * 1.35;
      halo.visible = false;
      root.add(halo);
      tierRings.push(halo);
    }
  }

  return {
    root,
    turret,
    spinners,
    muzzleOffset: new THREE.Vector3(0, muzzleY, 0),
    tierRings,
  };
}

export function createEnemyModel(type: TrafficType): EnemyMeshHandles {
  const cfg = TRAFFIC_CONFIGS[type];
  const root = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.color,
    emissiveIntensity: cfg.isBoss ? 1.55 : 1.15,
    roughness: 0.28,
    metalness: 0.45,
  });

  const body = new THREE.Group();
  const s = cfg.scale;

  if (type === 'read') {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), mat);
    body.add(mesh);
  } else if (type === 'crawler') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), mat);
    core.scale.set(1.2, 0.6, 1.2);
    body.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(s * 1.05, 0.05, 6, 12), mat);
    ring.rotation.x = Math.PI / 2;
    body.add(ring);
  } else if (type === 'ddos') {
    const spike = new THREE.Mesh(new THREE.TetrahedronGeometry(s * 1.15, 0), mat);
    body.add(spike);
  } else if (type === 'flash') {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(s * 1.25, s * 1.25, s * 1.25), mat);
    cube.rotation.set(0.4, 0.6, 0.2);
    body.add(cube);
  } else if (type === 'slowsql') {
    const armor = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), mat);
    body.add(armor);
    const lockRing = new THREE.Mesh(
      new THREE.TorusGeometry(s * 1.15, 0.08, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.0 }),
    );
    lockRing.rotation.x = Math.PI / 3;
    body.add(lockRing);
  } else {
    // BOSS: Midnight Peak Tsunami
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.78, 1), mat);
    body.add(core);
    const gyro1 = new THREE.Mesh(
      new THREE.TorusGeometry(s * 1.08, 0.09, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.5 }),
    );
    const gyro2 = new THREE.Mesh(
      new THREE.TorusGeometry(s * 1.28, 0.07, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xff2a5f, emissive: 0xff2a5f, emissiveIntensity: 1.6 }),
    );
    gyro2.rotation.x = Math.PI / 2;
    body.add(gyro1, gyro2);
  }

  body.position.y = cfg.isBoss ? 1.55 : 0.72;
  root.add(body);

  // Slow debuff indicator ring at ground level
  const slowRing = new THREE.Mesh(
    new THREE.RingGeometry(s * 0.9, s * 1.25, 18),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  slowRing.rotation.x = -Math.PI / 2;
  slowRing.position.y = 0.14;
  slowRing.visible = false;
  root.add(slowRing);

  // 3D Health Bar above enemy
  const hpBarGroup = new THREE.Group();
  const barW = cfg.isBoss ? 2.2 : 1.05;
  const barH = cfg.isBoss ? 0.16 : 0.11;
  hpBarGroup.position.y = cfg.isBoss ? 3.05 : 1.52;

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, barH),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  const hpFillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(barW - 0.04, barH - 0.03), hpFillMat);
  hpFill.position.z = 0.01;
  hpBarGroup.add(hpBg, hpFill);
  hpBarGroup.visible = Boolean(cfg.isBoss);
  root.add(hpBarGroup);

  return { root, body, hpBarGroup, hpFill, hpFillMat, slowRing };
}
