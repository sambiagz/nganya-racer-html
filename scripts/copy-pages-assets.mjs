import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

mkdirSync(resolve(root, "assets"), { recursive: true });
copyFileSync(resolve(root, "dist/assets/game.js"), resolve(root, "assets/game.js"));
copyFileSync(resolve(root, "dist/assets/game.css"), resolve(root, "assets/game.css"));
copyFileSync(resolve(root, "dist/favicon.svg"), resolve(root, "favicon.svg"));
