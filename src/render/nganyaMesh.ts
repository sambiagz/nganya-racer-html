import * as THREE from "three";
import { CONFIG } from "../config";

const BODY_WIDTH = 2.06;
const FRONT_AXLE = 1.52;
const REAR_AXLE = -1.58;
const ARCH_RADIUS = 0.55;
const FLOOR = 0.36;

export function createMatatuMesh(playerIndex: number): THREE.Group {
  const palette = CONFIG.players[playerIndex] ?? CONFIG.players[0];
  const group = new THREE.Group();

  const paint = new THREE.MeshLambertMaterial({ color: palette.paint });
  const dark = new THREE.MeshLambertMaterial({ color: 0x141418 });
  const glass = new THREE.MeshLambertMaterial({
    color: 0x2a4a5c,
    side: THREE.DoubleSide,
  });
  const chrome = new THREE.MeshLambertMaterial({ color: 0xe8eaed });
  const rubber = new THREE.MeshLambertMaterial({ color: 0x101012 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d0 });
  const fog = new THREE.MeshBasicMaterial({ color: 0xf5d76e });
  const tail = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const marker = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const neon = new THREE.MeshBasicMaterial({ color: palette.neon });
  const sideArt = new THREE.MeshLambertMaterial({ map: sideTexture(playerIndex) });
  const rearArt = new THREE.MeshBasicMaterial({
    map: rearTexture(playerIndex),
    side: THREE.DoubleSide,
  });
  const visorArt = new THREE.MeshBasicMaterial({
    map: visorTexture(palette.name),
    side: THREE.DoubleSide,
  });
  const windArt = new THREE.MeshBasicMaterial({
    map: windshieldTexture(playerIndex),
    side: THREE.DoubleSide,
  });

  const profile = bodyProfile();
  group.add(extrudeProfile(profile, BODY_WIDTH, paint));
  addSideArt(group, sideArt, 1, false);
  addSideArt(group, sideArt, -1, false);
  addRoofCrown(group, paint);
  addCornerRounds(group, paint);

  addWindshield(group, glass, windArt, visorArt, dark);
  addCabGlass(group, glass, dark);
  addPassengerWindows(group, glass, dark);
  addDoor(group, dark, glass);
  addFrontClip(group, paint, dark, chrome, lamp, fog, marker, neon);
  addRearClip(group, paint, dark, glass, chrome, tail, neon, rearArt);
  addMirrors(group, paint, glass, dark);
  addNeon(group, neon);
  addBullBar(group, chrome, dark);
  addRoofRack(group, dark, chrome);
  addSkirts(group, dark, neon);
  addMudflaps(group, dark);
  addExhaust(group, chrome, dark);
  addDestinationBoard(group, visorArt, dark);
  addWheels(group, rubber, chrome, dark);

  return group;
}

function bodyProfile(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-2.5, FLOOR);
  shape.lineTo(-2.5, 1.86);
  shape.quadraticCurveTo(-2.5, 2.36, -2.02, 2.4);
  shape.quadraticCurveTo(-0.4, 2.48, 1.08, 2.4);
  shape.quadraticCurveTo(1.62, 2.34, 1.98, 1.92);
  shape.quadraticCurveTo(2.32, 1.42, 2.46, 1.02);
  shape.quadraticCurveTo(2.58, 0.7, 2.5, 0.42);
  shape.lineTo(2.16, FLOOR);
  shape.lineTo(FRONT_AXLE + ARCH_RADIUS, FLOOR);
  shape.absarc(FRONT_AXLE, FLOOR, ARCH_RADIUS, 0, Math.PI, false);
  shape.lineTo(REAR_AXLE + ARCH_RADIUS, FLOOR);
  shape.absarc(REAR_AXLE, FLOOR, ARCH_RADIUS, 0, Math.PI, false);
  shape.lineTo(-2.5, FLOOR);
  return shape;
}

function extrudeProfile(
  profile: THREE.Shape,
  width: number,
  material: THREE.Material,
): THREE.Mesh {
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.11,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geometry.translate(0, 0, -width / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = -Math.PI / 2;
  return mesh;
}

function addSideArt(
  group: THREE.Group,
  material: THREE.Material,
  side: number,
  flipU: boolean,
): void {
  const geometry = new THREE.ShapeGeometry(bodyProfile(), 16);
  remapShapeUvs(geometry, flipU);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  mesh.position.x = side * (BODY_WIDTH / 2 + 0.11);
  group.add(mesh);
}

function remapShapeUvs(geometry: THREE.BufferGeometry, flipU: boolean): void {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (!position || !uv) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < position.count; i += 1) {
    minX = Math.min(minX, position.getX(i));
    maxX = Math.max(maxX, position.getX(i));
    minY = Math.min(minY, position.getY(i));
    maxY = Math.max(maxY, position.getY(i));
  }
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < position.count; i += 1) {
    const u = (position.getX(i) - minX) / spanX;
    uv.setXY(i, flipU ? 1 - u : u, (position.getY(i) - minY) / spanY);
  }
  uv.needsUpdate = true;
}

function addRoofCrown(group: THREE.Group, paint: THREE.Material): void {
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 3.35, 12, 1, false, 0, Math.PI),
    paint,
  );
  crown.rotation.z = Math.PI / 2;
  crown.rotation.y = Math.PI / 2;
  crown.position.set(0, 2.32, -0.28);
  group.add(crown);
}

function addCornerRounds(group: THREE.Group, paint: THREE.Material): void {
  const corners: Array<[number, number, number]> = [
    [1.08, 2.28, 0],
    [-1.08, 2.28, Math.PI / 2],
    [1.08, -2.38, -Math.PI / 2],
    [-1.08, -2.38, Math.PI],
  ];
  for (const [x, z, rot] of corners) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 1.86, 8, 1, false, 0, Math.PI / 2),
      paint,
    );
    post.position.set(x, 1.28, z);
    post.rotation.y = rot;
    group.add(post);
  }
}

function addWindshield(
  group: THREE.Group,
  glass: THREE.Material,
  windArt: THREE.Material,
  visorArt: THREE.Material,
  dark: THREE.Material,
): void {
  const pane = new THREE.Mesh(roundedRect(1.92, 1.34, 0.26), glass);
  pane.position.set(0, 1.68, 2.38);
  pane.rotation.x = -0.46;
  group.add(pane);

  const art = new THREE.Mesh(roundedRect(1.8, 0.54, 0.14), windArt);
  art.position.set(0, 2.12, 2.16);
  art.rotation.x = -0.52;
  group.add(art);

  const banner = new THREE.Mesh(roundedRect(1.64, 0.18, 0.06), visorArt);
  banner.position.set(0, 1.76, 2.36);
  banner.rotation.x = -0.46;
  group.add(banner);

  for (const side of [-1, 1]) {
    const wrap = new THREE.Mesh(roundedRect(0.38, 1.08, 0.14), glass);
    wrap.position.set(side * 0.96, 1.68, 1.98);
    wrap.rotation.y = side * 0.78;
    wrap.rotation.x = -0.16;
    group.add(wrap);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.2, 7), dark);
    pillar.position.set(side * 0.92, 1.72, 2.12);
    pillar.rotation.x = -0.46;
    group.add(pillar);
  }
}

function addCabGlass(group: THREE.Group, glass: THREE.Material, dark: THREE.Material): void {
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(roundedRect(0.84, 0.68, 0.12), dark);
    frame.position.set(side * 1.16, 1.68, 1.4);
    frame.rotation.y = side * Math.PI * 0.5;
    group.add(frame);
    const pane = new THREE.Mesh(roundedRect(0.72, 0.56, 0.1), glass);
    pane.position.set(side * 1.175, 1.68, 1.4);
    pane.rotation.y = side * Math.PI * 0.5;
    group.add(pane);
  }
}

function addPassengerWindows(
  group: THREE.Group,
  glass: THREE.Material,
  dark: THREE.Material,
): void {
  const slots = [0.5, -0.24, -0.98, -1.72];
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(roundedRect(2.5, 0.6, 0.08), dark);
    band.position.set(side * 1.155, 1.7, -0.6);
    band.rotation.y = side * Math.PI * 0.5;
    group.add(band);
    for (const z of slots) {
      const pane = new THREE.Mesh(roundedRect(0.56, 0.44, 0.08), glass);
      pane.position.set(side * 1.172, 1.7, z);
      pane.rotation.y = side * Math.PI * 0.5;
      group.add(pane);
    }
  }
}

function addDoor(group: THREE.Group, dark: THREE.Material, glass: THREE.Material): void {
  const door = new THREE.Mesh(roundedRect(0.7, 1.18, 0.08), dark);
  door.position.set(-1.16, 1.16, 0.78);
  door.rotation.y = -Math.PI / 2;
  group.add(door);
  const pane = new THREE.Mesh(roundedRect(0.48, 0.38, 0.06), glass);
  pane.position.set(-1.175, 1.5, 0.78);
  pane.rotation.y = -Math.PI / 2;
  group.add(pane);
}

function addFrontClip(
  group: THREE.Group,
  paint: THREE.Material,
  dark: THREE.Material,
  chrome: THREE.Material,
  lamp: THREE.Material,
  fog: THREE.Material,
  marker: THREE.Material,
  neon: THREE.Material,
): void {
  const bumper = new THREE.Mesh(roundedBox(2.16, 0.44, 0.3, 0.12), paint);
  bumper.position.set(0, 0.52, 2.62);
  group.add(bumper);

  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), chrome);
  lip.rotation.z = Math.PI / 2;
  lip.position.set(0, 0.34, 2.76);
  group.add(lip);

  const grille = new THREE.Mesh(roundedRect(0.96, 0.36, 0.1), dark);
  grille.position.set(0, 0.78, 2.76);
  group.add(grille);
  for (let i = 0; i < 4; i += 1) {
    addBox(group, 0.8, 0.024, 0.03, chrome, 0, 0.66 + i * 0.07, 2.8);
  }

  const plate = new THREE.Mesh(roundedRect(0.46, 0.13, 0.04), chrome);
  plate.position.set(0, 0.98, 2.78);
  group.add(plate);

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(roundedRect(0.4, 0.26, 0.1), dark);
    housing.position.set(side * 0.76, 0.86, 2.74);
    housing.rotation.z = side * -0.16;
    group.add(housing);
    const light = new THREE.Mesh(roundedRect(0.3, 0.16, 0.06), lamp);
    light.position.set(side * 0.76, 0.86, 2.8);
    light.rotation.z = side * -0.16;
    group.add(light);
    addBox(group, 0.18, 0.08, 0.08, fog, side * 0.72, 0.42, 2.78);
  }

  const bar = new THREE.Mesh(roundedBox(1.88, 0.08, 0.16, 0.03), dark);
  bar.position.set(0, 2.42, 1.58);
  group.add(bar);
  for (let i = 0; i < 9; i += 1) {
    const light = i % 2 === 0 ? marker : neon;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.1), light);
    pod.position.set(-0.8 + i * 0.2, 2.48, 1.58);
    group.add(pod);
  }
}

function addRearClip(
  group: THREE.Group,
  paint: THREE.Material,
  dark: THREE.Material,
  glass: THREE.Material,
  chrome: THREE.Material,
  tail: THREE.Material,
  neon: THREE.Material,
  rearArt: THREE.Material,
): void {
  const art = new THREE.Mesh(roundedRect(1.92, 1.22, 0.16), rearArt);
  art.position.set(0, 1.1, -2.66);
  art.rotation.y = Math.PI;
  group.add(art);

  const windowFrame = new THREE.Mesh(roundedRect(1.74, 0.78, 0.12), dark);
  windowFrame.position.set(0, 1.88, -2.67);
  windowFrame.rotation.y = Math.PI;
  group.add(windowFrame);
  const windowPane = new THREE.Mesh(roundedRect(1.6, 0.64, 0.12), glass);
  windowPane.position.set(0, 1.88, -2.7);
  windowPane.rotation.y = Math.PI;
  group.add(windowPane);

  const spoiler = new THREE.Mesh(roundedBox(2.08, 0.12, 0.46, 0.04), paint);
  spoiler.position.set(0, 2.48, -2.26);
  spoiler.rotation.x = 0.22;
  group.add(spoiler);
  for (const side of [-1, 1]) {
    addBox(group, 0.08, 0.22, 0.28, paint, side * 0.96, 2.32, -2.28);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), neon);
    beacon.position.set(side * 0.4, 2.54, -2.22);
    group.add(beacon);
  }

  const brakeBar = new THREE.Mesh(roundedRect(1.56, 0.08, 0.04), tail);
  brakeBar.position.set(0, 2.16, -2.62);
  brakeBar.rotation.y = Math.PI;
  group.add(brakeBar);

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(roundedRect(0.22, 0.76, 0.08), dark);
    housing.position.set(side * 0.88, 1.28, -2.64);
    housing.rotation.y = Math.PI;
    group.add(housing);
    addBox(group, 0.14, 0.28, 0.05, tail, side * 0.88, 1.46, -2.68);
    addBox(group, 0.14, 0.18, 0.05, neon, side * 0.88, 1.16, -2.68);
  }

  const bumper = new THREE.Mesh(roundedBox(2.12, 0.28, 0.22, 0.08), paint);
  bumper.position.set(0, 0.5, -2.68);
  group.add(bumper);
  const plate = new THREE.Mesh(roundedRect(0.5, 0.14, 0.04), chrome);
  plate.position.set(0, 0.58, -2.8);
  plate.rotation.y = Math.PI;
  group.add(plate);
}

function addMirrors(
  group: THREE.Group,
  paint: THREE.Material,
  glass: THREE.Material,
  dark: THREE.Material,
): void {
  for (const side of [-1, 1]) {
    addBox(group, 0.36, 0.05, 0.05, dark, side * 1.24, 1.86, 1.96);
    const head = new THREE.Mesh(roundedBox(0.12, 0.44, 0.22, 0.04), paint);
    head.position.set(side * 1.46, 1.66, 1.96);
    group.add(head);
    const pane = new THREE.Mesh(roundedRect(0.08, 0.34, 0.16), glass);
    pane.position.set(side * 1.53, 1.66, 1.96);
    group.add(pane);
  }
}

function addNeon(group: THREE.Group, neon: THREE.Material): void {
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6), neon);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(side * 1.08, 0.44, -0.18);
    group.add(strip);
  }
}

function addBullBar(group: THREE.Group, chrome: THREE.Material, dark: THREE.Material): void {
  const bar = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 6, 12, Math.PI), chrome);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, 0.62, 2.78);
  group.add(bar);
  for (const side of [-1, 1]) {
    addBox(group, 0.06, 0.42, 0.06, chrome, side * 0.7, 0.58, 2.78);
    addBox(group, 0.08, 0.08, 0.18, dark, side * 0.7, 0.4, 2.7);
  }
}

function addRoofRack(group: THREE.Group, dark: THREE.Material, chrome: THREE.Material): void {
  for (const side of [-1, 1]) {
    addBox(group, 0.05, 0.08, 2.6, dark, side * 0.72, 2.5, -0.35);
  }
  for (const z of [0.7, -0.2, -1.15]) {
    addBox(group, 1.5, 0.05, 0.05, chrome, 0, 2.52, z);
  }
}

function addSkirts(group: THREE.Group, dark: THREE.Material, neon: THREE.Material): void {
  for (const side of [-1, 1]) {
    addBox(group, 0.08, 0.16, 3.5, dark, side * 1.1, 0.42, -0.15);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 3.2), neon);
    strip.position.set(side * 1.14, 0.5, -0.15);
    group.add(strip);
  }
}

function addMudflaps(group: THREE.Group, dark: THREE.Material): void {
  for (const side of [-1, 1]) {
    addBox(group, 0.28, 0.34, 0.04, dark, side * 1.04, 0.28, REAR_AXLE - 0.42);
  }
}

function addExhaust(group: THREE.Group, chrome: THREE.Material, dark: THREE.Material): void {
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 7), chrome);
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0.72, 0.34, -2.55);
  group.add(pipe);
  addBox(group, 0.16, 0.1, 0.22, dark, 0.72, 0.34, -2.2);
}

function addDestinationBoard(
  group: THREE.Group,
  visorArt: THREE.Material,
  dark: THREE.Material,
): void {
  const frame = new THREE.Mesh(roundedRect(1.15, 0.28, 0.06), dark);
  frame.position.set(0, 2.28, 1.92);
  frame.rotation.x = -0.28;
  group.add(frame);
  const board = new THREE.Mesh(roundedRect(1.04, 0.2, 0.04), visorArt);
  board.position.set(0, 2.28, 1.95);
  board.rotation.x = -0.28;
  group.add(board);
}

function addWheels(
  group: THREE.Group,
  rubber: THREE.Material,
  chrome: THREE.Material,
  dark: THREE.Material,
): void {
  const offsets: Array<[number, number, boolean]> = [
    [-1.04, FRONT_AXLE, false],
    [1.04, FRONT_AXLE, false],
    [-1.04, REAR_AXLE, true],
    [1.04, REAR_AXLE, true],
  ];
  for (const [x, z, dual] of offsets) {
    const wheel = createWheel(rubber, chrome, dark, dual);
    wheel.position.set(x, CONFIG.matatu.wheelRadius, z);
    group.add(wheel);
  }
}

function createWheel(
  rubber: THREE.Material,
  chrome: THREE.Material,
  dark: THREE.Material,
  dual: boolean,
): THREE.Group {
  const wheel = new THREE.Group();
  wheel.name = "wheel";
  const width = dual ? 0.42 : 0.28;
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(CONFIG.matatu.wheelRadius, CONFIG.matatu.wheelRadius, width, 14),
    rubber,
  );
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, width + 0.02, 10), chrome);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, width + 0.04, 8), dark);
  hub.rotation.z = Math.PI / 2;
  wheel.add(tire, rim, hub);
  for (let i = 0; i < 5; i += 1) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, width + 0.03, 0.28), chrome);
    spoke.rotation.x = (i / 5) * Math.PI;
    wheel.add(spoke);
  }
  return wheel;
}

function roundedRect(width: number, height: number, radius: number): THREE.ShapeGeometry {
  return new THREE.ShapeGeometry(roundedRectShape(width, height, radius), 6);
}

function roundedBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(roundedRectShape(width, height, radius), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function roundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function addBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

function sideTexture(playerIndex: number): THREE.CanvasTexture {
  const palette = CONFIG.players[playerIndex] ?? CONFIG.players[0];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create nganya side texture");

  ctx.fillStyle = palette.cssPaint;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = "#111114";
  ctx.fillRect(0, 0, 512, 52);
  ctx.fillStyle = palette.cssNeon;
  ctx.fillRect(0, 52, 512, 10);
  ctx.fillStyle = "#f4efe4";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(palette.name.toUpperCase(), 16, 36);
  ctx.fillStyle = "#f0c12c";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("CBD EXPRESS", 330, 36);

  ctx.fillStyle = "#1a140e";
  ctx.fillRect(0, 168, 512, 88);
  ctx.fillStyle = palette.cssNeon;
  ctx.beginPath();
  ctx.moveTo(0, 78);
  ctx.lineTo(150, 70);
  ctx.lineTo(118, 128);
  ctx.lineTo(0, 140);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f4efe4";
  ctx.font = "bold 54px sans-serif";
  ctx.fillText("NGANYA", 168, 132);
  ctx.fillStyle = "#111114";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("ROUTE " + palette.name.toUpperCase(), 176, 156);

  drawStar(ctx, 62, 96, 16, "#f8fafc");
  drawStar(ctx, 470, 92, 14, "#f0c12c");
  drawYinYang(ctx, 78, 206, 28);

  ctx.strokeStyle = palette.cssNeon;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(140, 188);
  ctx.lineTo(250, 214);
  ctx.lineTo(360, 182);
  ctx.lineTo(490, 220);
  ctx.stroke();

  ctx.fillStyle = "#f4efe4";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("MATATU CULTURE", 150, 236);

  return canvasTexture(canvas);
}

function rearTexture(playerIndex: number): THREE.CanvasTexture {
  const palette = CONFIG.players[playerIndex] ?? CONFIG.players[0];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create nganya rear texture");

  ctx.fillStyle = palette.cssPaint;
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = "#1a140e";
  ctx.fillRect(0, 70, 512, 180);
  ctx.fillStyle = palette.cssNeon;
  ctx.fillRect(0, 62, 512, 10);
  ctx.fillRect(0, 248, 512, 10);
  drawYinYang(ctx, 256, 168, 46);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 42px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("NGANYA", 256, 48);
  ctx.fillStyle = "#f0c12c";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("CBD  ·  " + palette.name.toUpperCase(), 256, 286);
  ctx.fillStyle = palette.cssNeon;
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(palette.name.toUpperCase(), 256, 312);

  return canvasTexture(canvas);
}

function windshieldTexture(playerIndex: number): THREE.CanvasTexture {
  const palette = CONFIG.players[playerIndex] ?? CONFIG.players[0];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create nganya windshield texture");

  ctx.fillStyle = "#101018";
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = palette.cssPaint;
  ctx.fillRect(0, 0, 512, 28);
  drawYinYang(ctx, 256, 84, 38);
  ctx.fillStyle = palette.cssNeon;
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(palette.name.toUpperCase() + "  ·  CBD", 256, 148);

  return canvasTexture(canvas);
}

function visorTexture(name: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create nganya visor texture");
  ctx.fillStyle = "#111114";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(name.toUpperCase(), 128, 42);
  return canvasTexture(canvas);
}

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 1;
  texture.needsUpdate = true;
  return texture;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
    const inner = angle + Math.PI / 5;
    ctx.lineTo(x + Math.cos(inner) * r * 0.45, y + Math.sin(inner) * r * 0.45);
  }
  ctx.closePath();
  ctx.fill();
}

function drawYinYang(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111114";
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - r / 2, r / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(x, y + r / 2, r / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111114";
  ctx.beginPath();
  ctx.arc(x, y - r / 2, r / 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(x, y + r / 2, r / 7, 0, Math.PI * 2);
  ctx.fill();
}

