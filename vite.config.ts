import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

const SOURCE_ENTRY = '<script type="module" src="/src/main.ts"></script>';
const PAGES_CSS = '<link rel="stylesheet" crossorigin href="./assets/game.css" />';
const PAGES_JS = '<script type="module" crossorigin src="./assets/game.js"></script>';

function githubPagesEntry(): Plugin {
  return {
    name: "github-pages-entry",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace(PAGES_CSS, "").replace(PAGES_JS, SOURCE_ENTRY);
      },
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), githubPagesEntry()],
  base: "./",
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: "es2022",
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        entryFileNames: "assets/game.js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/game[extname]",
      },
    },
  },
});
