import { CONFIG } from "../config";
import type { SfxName } from "../types";

export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private boostGain: GainNode | null = null;
  private boostOsc: OscillatorNode | null = null;
  private muted = readMuted();
  private racing = false;

  unlock(): void {
    const context = this.ensure();
    if (context.state === "suspended") {
      void context.resume();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    writeMuted(this.muted);
    this.applyMute();
    return this.muted;
  }

  play(name: SfxName): void {
    if (this.muted) return;
    const context = this.ensure();
    const now = context.currentTime;
    switch (name) {
      case "countdown":
        this.beep(now, 520, 0.12, 0.22);
        break;
      case "go":
        this.beep(now, 740, 0.18, 0.28);
        this.beep(now + 0.08, 980, 0.16, 0.22);
        break;
      case "pickup":
        this.beep(now, 660, 0.08, 0.2);
        this.beep(now + 0.07, 880, 0.1, 0.18);
        break;
      case "pothole":
        this.noiseBurst(now, 0.16, 0.28);
        this.beep(now, 140, 0.12, 0.2);
        break;
      case "lap":
        this.beep(now, 600, 0.1, 0.18);
        this.beep(now + 0.09, 800, 0.12, 0.16);
        break;
      case "finish":
        this.beep(now, 523, 0.12, 0.2);
        this.beep(now + 0.12, 659, 0.12, 0.2);
        this.beep(now + 0.24, 784, 0.22, 0.24);
        break;
      case "click":
        this.beep(now, 420, 0.05, 0.12);
        break;
    }
  }

  setEngine(speed: number, boosting: boolean, racing: boolean): void {
    this.racing = racing;
    if (!this.context || !this.engineGain || !this.engineOsc || !this.engineFilter || !this.boostGain) {
      if (racing) this.ensure();
      else return;
    }
    if (!this.engineGain || !this.engineOsc || !this.engineFilter || !this.boostGain || !this.context) {
      return;
    }

    const t = this.context.currentTime;
    const speedNorm = Math.max(0, Math.min(1, speed / CONFIG.matatu.maxSpeed));
    const engineLevel = racing && !this.muted ? CONFIG.audio.engine * (0.35 + speedNorm * 0.65) : 0;
    const boostLevel = racing && boosting && !this.muted ? CONFIG.audio.engine * 0.7 : 0;
    this.engineOsc.frequency.setTargetAtTime(58 + speedNorm * 92 + (boosting ? 18 : 0), t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(420 + speedNorm * 980, t, 0.08);
    this.engineGain.gain.setTargetAtTime(engineLevel, t, 0.06);
    this.boostGain.gain.setTargetAtTime(boostLevel, t, 0.04);
  }

  dispose(): void {
    this.stopEngine();
    void this.context?.close();
    this.context = null;
    this.master = null;
  }

  private ensure(): AudioContext {
    if (this.context && this.master) return this.context;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.muted ? 0 : CONFIG.audio.master;
    master.connect(context.destination);

    const engineFilter = context.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 700;
    const engineGain = context.createGain();
    engineGain.gain.value = 0;
    const engineOsc = context.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 58;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();

    const boostGain = context.createGain();
    boostGain.gain.value = 0;
    const boostOsc = context.createOscillator();
    boostOsc.type = "square";
    boostOsc.frequency.value = 196;
    boostOsc.connect(boostGain);
    boostGain.connect(master);
    boostOsc.start();

    this.context = context;
    this.master = master;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;
    this.engineOsc = engineOsc;
    this.boostGain = boostGain;
    this.boostOsc = boostOsc;
    return context;
  }

  private applyMute(): void {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : CONFIG.audio.master, this.context.currentTime, 0.02);
    if (this.muted) this.setEngine(0, false, this.racing);
  }

  private beep(when: number, frequency: number, duration: number, gainValue: number): void {
    if (!this.context || !this.master) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = "triangle";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(CONFIG.audio.sfx * gainValue, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private noiseBurst(when: number, duration: number, gainValue: number): void {
    if (!this.context || !this.master) return;
    const length = Math.floor(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = 480;
    gain.gain.value = CONFIG.audio.sfx * gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(when);
  }

  private stopEngine(): void {
    try {
      this.engineOsc?.stop();
      this.boostOsc?.stop();
    } catch {
      // Oscillators can only be stopped once.
    }
    this.engineOsc = null;
    this.boostOsc = null;
    this.engineGain = null;
    this.boostGain = null;
    this.engineFilter = null;
  }
}

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(CONFIG.audio.muteKey) === "1";
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(CONFIG.audio.muteKey, muted ? "1" : "0");
  } catch {
    // Ignore private-mode storage failures.
  }
}
