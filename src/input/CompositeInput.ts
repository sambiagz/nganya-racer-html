import type { InputState } from "../types";
import { mergeInput, type InputSource } from "./InputSource";

export class CompositeInput implements InputSource {
  private readonly sources: InputSource[];

  constructor(sources: InputSource[]) {
    this.sources = sources;
  }

  getState(): InputState {
    let state: InputState = { left: false, right: false, brake: false, boost: false };
    for (const source of this.sources) {
      state = mergeInput(state, source.getState());
    }
    return state;
  }

  dispose(): void {
    for (const source of this.sources) source.dispose();
  }
}
