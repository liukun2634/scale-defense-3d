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
  ingressRings: THREE.Object3D[];
  dbRings: THREE.Object3D[];
  dbCoreMat: THREE.MeshStandardMaterial;
  dbLight: THREE.PointLight;
  flowDotsMesh: THREE.InstancedMesh;
  flowDotProgress: number[];
  ambientParticles: THREE.Points;
  rackLeds: THREE.MeshStandardMaterial[];
}

export interface TowerMeshHandles {
  root: THREE.Group;
  turret: THREE.Group;
  spinners: THREE.Object3D[];
  bobbers: { obj: THREE.Object3D; baseY: number; phase: number; amp: number }[];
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
  shieldMesh: THREE.Mesh | null;
}

export function buildDatacenterEnvironment(worldPathPoints: THREE.Vector3[]): EnvironmentHandles {
  const group = new THREE.Group();
  const rackLeds: THREE.MeshStandardMaterial[] = [];

  const boardW = GRID_COLS * TILE_SIZE;
  const boardH = GRID_ROWS * TILE_SIZE;
  const dummy = new THREE.Object3D();

  // Deep datacenter under-floor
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
  const outerGrid = new THREE.GridHelper(100, 40, 0x0c2747, 0x08172b);
  outerGrid.position.y = -0.53;
  group.add(outerGrid);

  // Batch all 192 tiles into just 2 InstancedMeshes (1 draw call for pads + 1 for path)
  const padCoords: { x: number; z: number; checker: boolean }[] = [];
  const pathCoords: { x: number; z: number }[] = [];

  for (let gx = 0; gx < GRID_COLS; gx++) {
    for (let gz = 0; gz < GRID_ROWS; gz++) {
      const pos = gridToWorld(gx, gz);
      if (PATH_TILE_SET.has(gridKey(gx, gz))) {
        pathCoords.push(pos);
      } else {
        padCoords.push({ x: pos.x, z: pos.z, checker: (gx + gz) % 2 === 0 });
      }
    }
  }

  const pathInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.08, TILE_SIZE - 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x0c1e3a,
      emissive: 0x07264a,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.6,
    }),
    pathCoords.length,
  );
  pathCoords.forEach((pos, idx) => {
    dummy.position.set(pos.x, 0.02, pos.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pathInstanced.setMatrixAt(idx, dummy.matrix);
  });
  pathInstanced.instanceMatrix.needsUpdate = true;
  group.add(pathInstanced);

  const padInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(TILE_SIZE - 0.16, 0.14, TILE_SIZE - 0.16),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.42,
    }),
    padCoords.length,
  );
  const padColorA = new THREE.Color(0x162540);
  const padColorB = new THREE.Color(0x1c3052);
  padCoords.forEach((pos, idx) => {
    dummy.position.set(pos.x, 0.07, pos.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    padInstanced.setMatrixAt(idx, dummy.matrix);
    padInstanced.setColorAt(idx, pos.checker ? padColorA : padColorB);
  });
  padInstanced.instanceMatrix.needsUpdate = true;
  if (padInstanced.instanceColor) padInstanced.instanceColor.needsUpdate = true;
  group.add(padInstanced);

  // Glowing center fiber-optic conduit along the path
  const fiberCurve = new THREE.CatmullRomCurve3(worldPathPoints, false, 'catmullrom', 0.05);
  const fiberTube = new THREE.Mesh(
    new THREE.TubeGeometry(fiberCurve, 72, 0.075, 5, false),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.72 }),
  );
  fiberTube.position.y = 0.09;
  group.add(fiberTube);

  // Animated data-flow pulses batched into 1 InstancedMesh
  const totalDots = 18;
  const flowDotsMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.11, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
    totalDots,
  );
  const flowDotProgress: number[] = [];
  for (let i = 0; i < totalDots; i++) {
    flowDotProgress.push(i / totalDots);
  }
  group.add(flowDotsMesh);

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

  // Decorative background server racks batched into InstancedMeshes (1 rack draw call + 3 LED draw calls)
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

  const rackInstanced = new THREE.InstancedMesh(rackGeo, rackMat, rackPositions.length);
  const ledColors = [0x00e5ff, 0x10b981, 0x6366f1];
  const ledBuckets: THREE.Vector3[][] = [[], [], []];

  rackPositions.forEach(([rx, rz], idx) => {
    const heightScale = 0.75 + ((idx * 37) % 10) * 0.07;
    dummy.position.set(rx, (4.2 * heightScale) / 2 - 0.55, rz);
    dummy.scale.set(1, heightScale, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rackInstanced.setMatrixAt(idx, dummy.matrix);

    const bucket = idx % 3;
    for (let s = 0; s < 3; s++) {
      ledBuckets[bucket].push(new THREE.Vector3(rx, 0.5 + s * 0.85, rz + (rz < 0 ? 0.72 : -0.72)));
    }
  });
  rackInstanced.instanceMatrix.needsUpdate = true;
  group.add(rackInstanced);

  ledColors.forEach((ledColor, bIdx) => {
    const pts = ledBuckets[bIdx];
    const ledMat = new THREE.MeshStandardMaterial({
      color: ledColor,
      emissive: ledColor,
      emissiveIntensity: 1.3,
    });
    rackLeds.push(ledMat);
    const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, pts.length);
    pts.forEach((pt, idx) => {
      dummy.position.copy(pt);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ledInst.setMatrixAt(idx, dummy.matrix);
    });
    ledInst.instanceMatrix.needsUpdate = true;
    group.add(ledInst);
  });

  // Floating ambient data particles (lightweight count)
  const particleCount = 120;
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
    ingressRings: [ingressRing1, ingressRing2],
    dbRings: [dbRing1, dbRing2, dbBeacon],
    dbCoreMat,
    dbLight,
    flowDotsMesh,
    flowDotProgress,
    ambientParticles,
    rackLeds,
  };
}

export function createTowerModel(type: TowerType, isGhost = false): TowerMeshHandles {
  const cfg = TOWER_CONFIGS[type];
  const root = new THREE.Group();
  const turret = new THREE.Group();
  const spinners: THREE.Object3D[] = [];
  const bobbers: { obj: THREE.Object3D; baseY: number; phase: number; amp: number }[] = [];
  const tierRings: THREE.Mesh[] = [];

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.78,
    transparent: isGhost,
    opacity: isGhost ? 0.5 : 1,
  });

  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.7,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.color,
    emissiveIntensity: isGhost ? 0.8 : 1.55,
    roughness: 0.22,
    metalness: 0.38,
    transparent: isGhost,
    opacity: isGhost ? 0.68 : 1,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.24, 8), darkChassisMat);
  base.position.y = 0.26;
  base.castShadow = !isGhost;
  base.receiveShadow = !isGhost;
  root.add(base);

  const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.032, 8, 8), accentMat);
  baseTrim.rotation.x = Math.PI / 2;
  baseTrim.position.y = 0.38;
  root.add(baseTrim);

  let muzzleY = 1.45;

  if (type === 'cdn') {
    // CDN Edge: Global Wireframe Hologram Globe + Satellite Relay Dish Array
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.78, 8), metalMat);
    mast.position.y = 0.76;
    mast.castShadow = !isGhost;
    turret.add(mast);

    // Wireframe edge globe
    const globe = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.38, 1),
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        wireframe: true,
        transparent: true,
        opacity: isGhost ? 0.5 : 0.9,
      }),
    );
    globe.position.y = 1.48;
    turret.add(globe);
    spinners.push(globe);

    const globeCore = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), accentMat);
    globeCore.position.y = 1.48;
    turret.add(globeCore);

    // Directional edge dish
    const dishMat = accentMat.clone();
    dishMat.side = THREE.DoubleSide;
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.22, 8, 1, true), dishMat);
    dish.rotation.x = Math.PI / 2 + 0.3;
    dish.position.set(0, 1.15, 0.38);
    turret.add(dish);

    // Orbiting PoP edge satellites
    const orbit = new THREE.Group();
    orbit.position.y = 1.48;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), accentMat);
      sat.position.set(Math.cos(a) * 0.62, Math.sin(a * 2) * 0.14, Math.sin(a) * 0.62);
      orbit.add(sat);
    }
    turret.add(orbit);
    spinners.push(orbit);
    muzzleY = 1.55;
  } else if (type === 'waf') {
    // WAF Firewall: Armored Brick Energy Wall + Shield Emblem + Sweeping Laser Scanner
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 0.34), metalMat);
    pillarL.position.set(-0.56, 0.96, 0.06);
    pillarL.castShadow = !isGhost;
    const pillarR = pillarL.clone();
    pillarR.position.x = 0.56;
    turret.add(pillarL, pillarR);

    // Glowing firewall brick matrix (3 rows of staggered bricks)
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xff4d4f,
      emissive: 0xff3b30,
      emissiveIntensity: isGhost ? 0.7 : 1.35,
      roughness: 0.3,
      transparent: isGhost,
      opacity: isGhost ? 0.6 : 1,
    });
    for (let row = 0; row < 3; row++) {
      const cols = row % 2 === 0 ? 3 : 2;
      const brickW = row % 2 === 0 ? 0.3 : 0.44;
      for (let col = 0; col < cols; col++) {
        const brick = new THREE.Mesh(new THREE.BoxGeometry(brickW, 0.22, 0.14), brickMat);
        const xOff = (col - (cols - 1) / 2) * (brickW + 0.05);
        brick.position.set(xOff, 0.6 + row * 0.29, 0.08);
        turret.add(brick);
      }
    }

    // Armored front security shield emblem
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.1, 6), metalMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, 0.92, 0.22);
    turret.add(shield);

    const shieldCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), accentMat);
    shieldCore.position.set(0, 0.92, 0.29);
    turret.add(shieldCore);

    // Vertically sweeping firewall laser scanner bar
    const scanBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.05, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    scanBar.position.set(0, 0.92, 0.22);
    turret.add(scanBar);
    bobbers.push({ obj: scanBar, baseY: 0.94, phase: 0, amp: 0.36 });

    // Top twin defense emitters
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.32), metalMat);
    cap.position.set(0, 1.54, 0.06);
    turret.add(cap);
    muzzleY = 1.38;
  } else if (type === 'redis') {
    // Redis Cluster: 3-Node Master + 2 Replicas Triangle with Glowing Replication Links & Memory Platters
    const nodeCoords: [number, number, number][] = [
      [0, -0.36, 0.95], // Master (taller)
      [-0.42, 0.32, 0.68], // Replica A
      [0.42, 0.32, 0.68], // Replica B
    ];

    const linkMat = new THREE.MeshBasicMaterial({
      color: 0xff6b81,
      transparent: true,
      opacity: isGhost ? 0.5 : 0.9,
    });

    // Cluster nodes (rack + stacked Redis memory slabs)
    nodeCoords.forEach(([nx, nz, nh], idx) => {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.34, nh, 0.34), metalMat);
      rack.position.set(nx, 0.38 + nh / 2, nz);
      rack.castShadow = !isGhost;
      turret.add(rack);

      // Stacked iconic crimson Redis memory discs on each node
      const layers = idx === 0 ? 3 : 2;
      for (let l = 0; l < layers; l++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), accentMat);
        slab.position.set(nx, 0.52 + l * 0.24, nz);
        turret.add(slab);
      }

      // Floating memory crystal over each cluster node
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(idx === 0 ? 0.16 : 0.11, 0), accentMat);
      const cy = 0.56 + nh;
      crystal.position.set(nx, cy, nz);
      turret.add(crystal);
      bobbers.push({ obj: crystal, baseY: cy, phase: idx * 2.1, amp: 0.08 });
    });

    // 3 glowing triangle replication links connecting Master <-> Replicas
    const pairs: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 0],
    ];
    for (const [aIdx, bIdx] of pairs) {
      const a = new THREE.Vector3(nodeCoords[aIdx][0], 0.85, nodeCoords[aIdx][1]);
      const b = new THREE.Vector3(nodeCoords[bIdx][0], 0.85, nodeCoords[bIdx][1]);
      const len = a.distanceTo(b);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), linkMat);
      tube.position.copy(a).lerp(b, 0.5);
      tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      turret.add(tube);
    }

    // Center cluster sync halo
    const syncRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 20), accentMat);
    syncRing.rotation.x = Math.PI / 2;
    syncRing.position.set(0, 1.48, 0);
    turret.add(syncRing);
    spinners.push(syncRing);
    muzzleY = 1.48;
  } else if (type === 'limiter') {
    // Rate Limiter: Transparent Token Bucket + Floating Golden Token Discs + Dual Traffic Pylons
    const pylonL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), metalMat);
    pylonL.position.set(-0.52, 0.94, 0);
    const pylonR = pylonL.clone();
    pylonR.position.x = 0.52;
    turret.add(pylonL, pylonR);

    // Translucent glass token bucket cylinder
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: isGhost ? 0.25 : 0.34,
    });
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.92, 18), glassMat);
    bucket.position.y = 0.92;
    turret.add(bucket);

    // Top & bottom golden bucket rims
    const rimBottom = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 24), accentMat);
    rimBottom.rotation.x = Math.PI / 2;
    rimBottom.position.y = 0.48;
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 24), accentMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = 1.38;
    turret.add(rimBottom, rimTop);
    spinners.push(rimTop);

    // 4 animated golden token coins floating inside the bucket
    const tokenGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16);
    for (let i = 0; i < 4; i++) {
      const token = new THREE.Mesh(tokenGeo, accentMat);
      const baseY = 0.64 + i * 0.19;
      token.position.y = baseY;
      turret.add(token);
      bobbers.push({ obj: token, baseY, phase: i * 1.1, amp: 0.05 });
    }

    muzzleY = 1.1;
  } else if (type === 'kafka') {
    // Kafka Queue: 3-Partition Horizontal Broker Channels with Streaming Message Packets + Hub Ring
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.92), metalMat);
    chassis.position.y = 0.56;
    chassis.castShadow = !isGhost;
    turret.add(chassis);

    // 3 parallel partition tubes (Partition 0, 1, 2)
    for (let p = -1; p <= 1; p++) {
      const pipe = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 1.08),
        new THREE.MeshStandardMaterial({
          color: 0x3b0764,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.75,
          transparent: isGhost,
          opacity: isGhost ? 0.5 : 0.95,
        }),
      );
      pipe.position.set(p * 0.29, 0.88, 0);
      turret.add(pipe);

      // Glowing message packet node riding each partition
      const msg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.22), accentMat);
      msg.position.set(p * 0.29, 1.05, p * 0.16);
      turret.add(msg);
      bobbers.push({ obj: msg, baseY: 1.06, phase: (p + 1) * 1.8, amp: 0.07 });
    }

    // Iconic Kafka broker ring & orbiting message pods
    const brokerRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 10, 28), accentMat);
    brokerRing.position.y = 1.54;
    turret.add(brokerRing);
    spinners.push(brokerRing);

    const podHub = new THREE.Group();
    podHub.position.y = 1.54;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), accentMat);
      pod.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0);
      podHub.add(pod);
    }
    turret.add(podHub);
    spinners.push(podHub);
    muzzleY = 1.55;
  } else if (type === 'shard') {
    // DB Read Shard: Primary + 2 Read Replica Stacked Database Cylinders + Shard Router Bridge + Railgun
    const replicaMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: isGhost ? 0.6 : 1.1,
      roughness: 0.28,
      metalness: 0.5,
      transparent: isGhost,
      opacity: isGhost ? 0.6 : 1,
    });

    const shardDefs: [number, number, number, number][] = [
      [0, -0.22, 0.3, 3], // Primary Master Shard (back center)
      [-0.4, 0.28, 0.23, 2], // Read Replica 1
      [0.4, 0.28, 0.23, 2], // Read Replica 2
    ];

    for (const [sx, sz, radius, platters] of shardDefs) {
      for (let i = 0; i < platters; i++) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.2, 16), metalMat);
        cyl.position.set(sx, 0.5 + i * 0.28, sz);
        cyl.castShadow = !isGhost;
        turret.add(cyl);

        const glow = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.08, 16),
          platters === 3 ? accentMat : replicaMat,
        );
        glow.position.set(sx, 0.64 + i * 0.28, sz);
        turret.add(glow);
      }
    }

    // Horizontal shard router bridge + heavy railgun barrel
    const router = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.22), metalMat);
    router.position.set(0, 1.38, 0.05);
    turret.add(router);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.13, 0.96, 12), accentMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(0, 1.52, 0.38);
    turret.add(rail);

    const railRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 18), accentMat);
    railRing.position.set(0, 1.52, 0.62);
    turret.add(railRing);
    spinners.push(railRing);
    muzzleY = 1.52;
  }

  root.add(turret);

  // Hidden tier upgrade halo rings (revealed at Lv.2 and Lv.3)
  if (!isGhost) {
    for (let t = 0; t < 2; t++) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.88 + t * 0.12, 0.034, 8, 24),
        new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.85 }),
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.5 + t * 1.42;
      halo.visible = false;
      root.add(halo);
      tierRings.push(halo);
    }
  }

  return {
    root,
    turret,
    spinners,
    bobbers,
    muzzleOffset: new THREE.Vector3(0, muzzleY, 0),
    tierRings,
  };
}

/**
 * Creates a pulsing holographic 3D blueprint marker on a recommended tile.
 */
export function createBlueprintMarker(towerType: TowerType): THREE.Group {
  const cfg = TOWER_CONFIGS[towerType];
  const group = new THREE.Group();

  // Glowing frame pad
  const frame = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 4),
    new THREE.MeshBasicMaterial({
      color: cfg.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    }),
  );
  frame.rotation.x = -Math.PI / 2;
  frame.rotation.z = Math.PI / 4;
  frame.position.y = 0.19;
  group.add(frame);

  // Subtle vertical holographic beacon beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.58, 1.35, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: cfg.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.24,
    }),
  );
  beam.position.y = 0.86;
  group.add(beam);

  // Floating mini ghost silhouette of the recommended tower
  const mini = createTowerModel(towerType, true);
  mini.root.scale.setScalar(0.65);
  mini.root.position.y = 0.18;
  group.add(mini.root);

  return group;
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

  // Translucent 3D Architectural Shield Shell (shatters when countered by WAF / Limiter / Shard!)
  let shieldMesh: THREE.Mesh | null = null;
  if (type === 'ddos' || type === 'crawler' || type === 'flash' || type === 'slowsql' || type === 'boss') {
    const shieldColor =
      type === 'ddos' || type === 'crawler'
        ? 0xff5252
        : type === 'flash'
          ? 0xfacc15
          : type === 'slowsql'
            ? 0xa855f7
            : 0xff3b5c;
    shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(s * (cfg.isBoss ? 1.48 : 1.38), 1),
      new THREE.MeshBasicMaterial({
        color: shieldColor,
        wireframe: true,
        transparent: true,
        opacity: cfg.isBoss ? 0.48 : 0.42,
      }),
    );
    shieldMesh.position.y = body.position.y;
    root.add(shieldMesh);
  }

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

  return { root, body, hpBarGroup, hpFill, hpFillMat, slowRing, shieldMesh };
}
