export class HUD {
  private readonly root: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly lapEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly boostFill: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly flashEl: HTMLElement;
  private readonly muteButton: HTMLButtonElement;
  private readonly boostButton: HTMLButtonElement | null;
  private flashTimer = 0;

  constructor(options: {
    root: HTMLElement;
    speedEl: HTMLElement;
    hintEl: HTMLElement;
    lapEl: HTMLElement;
    timeEl: HTMLElement;
    boostFill: HTMLElement;
    countdownEl: HTMLElement;
    flashEl: HTMLElement;
    muteButton: HTMLButtonElement;
    boostButton: HTMLButtonElement | null;
  }) {
    this.root = options.root;
    this.speedEl = options.speedEl;
    this.hintEl = options.hintEl;
    this.lapEl = options.lapEl;
    this.timeEl = options.timeEl;
    this.boostFill = options.boostFill;
    this.countdownEl = options.countdownEl;
    this.flashEl = options.flashEl;
    this.muteButton = options.muteButton;
    this.boostButton = options.boostButton;
  }

  onMute(handler: () => void): void {
    this.muteButton.addEventListener("click", handler);
  }

  setMuted(muted: boolean): void {
    setMuteButton(this.muteButton, muted);
  }

  show(): void {
    this.root.classList.remove("hidden");
  }

  hide(): void {
    this.root.classList.add("hidden");
    this.setCountdown(null);
    this.flashEl.className = "hud-flash hidden";
  }

  setSpeed(speed: number): void {
    this.speedEl.textContent = String(Math.round(speed * 3.6));
  }

  setHint(text: string): void {
    this.hintEl.textContent = text;
  }

  setLap(lap: number, total: number): void {
    this.lapEl.textContent = `${lap}/${total}`;
  }

  setTime(seconds: number): void {
    this.timeEl.textContent = formatRaceTime(seconds);
  }

  setBoost(meter: number, boosting: boolean): void {
    const pct = Math.round(Math.max(0, Math.min(1, meter)) * 100);
    this.boostFill.style.width = `${pct}%`;
    this.boostFill.classList.toggle("is-boosting", boosting);
    this.boostButton?.classList.toggle("is-empty", meter <= 0);
  }

  flash(kind: "pickup" | "pothole" | "lap"): void {
    this.flashEl.className = `hud-flash hud-flash-${kind}`;
    this.flashTimer = 0.28;
  }

  update(dt: number): void {
    if (this.flashTimer <= 0) return;
    this.flashTimer -= dt;
    if (this.flashTimer <= 0) {
      this.flashEl.className = "hud-flash hidden";
    }
  }

  setCountdown(value: string | null): void {
    if (value === null) {
      this.countdownEl.classList.add("hidden");
      this.countdownEl.textContent = "";
      return;
    }
    this.countdownEl.classList.remove("hidden");
    this.countdownEl.textContent = value;
  }
}

export function setMuteButton(button: HTMLButtonElement, muted: boolean): void {
  const label = button.querySelector(".btn-label");
  if (label) label.textContent = muted ? "Unmute" : "Mute";
  button.classList.toggle("is-muted", muted);
  button.setAttribute("aria-pressed", muted ? "true" : "false");
}

export function formatRaceTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped % 1) * 100);
  return `${mins}:${secs.toString().padStart(2, "0")}.${cs.toString().padStart(2, "0")}`;
}
