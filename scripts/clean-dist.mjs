import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(scriptDir, "..");
const distDir = path.resolve(repoDir, "dist");

if (path.dirname(distDir) !== repoDir || path.basename(distDir) !== "dist") {
  throw new Error(`Refusing to remove unexpected build directory: ${distDir}`);
}

await rm(distDir, { recursive: true, force: true });
console.log("[build] cleaned root dist");
