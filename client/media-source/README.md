# Exercise media sources

The GIF and PNG files in this directory are source material. Vite does not copy them into the deployed app.

The exercise lists use `public/exercises/*.thumb.webp` and `public/exercise-corrections/*.thumb.webp`. Movement details use the matching transparent WebM loop with an MP4 fallback. The MP4 has a dark background because H.264 does not preserve the GIF transparency.

After adding or changing a source GIF and its PNG still, run `pnpm --dir client media:optimize`. This requires FFmpeg and ImageMagick. Set `FFMPEG_BIN` if FFmpeg is outside your `PATH`. Pass `-- --force` to regenerate existing outputs after changing source art or encoding settings.
