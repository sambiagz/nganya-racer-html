import type { InputState } from "../types";
import { emptyInput, type InputSource } from "./InputSource";

const PREVENT = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
  "KeyA",
  "KeyD",
  "KeyS",
  "KeyW",
  "ShiftLeft",
  "ShiftRight",
]);

export class KeyboardInput implements InputSource {
  private readonly keys = new Set<string>();
  private readonly onDown: (event: KeyboardEvent) => void;
  private readonly onUp: (event: KeyboardEvent) => void;
  private readonly onBlur: () => void;

  constructor() {
    this.onDown = (event) => {
      if (PREVENT.has(event.code)) event.preventDefault();
      this.keys.add(event.code);
    };
    this.onUp = (event) => {
      this.keys.delete(event.code);
    };
    this.onBlur = () => {
      this.keys.clear();
    };
    window.addEventListener("keydown", this.onDown);
    window.addEventListener("keyup", this.onUp);
    window.addEventListener("blur", this.onBlur);
  }

  getState(): InputState {
    const state = emptyInput();
    state.left = this.keys.has("ArrowLeft") || this.keys.has("KeyA");
    state.right = this.keys.has("ArrowRight") || this.keys.has("KeyD");
    state.brake =
      this.keys.has("ArrowDown") || this.keys.has("KeyS") || this.keys.has("Space");
    state.boost = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    return state;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onDown);
    window.removeEventListener("keyup", this.onUp);
    window.removeEventListener("blur", this.onBlur);
    this.keys.clear();
  }
}
