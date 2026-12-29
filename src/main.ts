import "./style.css";
import { AudioManager } from "./audio/AudioManager";
import { Game } from "./game/Game";
import { CompositeInput } from "./input/CompositeInput";
import { KeyboardInput } from "./input/KeyboardInput";
import { TouchInput } from "./input/TouchInput";
import { createNetworkFactory } from "./network/createNetworkFactory";
import { Renderer } from "./render/Renderer";
import { HUD } from "./ui/HUD";
import { Screens } from "./ui/Screens";

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing #${id}`);
  }
  return el as T;
}

const canvas = requireElement<HTMLCanvasElement>("game-canvas");
const menu = requireElement<HTMLElement>("menu-screen");
const lobby = requireElement<HTMLElement>("lobby-screen");
const touch = requireElement<HTMLElement>("touch-controls");
const hudRoot = requireElement<HTMLElement>("hud");
const speedEl = requireElement<HTMLElement>("hud-speed");
const hintEl = requireElement<HTMLElement>("hud-hint");
const lapEl = requireElement<HTMLElement>("hud-lap");
const timeEl = requireElement<HTMLElement>("hud-time");
const boostFill = requireElement<HTMLElement>("hud-boost-fill");
const countdownEl = requireElement<HTMLElement>("countdown");
const results = requireElement<HTMLElement>("results-screen");
const resultsTime = requireElement<HTMLElement>("results-time");
const resultsList = requireElement<HTMLElement>("results-list");
const practiceButton = requireElement<HTMLButtonElement>("practice-button");
const hostButton = requireElement<HTMLButtonElement>("host-button");
const joinButton = requireElement<HTMLButtonElement>("join-button");
const joinInput = requireElement<HTMLInputElement>("join-code");
const againButton = requireElement<HTMLButtonElement>("again-button");
const menuButton = requireElement<HTMLButtonElement>("menu-button");
const resultsMenuButton = requireElement<HTMLButtonElement>("results-menu-button");
const startButton = requireElement<HTMLButtonElement>("start-race-button");
const leaveButton = requireElement<HTMLButtonElement>("leave-lobby-button");
const copyButton = requireElement<HTMLButtonElement>("copy-link-button");
const menuStatus = requireElement<HTMLElement>("menu-status");
const lobbyStatus = requireElement<HTMLElement>("lobby-status");
const roomCodeEl = requireElement<HTMLElement>("lobby-code");
const playerList = requireElement<HTMLElement>("lobby-players");
const waitLabel = requireElement<HTMLElement>("lobby-wait");
const flashEl = requireElement<HTMLElement>("hud-flash");
const hudMuteButton = requireElement<HTMLButtonElement>("hud-mute-button");
const menuMuteButton = requireElement<HTMLButtonElement>("menu-mute-button");
const menuMapName = requireElement<HTMLElement>("menu-map-name");
const lobbyMap = requireElement<HTMLElement>("lobby-map");
const lobbyMapPicker = requireElement<HTMLElement>("lobby-map-picker");
const mapButtons = [
  ...document.querySelectorAll<HTMLButtonElement>("#map-picker .map-chip, #lobby-map-picker .map-chip"),
];
const boostButton = document.querySelector<HTMLButtonElement>("[data-control=boost]");

const game = new Game({
  canvas,
  view: new Renderer(),
  input: new CompositeInput([new KeyboardInput(), new TouchInput(touch)]),
  networks: createNetworkFactory(),
  hud: new HUD({
    root: hudRoot,
    speedEl,
    hintEl,
    lapEl,
    timeEl,
    boostFill,
    countdownEl,
    flashEl,
    muteButton: hudMuteButton,
    boostButton,
  }),
  screens: new Screens({
    menu,
    lobby,
    touch,
    results,
    resultsTime,
    resultsList,
    menuStatus,
    lobbyStatus,
    roomCodeEl,
    playerList,
    joinInput,
    practiceButton,
    hostButton,
    joinButton,
    startButton,
    leaveButton,
    copyButton,
    againButton,
    waitLabel,
    muteButton: menuMuteButton,
    mapName: menuMapName,
    lobbyMap,
    lobbyMapPicker,
    mapButtons,
  }),
  audio: new AudioManager(),
});

menuButton.addEventListener("click", () => {
  window.location.href = window.location.pathname;
});
resultsMenuButton.addEventListener("click", () => {
  window.location.href = window.location.pathname;
});

void game.start();
