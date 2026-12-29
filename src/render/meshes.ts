import * as THREE from "three";
import { CONFIG } from "../config";
import type { StagePlacement, TrackRenderData, TrackSample } from "../types";
import { createMatatuMesh } from "./nganyaMesh";

export { createMatatuMesh };

const dummy = new THREE.Object3D();

export function createWorld(track: TrackRenderData): THREE.Group {
  const world = new THREE.Group();
  world.add(createGround(track));
  world.add(createRibbon(track.samples, track.roadWidth * 0.5 + track.shoulderWidth + 1.4, 0.015, track.shoulderColor));
  world.add(createRibbon(track.samples, track.roadWidth * 0.5 + 1.15, 0.028, 0x8d8680));
  world.add(createRoad(track));
  world.add(createEdgeLines(track));
  world.add(createCenterDashes(track));
  world.add(createStartLine(track));
  world.add(createCurbs(track));
  world.add(createTrees(track));
  world.add(createBuildings(track));
  world.add(createBuildingRoofs(track));
  world.add(createBuildingWindows(track));
  world.add(createLights(track));
  world.add(createProps(track));
  world.add(createPotholes(track));
  world.add(createStages(track));
  return world;
}

export function setStageAvailable(world: THREE.Group, available: boolean[]): void {
  for (let i = 0; i < available.length; i += 1) {
    const stage = world.getObjectByName(`stage-${i}`);
    if (!stage) continue;
    stage.traverse((child) => {
      const mesh = child as THREE.Mesh;
      const material = mesh.material as THREE.MeshLambertMaterial | THREE.MeshBasicMaterial | undefined;
      if (!material || !("opacity" in material)) return;
      material.transparent = true;
      material.opacity = available[i] ? 1 : 0.28;
    });
  }
}

function createGround(track: TrackRenderData): THREE.Mesh {
  const center = trackCenter(track);
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(460, 28),
    new THREE.MeshLambertMaterial({ color: track.groundColor, map: groundTexture(track.theme) }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(center.x, 0, center.z);
  return mesh;
}

function createRoad(track: TrackRenderData): THREE.Mesh {
  const mesh = createRibbon(track.samples, track.roadWidth * 0.5, 0.04, 0xffffff, true);
  const material = mesh.material as THREE.MeshLambertMaterial;
  material.map = asphaltTexture();
  material.needsUpdate = true;
  return mesh;
}

function createRibbon(
  samples: TrackSample[],
  halfWidth: number,
  y: number,
  color: number,
  withUv = false,
): THREE.Mesh {
  const count = samples.length;
  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = withUv ? new Float32Array(count * 2 * 2) : null;
  const indices: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const sample = samples[i];
    if (!sample) continue;
    const lx = sample.x + sample.nx * halfWidth;
    const lz = sample.z + sample.nz * halfWidth;
    const rx = sample.x - sample.nx * halfWidth;
    const rz = sample.z - sample.nz * halfWidth;
    const li = i * 6;
    positions[li] = lx;
    positions[li + 1] = y;
    positions[li + 2] = lz;
    positions[li + 3] = rx;
    positions[li + 4] = y;
    positions[li + 5] = rz;
    normals[li] = 0;
    normals[li + 1] = 1;
    normals[li + 2] = 0;
    normals[li + 3] = 0;
    normals[li + 4] = 1;
    normals[li + 5] = 0;
    if (uvs) {
      const ui = i * 4;
      const v = sample.dist / 8;
      uvs[ui] = 0;
      uvs[ui + 1] = v;
      uvs[ui + 2] = 1;
      uvs[ui + 3] = v;
    }
  }

  for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count;
    const a = i * 2;
    const b = i * 2 + 1;
    const c = next * 2;
    const d = next * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  if (uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
}

function asphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create road texture");
  }
  ctx.fillStyle = "#2b2a28";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) {
    const shade = 32 + ((i * 17) % 34);
    ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 3})`;
    ctx.fillRect((i * 37) % 256, (i * 53) % 256, 2, 2);
  }
  ctx.strokeStyle = "rgb(18 16 14 / 0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.moveTo((i * 41) % 256, 0);
    ctx.bezierCurveTo(40 + i * 20, 80, 180 - i * 12, 160, (i * 67) % 256, 256);
    ctx.stroke();
  }
  ctx.fillStyle = "rgb(70 62 48 / 0.28)";
  ctx.fillRect(18, 40, 46, 18);
  ctx.fillRect(170, 190, 52, 22);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 1;
  texture.needsUpdate = true;
  return texture;
}

function groundTexture(theme: TrackRenderData["theme"]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create ground texture");
  }
  ctx.fillStyle = theme === "urban" ? "#4a463c" : theme === "highway" ? "#4d5a38" : "#3d4a32";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 220; i += 1) {
    const tone = theme === "urban" ? 70 + (i % 24) : 48 + (i % 30);
    ctx.fillStyle =
      theme === "urban"
        ? `rgb(${tone + 10}, ${tone + 6}, ${tone})`
        : `rgb(${tone - 8}, ${tone + 10}, ${tone - 12})`;
    ctx.fillRect((i * 19) % 128, (i * 29) % 128, 5, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(28, 28);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createEdgeLines(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const half = track.roadWidth * 0.5 - 0.18;
  group.add(createRibbon(offsetSamples(track.samples, half), 0.12, 0.055, CONFIG.render.lineColor));
  group.add(createRibbon(offsetSamples(track.samples, -half), 0.12, 0.055, CONFIG.render.lineColor));
  return group;
}

function createCurbs(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const half = track.roadWidth * 0.5 + 0.08;
  group.add(createRibbon(offsetSamples(track.samples, half), 0.1, 0.07, 0xcfc6b4));
  group.add(createRibbon(offsetSamples(track.samples, -half), 0.1, 0.07, 0xcfc6b4));
  return group;
}

function offsetSamples(samples: TrackSample[], offset: number): TrackSample[] {
  return samples.map((sample) => ({
    ...sample,
    x: sample.x + sample.nx * offset,
    z: sample.z + sample.nz * offset,
  }));
}

function createCenterDashes(track: TrackRenderData): THREE.InstancedMesh {
  const spacing = 8;
  const count = Math.max(1, Math.floor(track.length / spacing));
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.03, 2.4),
    new THREE.MeshLambertMaterial({ color: CONFIG.render.lineColor }),
    count,
  );
  for (let i = 0; i < count; i += 1) {
    const sample = sampleAt(track, i * spacing);
    dummy.position.set(sample.x, 0.06, sample.z);
    dummy.rotation.set(0, Math.atan2(sample.tx, sample.tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function createStartLine(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const start = track.samples[0];
  if (!start) return group;
  const squares = 8;
  const size = track.roadWidth / squares;
  const geo = new THREE.BoxGeometry(size * 0.96, 0.04, 1.1);
  const white = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const black = new THREE.MeshLambertMaterial({ color: 0x111827 });
  for (let i = 0; i < squares; i += 1) {
    const lateral = -track.roadWidth * 0.5 + size * (i + 0.5);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? white : black);
    mesh.position.set(start.x + start.nx * lateral, 0.07, start.z + start.nz * lateral);
    mesh.rotation.y = Math.atan2(start.tx, start.tz);
    group.add(mesh);
  }
  return group;
}

function createTrees(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const count = track.trees.length;
  if (count === 0) return group;

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.24, 2.1, 5),
    new THREE.MeshLambertMaterial({ color: 0x6b4a2b }),
    count,
  );
  const canopy = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.45, 6, 5),
    new THREE.MeshLambertMaterial({ color: track.theme === "urban" ? 0x3a6a34 : 0x2f6b32 }),
    count,
  );
  const crown = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.05, 6, 4),
    new THREE.MeshLambertMaterial({ color: 0x3f7d38 }),
    count,
  );

  for (let i = 0; i < count; i += 1) {
    const tree = track.trees[i];
    if (!tree) continue;
    dummy.position.set(tree.x, 1.05 * tree.scale, tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tree.x, 2.55 * tree.scale, tree.z);
    dummy.scale.set(tree.scale * 1.15, tree.scale * 0.72, tree.scale * 1.15);
    dummy.updateMatrix();
    canopy.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tree.x + 0.35 * tree.scale, 3.05 * tree.scale, tree.z - 0.2 * tree.scale);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    crown.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopy.instanceMatrix.needsUpdate = true;
  crown.instanceMatrix.needsUpdate = true;
  group.add(trunks, canopy, crown);
  return group;
}

function createBuildings(track: TrackRenderData): THREE.InstancedMesh {
  const count = Math.max(1, track.buildings.length);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count,
  );
  const color = new THREE.Color();
  for (let i = 0; i < track.buildings.length; i += 1) {
    const building = track.buildings[i];
    if (!building) continue;
    dummy.position.set(building.x, building.h * 0.5, building.z);
    dummy.rotation.set(0, building.rot, 0);
    dummy.scale.set(building.w, building.h, building.d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHex(building.color);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

function createBuildingRoofs(track: TrackRenderData): THREE.InstancedMesh {
  const count = Math.max(1, track.buildings.length);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count,
  );
  const color = new THREE.Color();
  for (let i = 0; i < track.buildings.length; i += 1) {
    const building = track.buildings[i];
    if (!building) continue;
    dummy.position.set(building.x, building.h + 0.18, building.z);
    dummy.rotation.set(0, building.rot, 0);
    dummy.scale.set(building.w * 1.08, 0.36, building.d * 1.08);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHex(building.roof);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

function createBuildingWindows(track: TrackRenderData): THREE.InstancedMesh {
  const rows = 2;
  const count = Math.max(1, track.buildings.length * rows);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0x1b2833 }),
    count,
  );
  let index = 0;
  for (const building of track.buildings) {
    for (let row = 0; row < rows; row += 1) {
      dummy.position.set(building.x, building.h * (0.38 + row * 0.28), building.z);
      dummy.rotation.set(0, building.rot, 0);
      dummy.scale.set(building.w * 0.74, Math.max(0.4, building.h * 0.12), building.d * 1.03);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      index += 1;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function createLights(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const count = Math.max(1, track.lights.length);
  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.09, 4.4, 5),
    new THREE.MeshLambertMaterial({ color: 0x3a342c }),
    count,
  );
  const arms = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.3, 0.08, 0.08),
    new THREE.MeshLambertMaterial({ color: 0x3a342c }),
    count,
  );
  const lamps = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.38, 0.12, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xffe6a8 }),
    count,
  );
  for (let i = 0; i < track.lights.length; i += 1) {
    const light = track.lights[i];
    if (!light) continue;
    dummy.rotation.set(0, light.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(light.x, 2.2, light.z);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(light.x, 4.3, light.z);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);
    dummy.position.set(light.x, 4.18, light.z);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  group.add(poles, arms, lamps);
  return group;
}

function createProps(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const kiosks = track.props.filter((prop) => prop.kind === "kiosk");
  const boards = track.props.filter((prop) => prop.kind === "billboard");
  const barriers = track.props.filter((prop) => prop.kind === "barrier");

  if (kiosks.length > 0) {
    const bodies = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.8, 1.7, 1.5),
      new THREE.MeshLambertMaterial({ color: 0xc45c26 }),
      kiosks.length,
    );
    const roofs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.1, 0.12, 1.8),
      new THREE.MeshLambertMaterial({ color: 0xf0c12c }),
      kiosks.length,
    );
    for (let i = 0; i < kiosks.length; i += 1) {
      const prop = kiosks[i];
      if (!prop) continue;
      dummy.rotation.set(0, prop.rot, 0);
      dummy.scale.setScalar(prop.scale);
      dummy.position.set(prop.x, 0.85 * prop.scale, prop.z);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      dummy.position.set(prop.x, 1.76 * prop.scale, prop.z);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    group.add(bodies, roofs);
  }

  if (boards.length > 0) {
    const posts = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 3.4, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x3a342c }),
      boards.length,
    );
    const faces = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.4, 1.8, 0.12),
      new THREE.MeshLambertMaterial({ color: 0xf0c12c }),
      boards.length,
    );
    for (let i = 0; i < boards.length; i += 1) {
      const prop = boards[i];
      if (!prop) continue;
      dummy.rotation.set(0, prop.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(prop.x, 1.7, prop.z);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
      dummy.position.set(prop.x, 3.3, prop.z);
      dummy.updateMatrix();
      faces.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    faces.instanceMatrix.needsUpdate = true;
    group.add(posts, faces);
  }

  if (barriers.length > 0) {
    const rails = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.55, 4.6),
      new THREE.MeshLambertMaterial({ color: 0xd9d3c5 }),
      barriers.length,
    );
    for (let i = 0; i < barriers.length; i += 1) {
      const prop = barriers[i];
      if (!prop) continue;
      dummy.rotation.set(0, prop.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(prop.x, 0.32, prop.z);
      dummy.updateMatrix();
      rails.setMatrixAt(i, dummy.matrix);
    }
    rails.instanceMatrix.needsUpdate = true;
    group.add(rails);
  }

  return group;
}

function createPotholes(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  const count = Math.max(1, track.potholes.length);
  const rim = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(CONFIG.pothole.radius * 1.18, CONFIG.pothole.radius * 1.18, 0.05, 8),
    new THREE.MeshLambertMaterial({ color: 0x8a6232 }),
    count,
  );
  const hole = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(CONFIG.pothole.radius * 0.82, CONFIG.pothole.radius * 0.7, 0.1, 8),
    new THREE.MeshLambertMaterial({ color: 0x120e0b }),
    count,
  );
  for (let i = 0; i < track.potholes.length; i += 1) {
    const pothole = track.potholes[i];
    if (!pothole) continue;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(pothole.x, 0.06, pothole.z);
    dummy.updateMatrix();
    rim.setMatrixAt(i, dummy.matrix);
    dummy.position.set(pothole.x, 0.09, pothole.z);
    dummy.updateMatrix();
    hole.setMatrixAt(i, dummy.matrix);
  }
  rim.instanceMatrix.needsUpdate = true;
  hole.instanceMatrix.needsUpdate = true;
  group.add(rim, hole);
  return group;
}

function createStages(track: TrackRenderData): THREE.Group {
  const group = new THREE.Group();
  for (const stage of track.stages) {
    group.add(createStageMesh(stage));
  }
  return group;
}

function createStageMesh(stage: StagePlacement): THREE.Group {
  const group = new THREE.Group();
  group.name = `stage-${stage.index}`;
  group.position.set(stage.x, 0, stage.z);
  group.rotation.y = stage.heading;

  const shelterMat = new THREE.MeshLambertMaterial({ color: 0xf0c12c });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x44403c });
  const personMat = new THREE.MeshLambertMaterial({ color: 0xfde68a });
  const boardMat = new THREE.MeshLambertMaterial({ color: 0x1a140e });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), postMat);
  postL.position.set(-1.1, 1.1, 0);
  const postR = postL.clone();
  postR.position.x = 1.1;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.6), shelterMat);
  roof.position.y = 2.2;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.38, 0.08), boardMat);
  board.position.set(0, 1.85, 0.7);
  const personA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 0.28), personMat);
  personA.position.set(-0.35, 0.58, 0.1);
  const personB = personA.clone();
  personB.position.x = 0.4;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.4), postMat);
  bench.position.set(0, 0.42, -0.35);
  group.add(postL, postR, roof, board, personA, personB, bench);
  return group;
}

function sampleAt(track: TrackRenderData, distanceAlong: number): TrackSample {
  const wrapped = ((distanceAlong % track.length) + track.length) % track.length;
  let chosen = track.samples[0];
  for (const sample of track.samples) {
    if (sample.dist <= wrapped) chosen = sample;
    else break;
  }
  if (!chosen) {
    throw new Error("Track render data has no samples");
  }
  return chosen;
}

function trackCenter(track: TrackRenderData): { x: number; z: number } {
  let x = 0;
  let z = 0;
  for (const sample of track.samples) {
    x += sample.x;
    z += sample.z;
  }
  const count = Math.max(1, track.samples.length);
  return { x: x / count, z: z / count };
}
