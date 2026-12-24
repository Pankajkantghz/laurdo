import { execFile } from "node:child_process";
import { readdir, rename, stat, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const runFile = promisify(execFile);
const clientRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const folders = ["exercises", "exercise-corrections"].map(folder => ({
  source: join(clientRoot, "media-source", folder),
  output: join(clientRoot, "public", folder),
}));
const ffmpeg = process.env.FFMPEG_BIN || "ffmpeg";
const force = process.argv.includes("--force");
const run = (binary, args) => runFile(binary, args, { maxBuffer: 1024 * 1024 });
const exists = async path => stat(path).then(() => true, () => false);

await Promise.all([
  run(ffmpeg, ["-version"]),
  run("identify", ["-version"]),
  run("convert", ["-version"]),
]);

const gifs = (await Promise.all(folders.map(async ({ source, output }) =>
  (await readdir(source)).filter(name => name.endsWith(".gif")).map(name => ({ gif: join(source, name), base: join(output, name.slice(0, -4)) }))
))).flat();

async function convertGif({ gif, base }) {
  const sourceBase = gif.slice(0, -4);
  const thumb = `${base}.thumb.webp`;
  const webm = `${base}.webm`;
  const mp4 = `${base}.mp4`;
  if (!force && await Promise.all([thumb, webm, mp4].map(exists)).then(results => results.every(Boolean))) return false;

  const { stdout } = await run("identify", ["-format", "%T\n", gif]);
  const delays = stdout.trim().split(/\s+/).map(Number);
  if (!delays.length || delays.some(delay => !Number.isFinite(delay))) throw new Error(`Invalid GIF timing: ${gif}`);
  const duration = (delays.reduce((sum, delay) => sum + delay, 0) / 100).toFixed(2);
  const lastDelay = (delays.at(-1) / 100).toFixed(2);
  const temporary = [];
  try {
    if (force || !(await exists(thumb))) {
      const output = `${base}.tmp.thumb.webp`;
      temporary.push(output);
      await run("convert", [`${sourceBase}.png`, "-thumbnail", "144x144", "-background", "none", "-gravity", "center", "-extent", "144x144", "-strip", "-quality", "75", output]);
      await rename(output, thumb);
    }
    if (force || !(await exists(webm))) {
      const output = `${base}.tmp.webm`;
      temporary.push(output);
      await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", gif,
        "-vf", "scale=360:360:force_original_aspect_ratio=decrease:flags=lanczos,pad=360:360:(ow-iw)/2:(oh-ih)/2:color=black@0,format=yuva420p",
        "-t", duration, "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "37", "-deadline", "good", "-cpu-used", "4", "-auto-alt-ref", "0", "-pix_fmt", "yuva420p", "-fps_mode", "vfr", output]);
      await rename(output, webm);
    }
    if (force || !(await exists(mp4))) {
      const output = `${base}.tmp.mp4`;
      temporary.push(output);
      await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", gif,
        "-f", "lavfi", "-i", "color=c=0x242423:s=360x360:r=15",
        "-filter_complex", `[0:v]scale=360:360:force_original_aspect_ratio=decrease:flags=lanczos,pad=360:360:(ow-iw)/2:(oh-ih)/2:color=black@0,format=rgba[fg];[1:v][fg]overlay=shortest=1:format=auto,format=yuv420p,tpad=stop_mode=clone:stop_duration=${lastDelay}[v]`,
        "-map", "[v]", "-t", duration, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "29", "-movflags", "+faststart", output]);
      await rename(output, mp4);
    }
    return true;
  } finally {
    await Promise.all(temporary.map(path => unlink(path).catch(() => {})));
  }
}

let next = 0;
let converted = 0;
const workers = Array.from({ length: 3 }, async () => {
  while (next < gifs.length) {
    const gif = gifs[next++];
    if (await convertGif(gif)) {
      converted++;
      if (converted % 25 === 0) process.stdout.write(`Optimized ${converted}/${gifs.length} animations\n`);
    }
  }
});

await Promise.all(workers);
process.stdout.write(`Optimized ${converted} animations; ${gifs.length - converted} already had current formats.\n`);
