// MapLibre 6 loads its web worker from a URL relative to its own module, which
// breaks once Vite bundles the library. Serve the worker files as static assets
// instead; MapPanel points MapLibre at them with setWorkerUrl().
import { cpSync, mkdirSync } from "node:fs";

const src = "node_modules/maplibre-gl/dist";
const dst = "public/maplibre";
mkdirSync(dst, { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) cpSync(`${src}/${f}`, `${dst}/${f}`);
