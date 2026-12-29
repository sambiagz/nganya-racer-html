import * as THREE from "three";
import { CONFIG } from "../config";
import type { RaceSnapshot, TrackRenderData } from "../types";
import { forwardFromHeading, lerp } from "../util/math";
import { createMatatuMesh, createWorld, setStageAvailable } from "./meshes";
import type { RaceView } from "./View";

export class Renderer implements RaceView {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer | null = null;
  private world: THREE.Group | null = null;
  private localMesh: THREE.Group | null = null;
  private menuRoot: THREE.Group | null = null;
  private menuMesh: THREE.Group | null = null;
  private menuWheels: THREE.Object3D[] = [];
  private readonly remoteMeshes = new Map<number, THREE.Group>();
  private readonly camPos = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private camReady = false;
  private localWheels: THREE.Object3D[] = [];
  private readonly remoteWheels = new Map<number, THREE.Object3D[]>();
  private lastStageKey = "";
  private shakeLeft = 0;
  private wasSlowed = false;
  private introActive = false;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(CONFIG.render.cameraFov, 1, 0.1, 420);
    this.scene.background = new THREE.Color(CONFIG.render.skyColor);
    this.scene.fog = new THREE.Fog(CONFIG.render.fogColor, CONFIG.render.fogNear, CONFIG.render.fogFar);

    const hemi = new THREE.HemisphereLight(0xf0e2c4, 0x3a3228, 1.08);
    const sun = new THREE.DirectionalLight(0xffe6b8, 0.82);
    sun.position.set(40, 70, 20);
    this.scene.add(hemi, sun);
  }

  mount(canvas: HTMLCanvasElement): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  }

  buildWorld(track: TrackRenderData, localPlayerIndex = 0): void {
    this.hideMenu();
    this.scene.background = new THREE.Color(CONFIG.render.skyColor);
    this.scene.fog = new THREE.Fog(CONFIG.render.fogColor, CONFIG.render.fogNear, CONFIG.render.fogFar);
    this.camera.fov = CONFIG.render.cameraFov;
    this.camera.updateProjectionMatrix();
    if (this.world) {
      this.scene.remove(this.world);
      disposeObject(this.world);
    }
    if (this.localMesh) {
      this.scene.remove(this.localMesh);
      disposeObject(this.localMesh);
    }
    this.clearRemoteMeshes();
    this.world = createWorld(track);
    this.localMesh = createMatatuMesh(localPlayerIndex);
    this.localWheels = collectWheels(this.localMesh);
    this.scene.add(this.world, this.localMesh);
    this.camReady = false;
    this.introActive = false;
    this.lastStageKey = "";
    this.shakeLeft = 0;
    this.wasSlowed = false;
  }

  showMenu(): void {
    if (this.world) this.world.visible = false;
    if (this.localMesh) this.localMesh.visible = false;
    for (const mesh of this.remoteMeshes.values()) mesh.visible = false;
    if (!this.menuRoot) {
      this.menuRoot = new THREE.Group();
      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(3.5, 3.7, 0.18, 24),
        new THREE.MeshLambertMaterial({ color: 0x2a2118 }),
      );
      platform.position.y = -0.09;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.55, 0.05, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xf0c12c }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.02;
      this.menuMesh = createMatatuMesh(CONFIG.render.menuPlayerIndex);
      this.menuWheels = collectWheels(this.menuMesh);
      this.menuRoot.add(platform, ring, this.menuMesh);
      this.scene.add(this.menuRoot);
    }
    this.menuRoot.visible = true;
    this.scene.background = new THREE.Color(CONFIG.render.menuSkyColor);
    this.scene.fog = null;
    this.camera.fov = CONFIG.render.menuFov;
    this.camera.updateProjectionMatrix();
  }

  drawMenu(dt: number): void {
    if (!this.renderer) return;
    if (!this.menuRoot || !this.menuMesh) this.showMenu();
    if (!this.menuRoot || !this.menuMesh) return;
    this.menuMesh.rotation.y += CONFIG.render.menuRotateSpeed * dt;
    this.spinWheels(this.menuWheels, 2.4, dt);
    this.camera.position.set(
      CONFIG.render.menuCameraX,
      CONFIG.render.menuCameraY,
      CONFIG.render.menuCameraZ,
    );
    const lookX =
      CONFIG.render.menuLookX - Math.max(0, this.camera.aspect - 1.78) * 1.8;
    this.camera.lookAt(lookX, CONFIG.render.menuLookY, CONFIG.render.menuLookZ);
    this.renderer.render(this.scene, this.camera);
  }

  resize(cssWidth: number, cssHeight: number): void {
    if (!this.renderer) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatioCap);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(cssWidth, cssHeight, false);
    this.camera.aspect = cssWidth / Math.max(1, cssHeight);
    this.camera.updateProjectionMatrix();
  }

  draw(snapshot: RaceSnapshot, dt: number): void {
    if (!this.renderer || !this.localMesh) return;
    const local = snapshot.local;
    this.localMesh.position.set(local.x, 0, local.z);
    this.localMesh.rotation.y = local.heading;
    this.spinWheels(this.localWheels, local.speed, dt);
    setBoostGlow(this.localMesh, local.boosting);
    this.syncRemotes(snapshot, dt);
    if (this.world) this.syncStages(snapshot.stageAvailable);
    if (snapshot.slowed && !this.wasSlowed) {
      this.shakeLeft = CONFIG.render.hitShakeSeconds;
    }
    this.wasSlowed = snapshot.slowed;
    if (snapshot.introProgress !== null) {
      this.introCamera(snapshot, snapshot.introProgress);
    } else {
      if (this.introActive) {
        this.camReady = true;
        this.introActive = false;
      }
      this.followCamera(local.x, local.z, local.heading, dt, local.boosting);
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.world) disposeObject(this.world);
    if (this.localMesh) disposeObject(this.localMesh);
    if (this.menuRoot) disposeObject(this.menuRoot);
    this.clearRemoteMeshes();
    this.renderer?.dispose();
    this.renderer = null;
  }

  private hideMenu(): void {
    if (this.menuRoot) this.menuRoot.visible = false;
  }

  private syncRemotes(snapshot: RaceSnapshot, dt: number): void {
    const seen = new Set<number>();
    for (const remote of snapshot.remotes) {
      seen.add(remote.playerIndex);
      let mesh = this.remoteMeshes.get(remote.playerIndex);
      if (!mesh) {
        mesh = createMatatuMesh(remote.playerIndex);
        this.remoteMeshes.set(remote.playerIndex, mesh);
        this.remoteWheels.set(remote.playerIndex, collectWheels(mesh));
        this.scene.add(mesh);
      }
      mesh.position.set(remote.x, 0, remote.z);
      mesh.rotation.y = remote.heading;
      this.spinWheels(this.remoteWheels.get(remote.playerIndex) ?? [], remote.speed, dt);
    }
    for (const [index, mesh] of this.remoteMeshes) {
      if (seen.has(index)) continue;
      this.scene.remove(mesh);
      disposeObject(mesh);
      this.remoteMeshes.delete(index);
      this.remoteWheels.delete(index);
    }
  }

  private clearRemoteMeshes(): void {
    for (const mesh of this.remoteMeshes.values()) {
      this.scene.remove(mesh);
      disposeObject(mesh);
    }
    this.remoteMeshes.clear();
    this.remoteWheels.clear();
  }

  private introCamera(snapshot: RaceSnapshot, progress: number): void {
    const local = snapshot.local;
    const pack = packCenter(snapshot);
    const forward = forwardFromHeading(local.heading);
    const right = { x: forward.z, z: -forward.x };
    const returnStart = CONFIG.render.introReturnStart;
    const orbitT = Math.min(1, progress / returnStart);
    const angle = orbitT * CONFIG.render.introSweep;
    const radius = CONFIG.render.introOrbitRadius;
    const orbitX = pack.x + (forward.x * Math.cos(angle) + right.x * Math.sin(angle)) * radius;
    const orbitZ = pack.z + (forward.z * Math.cos(angle) + right.z * Math.sin(angle)) * radius;
    const orbitY = CONFIG.render.introOrbitHeight;
    const chaseX = local.x - forward.x * CONFIG.render.cameraDistance;
    const chaseZ = local.z - forward.z * CONFIG.render.cameraDistance;
    const chaseY = CONFIG.render.cameraHeight;
    const chaseLookX = local.x + forward.x * CONFIG.render.cameraLookAhead;
    const chaseLookZ = local.z + forward.z * CONFIG.render.cameraLookAhead;

    let camX: number = orbitX;
    let camY: number = orbitY;
    let camZ: number = orbitZ;
    let lookX: number = pack.x;
    let lookY: number = CONFIG.render.introLookHeight;
    let lookZ: number = pack.z;

    if (progress > returnStart) {
      const u = (progress - returnStart) / Math.max(0.001, 1 - returnStart);
      const eased = u * u * (3 - 2 * u);
      camX = lerp(orbitX, chaseX, eased);
      camY = lerp(orbitY, chaseY, eased);
      camZ = lerp(orbitZ, chaseZ, eased);
      lookX = lerp(pack.x, chaseLookX, eased);
      lookY = lerp(CONFIG.render.introLookHeight, 1.4, eased);
      lookZ = lerp(pack.z, chaseLookZ, eased);
    }

    this.camPos.set(camX, camY, camZ);
    this.look.set(lookX, lookY, lookZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.introActive = true;
    this.camReady = true;
    if (Math.abs(this.camera.fov - CONFIG.render.cameraFov) > 0.05) {
      this.camera.fov = CONFIG.render.cameraFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private followCamera(
    x: number,
    z: number,
    heading: number,
    dt: number,
    boosting: boolean,
  ): void {
    const forward = forwardFromHeading(heading);
    const desiredX = x - forward.x * CONFIG.render.cameraDistance;
    const desiredZ = z - forward.z * CONFIG.render.cameraDistance;
    const desiredY = CONFIG.render.cameraHeight;
    if (!this.camReady) {
      this.camPos.set(desiredX, desiredY, desiredZ);
      this.camReady = true;
    } else {
      const t = 1 - Math.exp(-CONFIG.render.cameraLerp * dt);
      this.camPos.x = lerp(this.camPos.x, desiredX, t);
      this.camPos.y = lerp(this.camPos.y, desiredY, t);
      this.camPos.z = lerp(this.camPos.z, desiredZ, t);
    }
    this.look.set(
      x + forward.x * CONFIG.render.cameraLookAhead,
      1.4,
      z + forward.z * CONFIG.render.cameraLookAhead,
    );
    this.camera.position.copy(this.camPos);
    if (this.shakeLeft > 0) {
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
      const mag = CONFIG.render.hitShakeAmount * (this.shakeLeft / CONFIG.render.hitShakeSeconds);
      this.camera.position.x += (Math.random() - 0.5) * mag;
      this.camera.position.y += (Math.random() - 0.5) * mag;
    }
    this.camera.lookAt(this.look);
    const targetFov = CONFIG.render.cameraFov + (boosting ? CONFIG.render.boostFovKick : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private spinWheels(wheels: THREE.Object3D[], speed: number, dt: number): void {
    const delta = (speed * dt) / CONFIG.matatu.wheelRadius;
    for (const wheel of wheels) {
      wheel.rotateX(delta);
    }
  }

  private syncStages(available: boolean[]): void {
    if (!this.world) return;
    const key = available.map((value) => (value ? "1" : "0")).join("");
    if (key === this.lastStageKey) return;
    this.lastStageKey = key;
    setStageAvailable(this.world, available);
  }
}

function packCenter(snapshot: RaceSnapshot): { x: number; z: number } {
  let x = snapshot.local.x;
  let z = snapshot.local.z;
  let count = 1;
  for (const remote of snapshot.remotes) {
    x += remote.x;
    z += remote.z;
    count += 1;
  }
  return { x: x / count, z: z / count };
}

function collectWheels(mesh: THREE.Group): THREE.Object3D[] {
  const wheels: THREE.Object3D[] = [];
  mesh.traverse((child) => {
    if (child.name === "wheel") wheels.push(child);
  });
  return wheels;
}

function setBoostGlow(mesh: THREE.Group, boosting: boolean): void {
  mesh.traverse((child) => {
    const item = child as THREE.Mesh;
    const material = item.material as THREE.MeshBasicMaterial | undefined;
    if (!material || material.type !== "MeshBasicMaterial") return;
    item.scale.setScalar(boosting ? 1.08 : 1);
  });
}

function disposeObject(root: THREE.Object3D): void {
  const disposedMaterials = new Set<THREE.Material>();
  const disposedMaps = new Set<THREE.Texture>();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) {
      for (const item of material) disposeMaterial(item, disposedMaterials, disposedMaps);
    } else if (material) {
      disposeMaterial(material, disposedMaterials, disposedMaps);
    }
  });
}

function disposeMaterial(
  material: THREE.Material,
  disposedMaterials: Set<THREE.Material>,
  disposedMaps: Set<THREE.Texture>,
): void {
  if (disposedMaterials.has(material)) return;
  disposedMaterials.add(material);
  const mapped = material as THREE.MeshLambertMaterial;
  if (mapped.map && !disposedMaps.has(mapped.map)) {
    disposedMaps.add(mapped.map);
    mapped.map.dispose();
  }
  material.dispose();
}
