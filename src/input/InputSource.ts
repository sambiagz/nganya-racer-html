import type { InputState } from "../types";

export interface InputSource {
  getState(): InputState;
  dispose(): void;
}

export function emptyInput(): InputState {
  return { left: false, right: false, brake: false, boost: false };
}

export function mergeInput(a: InputState, b: InputState): InputState {
  return {
    left: a.left || b.left,
    right: a.right || b.right,
    brake: a.brake || b.brake,
    boost: a.boost || b.boost,
  };
}
