import type { RaceSnapshot, TrackRenderData } from "../types";

export interface RaceView {
  mount(canvas: HTMLCanvasElement): void;
  buildWorld(track: TrackRenderData, localPlayerIndex?: number): void;
  showMenu(): void;
  drawMenu(dt: number): void;
  resize(cssWidth: number, cssHeight: number): void;
  draw(snapshot: RaceSnapshot, dt: number): void;
  dispose(): void;
}
