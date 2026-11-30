import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const index = join(dist, "index.html");

mkdirSync(join(dist, "test"), { recursive: true });
copyFileSync(index, join(dist, "test", "index.html"));
copyFileSync(index, join(dist, "404.html"));

console.log("Prepared /test/ and 404.html for GitHub Pages SPA routes");
