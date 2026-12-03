import { cp, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(scriptDir, "..");
const distDir = path.resolve(repoDir, "dist");
const builds = [
  ["admin", path.resolve(repoDir, "apps", "admin", "dist")],
  ["services", path.resolve(repoDir, "apps", "services", "dist")],
];

if (path.dirname(distDir) !== repoDir || path.basename(distDir) !== "dist") {
  throw new Error(`Refusing to replace unexpected build directory: ${distDir}`);
}

for (const [, sourceDir] of builds) {
  const sourceStat = await stat(sourceDir);
  if (!sourceStat.isDirectory()) {
    throw new Error(`Build output is not a directory: ${sourceDir}`);
  }
}

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

for (const [name, sourceDir] of builds) {
  const targetDir = path.join(distDir, name);
  await cp(sourceDir, targetDir, { recursive: true, force: true });
  console.log(`[build] collected ${name} -> ${path.relative(repoDir, targetDir)}`);
}

for (const [name, sourceDir] of builds) {
  await rm(sourceDir, { recursive: true, force: true });
  console.log(`[build] removed apps/${name}/dist`);
}
