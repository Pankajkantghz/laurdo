import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Remove only generated deployment copies after the Vite build.
for (const folder of ["exercises", "exercise-corrections", "movement"]) {
  await rm(fileURLToPath(new URL(`../dist/${folder}`, import.meta.url)), { recursive: true, force: true });
}
