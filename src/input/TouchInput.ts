import type { InputState } from "../types";
import { emptyInput, type InputSource } from "./InputSource";

type ControlName = keyof InputState;

export class TouchInput implements InputSource {
  private readonly state = emptyInput();
  private readonly buttons: HTMLButtonElement[];
  private readonly cleanups: Array<() => void> = [];

  constructor(root: ParentNode) {
    this.buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-control]"));
    for (const button of this.buttons) {
      const control = button.dataset.control as ControlName | undefined;
      if (!control) continue;
      const press = (event: PointerEvent) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.state[control] = true;
        button.classList.add("is-held");
      };
      const release = (event: PointerEvent) => {
        event.preventDefault();
        this.state[control] = false;
        button.classList.remove("is-held");
      };
      button.addEventListener("pointerdown", press);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      this.cleanups.push(() => {
        button.removeEventListener("pointerdown", press);
        button.removeEventListener("pointerup", release);
        button.removeEventListener("pointercancel", release);
      });
    }
  }

  getState(): InputState {
    return { ...this.state };
  }

  dispose(): void {
    for (const cleanup of this.cleanups) cleanup();
    this.state.left = false;
    this.state.right = false;
    this.state.brake = false;
    this.state.boost = false;
  }
}
