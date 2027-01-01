import { activityLabel } from "../../lib/activity-types";

type SetData = { reps: number; weight?: number | string | null };
type Exercise = SetData & {
  exerciseName?: string | null;
  exercise?: { name?: string } | null;
  sets: number;
  measurementType?: "REPS" | "TIME";
  setEntries?: SetData[] | null;
};

export type ShareableActivity = {
  title: string;
  activityType?: string;
  distanceKm?: number | null;
  durationSeconds?: number | null;
} & (
  | { date: string; kind: string; exercises?: Exercise[] }
  | { scheduledAt: string; workoutExercises: Exercise[] }
);

export const storyStyles = [
  { id: "flow", name: "Flow" },
  { id: "dial", name: "Dial" },
  { id: "split", name: "Split" },
  { id: "echo", name: "Echo" },
  { id: "stack", name: "Stack" },
  { id: "poster", name: "Poster" },
  { id: "ticket", name: "Ticket" },
  { id: "photo", name: "Photo" },
  { id: "tiles", name: "Tiles" },
  { id: "showed", name: "Showed up" },
  { id: "list", name: "Exercise list" },
  { id: "feed-stack", name: "Stack", orientation: "feed" },
  { id: "feed-split", name: "Split", orientation: "feed" },
  { id: "feed-showed", name: "Showed up", orientation: "feed" },
  { id: "feed-list", name: "Exercise list", orientation: "feed" },
  { id: "wide-flow", name: "Wide Flow", orientation: "landscape" },
  { id: "wide-grid", name: "Wide Grid", orientation: "landscape" },
  { id: "wide-stack", name: "Wide Stack", orientation: "landscape" },
  { id: "wide-split", name: "Wide Split", orientation: "landscape" },
  { id: "wide-showed", name: "Wide Showed up", orientation: "landscape" },
  { id: "wide-bars", name: "Wide Sets", orientation: "landscape" },
  { id: "wide-ticket", name: "Wide Ticket", orientation: "landscape" },
  { id: "wide-photo", name: "Wide Photo", orientation: "landscape" },
] as const;
export type StoryStyle = typeof storyStyles[number]["id"];
export const isLandscapeStory = (style: StoryStyle) => style.startsWith("wide-");
export const isFeedStory = (style: StoryStyle) => style.startsWith("feed-");
export const isPhotoStory = (style: StoryStyle) => style === "photo" || style === "wide-photo";

const volume = (set: SetData) => set.reps * Number(set.weight ?? 0);

export function storyData(activity: ShareableActivity, locale = "en", translate: (text: string) => string = text => text) {
  const sport = activity.activityType ?? ("kind" in activity && activity.kind === "run" ? "RUN" : "GYM");
  const date = new Date("date" in activity ? activity.date : activity.scheduledAt);
  const stats: { label: string; value: string }[] = [];
  const distance = Number(activity.distanceKm);
  const seconds = Math.round(activity.durationSeconds ?? 0);

  if (sport === "GYM") {
    const exercises = "workoutExercises" in activity ? activity.workoutExercises : activity.exercises ?? [];
    const sets = exercises.reduce((sum, exercise) => sum + exercise.sets, 0);
    const kg = exercises.reduce((sum, exercise) => {
      if (exercise.measurementType === "TIME") return sum;
      return sum + (exercise.setEntries?.length
        ? exercise.setEntries.reduce((total, set) => total + volume(set), 0)
        : exercise.sets * volume(exercise));
    }, 0);
    if (exercises.length) stats.push({ label: "Exercises", value: String(exercises.length) });
    if (sets > 0) stats.push({ label: "Sets", value: String(sets) });
    if (kg > 0) stats.push({ label: "Volume", value: `${kg.toLocaleString(locale, { maximumFractionDigits: 1 })} kg` });
  } else if (distance > 0) {
    stats.push({ label: "Distance", value: `${distance.toFixed(2)} km` });
    if (sport === "RUN" && seconds > 0) {
      const pace = Math.round(seconds / distance);
      stats.push({ label: "Pace", value: `${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, "0")} /km` });
    }
  }

  if (seconds > 0) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);
    const parts = [hours && `${hours}h`, minutes && `${minutes}m`, seconds % 60 && `${seconds % 60}s`];
    stats.push({ label: "Time", value: parts.filter(Boolean).join(" ") });
  }
  if (!stats.length) stats.push({ label: "Activity", value: activityLabel(sport) });

  // Keep the chosen stat in the same array so each layout can omit it from the supporting figures.
  const primary = stats.find(stat => stat.label === "Distance" || stat.label === "Sets") ?? stats[0];
  const duration = stats.find(stat => stat.label === "Time");
  for (const stat of stats) stat.label = translate(stat.label);
  return {
    sport,
    title: activity.title.trim() || activityLabel(sport),
    day: date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }),
    stats,
    primary,
    duration,
    exercises: ("workoutExercises" in activity ? activity.workoutExercises : activity.exercises ?? []).map(exercise => ({
      name: exercise.exerciseName ?? exercise.exercise?.name ?? "Exercise",
      detail: `${exercise.sets} × ${exercise.reps} ${exercise.measurementType === "TIME" ? "sec" : "reps"}`,
    })),
  };
}

const loadImage = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});

export async function storyAssets(icon: SVGSVGElement) {
  const svg = new XMLSerializer().serializeToString(icon).replaceAll("currentColor", blue);
  const [logo, sport] = await Promise.all([
    loadImage("/laurdo-blue.svg?v=1"),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
  ]);
  return { logo, sport };
}

type StoryData = ReturnType<typeof storyData>;
type StoryAssets = Awaited<ReturnType<typeof storyAssets>>;

type Context = CanvasRenderingContext2D;
const blue = "#8793ff";
const white = "#f5f6ff";
const black = "#101114";
const muted = "#c2c5d5";
const font = 'Inter, system-ui, -apple-system, "Segoe UI", "Liberation Sans", sans-serif';

// The two edges trade places across the canvas, twisting the strands into a ribbon.
function ribbon(ctx: Context, alpha = 1) {
  ctx.save();
  const paint = ctx.createLinearGradient(0, 0, 1080, 0);
  paint.addColorStop(0, "#404ac3");
  paint.addColorStop(0.26, blue);
  paint.addColorStop(0.52, "#5968e8");
  paint.addColorStop(0.79, "#a3adff");
  paint.addColorStop(1, "#6374fa");
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    ctx.strokeStyle = i === 48 ? "#d3d9ff" : paint;
    ctx.globalAlpha = (0.42 + 0.58 * t) * alpha;
    ctx.lineWidth = 3.5 + 3 * t;
    ctx.beginPath();
    ctx.moveTo(-50, 1110 - 408 * t);
    ctx.bezierCurveTo(228, 1040 - 775 * t, 318, 375 + 1010 * t, 602, 775 + 116 * t);
    ctx.bezierCurveTo(854, 1130 - 669 * t, 915, 1070 - 452 * t, 1140, 596 + 355 * t);
    ctx.stroke();
  }
  ctx.restore();
}

function dial(ctx: Context) {
  ctx.save();
  ctx.translate(540, 956);
  const spokes = 144;
  for (let i = 0; i < spokes; i++) {
    const a = i * 2 * Math.PI / spokes;
    const sweep = (1 + Math.sin(3 * a)) / 2;
    ctx.rotate(2 * Math.PI / spokes);
    ctx.lineWidth = 9;
    ctx.strokeStyle = `hsl(${234 - 7 * sweep}, 85%, ${56 + 19 * sweep}%)`;
    ctx.beginPath();
    ctx.moveTo(306 + sweep * 56, 0);
    ctx.lineTo(400 + 52 * sweep, 65);
    ctx.stroke();
  }
  ctx.restore();
}

function split(ctx: Context) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1080, 0);
  ctx.lineTo(1080, 650);
  ctx.lineTo(0, 786);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 1080, 786);
  // Slanted cuts follow the angle of the two strokes in Laurdo's mark.
  ctx.transform(1, 0, -0.51, 1, 0, 0);
  ctx.fillStyle = black;
  ctx.fillRect(836, 0, 72, 302);
  ctx.fillRect(934, 0, 164, 302);
  ctx.fillStyle = "#a3adff";
  ctx.fillRect(1124, 0, 72, 302);
  ctx.restore();
}

const echoColors = [blue, "#5868e8", "#414dc5", "#303b99", "#232967"];

// Small artwork swatches share the poster's actual linework and palette.
export function drawStyleSample(canvas: HTMLCanvasElement, style: StoryStyle) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(canvas.width / 1080, 0, 0, canvas.height / 432, 0, 0);
  ctx.fillStyle = black;
  ctx.fillRect(0, 0, 1080, 432);
  if (style === "flow") {
    ctx.translate(0, -610);
    ribbon(ctx);
  } else if (style === "dial") {
    ctx.translate(0, -490);
    dial(ctx);
  } else if (style === "split") {
    ctx.scale(1, 0.58);
    split(ctx);
  } else if (style === "wide-flow") {
    ctx.save();
    ctx.translate(-80, -55);
    ctx.scale(1.1, 0.8);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = blue;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.bezierCurveTo(180, 30, 310, 30, 470, 260);
    ctx.bezierCurveTo(600, 450, 710, 420, 860, 145);
    ctx.bezierCurveTo(940, 10, 1020, 60, 1140, 300);
    ctx.stroke();
    ctx.restore();
  } else if (style === "wide-grid") {
    ctx.fillStyle = "#191b27";
    ctx.fillRect(0, 0, 1080, 432);
    echoColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.88 - i * 0.1;
      ctx.fillRect(756 + i * 34, 74 + i * 18, 230 - i * 18, 16);
    });
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = "#393e58";
      ctx.strokeRect(58 + i * 245, 284, 218, 96);
    }
  } else {
    ctx.transform(1, -0.12, 0, 1, 0, 0);
    echoColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 120 + i * 78, 1080, 42);
    });
  }
}

export function drawStory(
  canvas: HTMLCanvasElement, data: StoryData, assets: StoryAssets, style: StoryStyle, solid: boolean, photo?: HTMLImageElement | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the activity image.");
  const landscape = isLandscapeStory(style);
  const width = landscape ? 1920 : 1080;
  const height = landscape ? 1080 : isFeedStory(style) ? 1350 : 1920;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (solid) {
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const left = landscape ? 120 : 80;
  const right = landscape ? 1800 : 1000;
  const center = landscape ? 960 : 540;
  const setType = (px: number, weight: number) => {
    ctx.font = `${weight} ${Math.floor(px)}px ${font}`;
    ctx.letterSpacing = `${px * (weight >= 700 ? -0.045 : 0)}px`;
  };
  const fit = (value: string, size: number, weight: number, width: number) => {
    setType(size, weight);
    const measured = ctx.measureText(value).width;
    if (measured > width) setType(size * width / measured, weight);
  };
  const text = (value: string, x: number, y: number, size: number, weight: number,
    color = white, align: CanvasTextAlign = "left", width = 920) => {
    fit(value, size, weight, width);
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const title = (y: number, size: number, color = white, centered = false) => {
    const x = centered ? center : left;
    const align = centered ? "center" : "left";
    const value = data.title.replace(/\s+/g, " ");
    setType(size, 800);
    if (ctx.measureText(value).width <= 1060) {
      text(value, x, y, size, 800, color, align);
      return;
    }
    // Balance the two lines and keep their type size consistent.
    const words = value.split(" ");
    setType(size * 0.83, 800);
    let lines = [value];
    let widest = ctx.measureText(value).width;
    for (let i = 1; i < words.length; i++) {
      const first = words.slice(0, i).join(" ");
      const last = words.slice(i).join(" ");
      const width = Math.max(ctx.measureText(first).width, ctx.measureText(last).width);
      if (width < widest) {
        lines = [first, last];
        widest = width;
      }
    }
    const px = size * Math.max(0.65, 0.83 * Math.min(1, 916 / widest));
    lines.forEach((content, i) => {
      const chars = Array.from(content);
      setType(px, 800);
      if (ctx.measureText(content).width > 920) {
        while (chars.length && ctx.measureText(chars.join("") + "…").width > 916) chars.pop();
      }
      const visible = chars.join("");
      text(visible === content ? content : visible.trimEnd() + "…", x, y + (lines[1] ? i - 0.5 : 0) * px * 1.1, px, 800, color, align);
    });
  };
  const brand = (x: number, y: number, centered = false) => {
    setType(64, 900);
    const gap = assets.logo ? 80 : 0;
    const start = centered ? x - (ctx.measureText("laurdo").width + gap) / 2 : x;
    if (assets.logo) ctx.drawImage(assets.logo, start, y - 35, 66, 66);
    text("laurdo", start + gap, y, 64, 900);
  };
  const rule = (y: number) => {
    ctx.fillStyle = "rgba(255,255,255,.3)";
    ctx.fillRect(left, y, 920, 3);
  };
  const sport = (x: number, y: number, size: number) => {
    if (assets.sport) ctx.drawImage(assets.sport, x, y - size / 2, size, size);
  };
  const summary = (main: StoryData["primary"], y: number) => {
    const others = data.stats.filter(stat => stat !== main);
    if (!others.length) return;
    const width = 920 / others.length;
    others.forEach(({ label, value }, i) => {
      const align = others.length === 1 ? "center" : i === 0 ? "left" : i === others.length - 1 ? "right" : "center";
      const x = align === "center" ? center : align === "left" ? left : right;
      text(value, x, y, 79, 800, white, align, width - 38);
      text(label, x, y + 83, 40, 500, muted, align, width - 38);
    });
  };

  const panel = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const polygon = (points: [number, number][], color: string) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const photoBackground = () => {
    panel(0, 0, width, height, "#20232e");
    if (photo?.naturalWidth && photo.naturalHeight) {
      const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
      const w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
      ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
    } else {
      ctx.save();
      ctx.strokeStyle = "#292d3a";
      ctx.lineWidth = 42;
      for (let x = -height; x < width + height; x += 110) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - height, height); ctx.stroke();
      }
      ctx.restore();
    }
    const fade = ctx.createLinearGradient(0, height * .35, 0, height);
    fade.addColorStop(0, "rgba(16,17,20,0)");
    fade.addColorStop(1, "rgba(16,17,20,.96)");
    ctx.fillStyle = fade; ctx.fillRect(0, 0, width, height);
  };
  const statRows = (x: number, y: number, w: number, dark = false) => {
    const step = Math.min(150, 650 / data.stats.length);
    data.stats.forEach((stat, i) => {
      const row = y + i * step;
      if (i) panel(x, row - step / 2, w, 2, dark ? "#c9cbd3" : "#343641");
      text(stat.label, x, row, 42, 500, dark ? "#555866" : muted, "left", w * .48);
      text(stat.value, x + w, row, 78, 800, dark ? black : white, "right", w * .5);
    });
  };
  const ticket = (x: number, y: number, w: number, h: number) => {
    panel(x, y, w, h, "#f0f0f3");
    ctx.fillStyle = "#404bc4";
    [x, x + w].forEach(cx => {
      ctx.beginPath(); ctx.arc(cx, y + h * .72, 24, 0, Math.PI * 2); ctx.fill();
    });
  };
  const exerciseRows = (x: number, y: number, w: number, maxHeight: number, light = false) => {
    const rows = data.exercises;
    const step = Math.min(115, maxHeight / Math.max(1, rows.length));
    rows.forEach((exercise, i) => {
      const row = y + i * step;
      if (i) panel(x, row - step * .48, w, 2, light ? "#c9cbd3" : "#343641");
      text(exercise.name, x + 12, row - step * .12, 43, 700, light ? black : white, "left", w * .66);
      text(exercise.detail, x + 12, row + step * .24, 29, 500, light ? "#555866" : muted, "left", w * .65);
    });
  };
  if (isFeedStory(style)) {
    if (style === "feed-split") {
      polygon([[0, 0], [width, 0], [width, 500], [0, 600]], blue);
      ctx.save(); ctx.scale(1, .65); split(ctx); ctx.restore();
      text(data.day.toUpperCase(), left, 130, 36, 700, black);
      text(data.title, left, 330, 115, 900, black, "left", 900);
      statRows(left, 715, 920);
      brand(left, 1250); sport(920, 1250, 60);
    } else if (style === "feed-showed") {
      panel(0, 0, width, 720, blue);
      brand(left, 105);
      text(data.day.toUpperCase(), right, 105, 32, 700, black, "right", 390);
      text("SHOWED", left, 335, 170, 900, black);
      text("UP.", left, 515, 170, 900, black);
      text(data.title, left, 840, 95, 800);
      rule(960);
      data.stats.forEach((s, i, list) => {
        const x = left + i * 920 / list.length;
        text(s.value, x, 1080, 72, 800, white, "left", 920 / list.length - 20);
        text(s.label, x, 1160, 36, 500, muted);
      });
    } else if (style === "feed-list") {
      brand(left, 105);
      text(data.day, right, 105, 32, 600, muted, "right");
      text(data.title, left, 255, 100, 800);
      exerciseRows(left, 410, 920, 700);
      panel(left, 1120, 920, 160, "#404bc4");
      data.stats.forEach((s, i, list) => {
        const x = left + (i + .5) * 920 / list.length;
        text(s.value, x, 1170, 55, 800, white, "center", 920 / list.length - 12);
        text(s.label, x, 1230, 28, 500, white, "center");
      });
    } else {
      brand(left, 105);
      text(data.day, right, 105, 32, 600, muted, "right");
      text(data.title, left, 255, 100, 800);
      text(data.primary.label.toUpperCase(), center, 475, 44, 700, blue, "center");
      ctx.textAlign = "center"; setType(250, 900);
      ctx.strokeStyle = black; ctx.lineWidth = 7;
      for (let i = 5; i >= 0; i--) {
        ctx.fillStyle = echoColors[Math.min(4, i)];
        ctx.strokeText(data.primary.value, center + i * 7, 690 + i * 25, 920);
        ctx.fillText(data.primary.value, center + i * 7, 690 + i * 25, 920);
      }
      rule(1030);
      summary(data.primary, 1130);
    }
    return;
  }
  if (style === "stack" || style === "wide-stack") {
    brand(left, landscape ? 115 : 210);
    text(data.day, right, landscape ? 115 : 215, 38, 600, muted, "right");
    if (landscape) {
      text(data.title, left, 280, 100, 800, white, "left", 850);
      text(data.primary.label.toUpperCase(), 1280, 275, 36, 700, blue, "center", 600);
    } else {
      title(430, 110);
      text(data.primary.label.toUpperCase(), center, 690, 52, 700, blue, "center");
    }
    const x = landscape ? 1280 : center, y = landscape ? 530 : 975;
    ctx.textAlign = "center"; setType(landscape ? 230 : 340, 900);
    ctx.strokeStyle = black; ctx.lineWidth = 8;
    for (let i = 5; i >= 0; i--) {
      ctx.fillStyle = echoColors[Math.min(4, i)];
      ctx.strokeText(data.primary.value, x + i * 10, y + i * 34, landscape ? 760 : 920);
      ctx.fillText(data.primary.value, x + i * 10, y + i * 34, landscape ? 760 : 920);
    }
    if (landscape) {
      data.stats.filter(s => s !== data.primary).slice(0, 3).forEach((s, i) => {
        text(s.value, left + i * 350, 770, 64, 800, white, "left", 320);
        text(s.label, left + i * 350, 840, 30, 500, muted);
      });
    } else { rule(1450); summary(data.primary, 1560); }
    return;
  }
  if (style === "wide-split") {
    polygon([[0, 0], [1000, 0], [860, height], [0, height]], blue);
    text(data.day.toUpperCase(), left, 170, 38, 700, black, "left", 700);
    text(data.title, left, 430, 110, 900, black, "left", 710);
    brand(left, 970);
    statRows(1080, 310, 700);
    return;
  }
  if (style === "showed" || style === "wide-showed") {
    if (landscape) {
      polygon([[0, 0], [960, 0], [850, height], [0, height]], blue);
      text("SHOWED UP.", left, 520, 160, 900, black, "left", 710);
      text(data.day.toUpperCase(), left, 960, 34, 700, black);
      text(data.title, 1030, 250, 86, 800, white, "left", 760);
      data.stats.slice(0, 3).forEach((s, i) => {
        text(s.value, 1030 + (i % 2) * 360, 510 + Math.floor(i / 2) * 220, 82, 800, white, "left", 330);
        text(s.label, 1030 + (i % 2) * 360, 582 + Math.floor(i / 2) * 220, 35, 500, muted);
      });
    } else {
      panel(0, 0, width, 1020, blue);
      brand(left, 170);
      text(data.day.toUpperCase(), right, 170, 34, 700, black, "right", 390);
      text("SHOWED", left, 500, 190, 900, black);
      text("UP.", left, 695, 190, 900, black);
      text(data.title, left, 1170, 94, 800);
      rule(1350);
      data.stats.forEach((s, i) => {
        const x = left + i * 920 / data.stats.length;
        text(s.value, x, 1500, 75, 800, white, "left", 920 / data.stats.length - 20);
        text(s.label, x, 1580, 38, 500, muted);
      });
    }
    return;
  }
  if (style === "photo" || style === "wide-photo") {
    photoBackground();
    brand(left, 135);
    const y = landscape ? 735 : 1310;
    text(data.day.toUpperCase(), left, y, 38, 700, blue);
    text(data.title, left, y + 115, landscape ? 96 : 112, 800, white, "left", width - left * 2);
    data.stats.slice(0, 4).forEach((s, i, list) => {
      const x = left + i * (width - left * 2) / list.length;
      text(s.value, x, y + 300, 72, 800, white, "left", (width - left * 2) / list.length - 15);
      text(s.label, x, y + 370, 34, 500, muted);
    });
    return;
  }
  if (style === "ticket" || style === "wide-ticket") {
    panel(0, 0, width, height, "#404bc4");
    brand(left, 125);
    const x = landscape ? 85 : 65, y = landscape ? 215 : 260;
    const w = landscape ? 1200 : 950, h = landscape ? 770 : 1510;
    ticket(x, y, w, h);
    text(data.day.toUpperCase(), x + 55, y + 85, 36, 700, "#404bc4", "left", w - 110);
    text(data.title, x + 55, y + 200, 82, 900, black, "left", w - 110);
    const listHeight = h * .45;
    exerciseRows(x + 50, y + 330, w - 100, listHeight, true);
    const bottom = y + h - 135;
    for (let i = 0; i < 80; i++) {
      if (i % 4 !== 1) panel(x + 65 + i * (w - 130) / 80, bottom, i % 3 === 0 ? 5 : 2, 55, black);
    }
    text("LOGGED WITH LAURDO", x + w / 2, bottom + 85, 24, 700, black, "center", w - 100);
    if (landscape) {
      data.stats.slice(0, 3).forEach((s, i) => {
        text(s.value, 1400, 340 + i * 200, 80, 800, white, "left", 440);
        text(s.label, 1400, 415 + i * 200, 36, 500, white);
      });
    }
    return;
  }
  if (style === "poster") {
    split(ctx);
    brand(left, 135);
    text(data.day.toUpperCase(), right, 135, 34, 700, black, "right", 390);
    text(data.title.toUpperCase(), left, 440, 170, 900, black, "left", 920);
    data.stats.forEach((s, i) => {
      const x = left + i * 920 / data.stats.length;
      text(s.value, x, 1120, 78, 800, white, "left", 920 / data.stats.length - 20);
      text(s.label, x, 1200, 38, 500, muted);
    });
    rule(1330);
    text(data.exercises.map(e => e.name).join(" · "), left, 1440, 42, 600, blue);
    text("Logged with Laurdo", left, 1740, 36, 500, muted);
    return;
  }
  if (style === "tiles" || style === "wide-bars") {
    brand(left, 135);
    text(data.day, right, 135, 34, 600, muted, "right");
    text(style === "tiles" ? `${data.primary.value} ${data.primary.label}.` : `${data.primary.value} ${data.primary.label}.`, left, 315, 95, 900, white, "left", width - left * 2);
    text("All done.", left, 420, 80, 800, blue);
    const count = Math.min(24, Math.max(1, Number(data.primary.value) || 1));
    const columns = style === "tiles" ? 3 : count;
    const rows = Math.ceil(count / columns);
    const areaW = width - left * 2, areaH = style === "tiles" ? 780 : 380;
    for (let i = 0; i < count; i++) {
      const col = i % columns, row = Math.floor(i / columns);
      const cw = areaW / columns, ch = areaH / rows;
      const h = style === "wide-bars" ? ch * (.45 + .55 * (i + 1) / count) : ch - 12;
      const x = left + col * cw, y = 560 + row * ch + ch - h;
      panel(x + 3, y, Math.max(2, cw - 8), h, echoColors[Math.max(0, 3 - Math.floor(i * 4 / count))]);
      if (cw > 38 && h > 50) text(String(i + 1), x + cw / 2, y + h / 2, Math.min(52, cw * .55), 700, white, "center", cw - 8);
    }
    const y = style === "tiles" ? 1480 : 1040;
    text(data.title, left, y, 64, 800, white, "left", width - left * 2);
    if (style === "tiles") summary(data.primary, 1650);
    return;
  }
  if (style === "list") {
    brand(left, 135);
    text(data.title, left, 300, 110, 800);
    exerciseRows(left, 470, 920, 1050);
    panel(left, 1580, 920, 230, "#404bc4");
    data.stats.slice(0, 4).forEach((s, i, list) => {
      const x = left + (i + .5) * 920 / list.length;
      text(s.value, x, 1660, 68, 800, white, "center", 920 / list.length - 20);
      text(s.label, x, 1730, 34, 600, white, "center");
    });
    return;
  }

  if (landscape) {
    const main = data.primary;
    const others = data.stats.filter((stat) => stat !== main);
    brand(left, 125);
    text(data.day, right, 125, 38, 600, muted, "right");
    text(data.title.replace(/\s+/g, " "), left, 280, 105, 800, white, "left", 1660);

    if (style === "wide-flow") {
      ctx.save();
      ctx.translate(700, 290);
      ctx.scale(1.12, 0.48);
      ribbon(ctx, 0.42);
      ctx.restore();

      sport(left, 490, 56);
      text(main.label.toUpperCase(), 198, 490, 35, 700, blue);
      text(main.value, left, 670, 154, 900, white, "left", 690);
      others.slice(0, 3).forEach((stat, index) => {
        const column = index % 2;
        const row = Math.floor(index / 2);
        const x = 990 + column * 390;
        const y = 555 + row * 225;
        text(stat.value, x, y, 62, 800, white, "left", 340);
        text(stat.label.toUpperCase(), x, y + 65, 27, 600, muted, "left", 340);
      });
      ctx.fillStyle = "rgba(255,255,255,.24)";
      ctx.fillRect(left, 875, right - left, 2);
      brand(left, 964);
      text("TRAINING LOG", right, 964, 24, 600, muted, "right");
    } else {
      // Echo stripes frame the title, leaving the data area calm and easy to scan.
      ctx.save();
      ctx.globalAlpha = 0.9;
      echoColors.forEach((color, index) => {
        ctx.fillStyle = color;
        ctx.fillRect(1490 + index * 40, 215 + index * 28, 300 - index * 24, 12);
      });
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,.22)";
      ctx.fillRect(left, 395, right - left, 2);
      const columns = Math.max(1, data.stats.length);
      const cellWidth = (right - left) / columns;
      data.stats.forEach((stat, index) => {
        const x = left + index * cellWidth;
        if (index > 0) {
          ctx.fillStyle = "rgba(255,255,255,.2)";
          ctx.fillRect(x, 470, 2, 390);
        }
        text(stat.label.toUpperCase(), x + 28, 520, 28, 600, muted, "left", cellWidth - 56);
        text(stat.value, x + 28, 650, stat === main ? 79 : 67, 800, stat === main ? blue : white, "left", cellWidth - 56);
        if (stat === main) sport(x + 28, 770, 50);
      });
      brand(left, 964);
      text(data.day, right, 964, 30, 500, muted, "right");
    }
    return;
  }

  if (style === "flow") {
    const main = data.primary;
    brand(left, 213);
    text(data.day, right, 216, 39, 600, muted, "right");
    title(432, 118);
    ribbon(ctx);
    const base = data.stats.length === 1 ? 1350 : 1260;
    sport(left, base - 104, 58);
    text(main.label.toUpperCase(), assets.sport ? 158 : left, base - 104, 41, 700, blue);
    text(main.value, left - 6, base + 50, 206, 900);
    if (data.stats.length > 1) rule(1466);
    summary(main, 1576);
  } else if (style === "dial") {
    const main = data.duration ?? data.primary;
    text(data.day.toUpperCase(), center, 234, 38, 600, muted, "center");
    title(378, 92, white, true);
    dial(ctx);
    sport(491, 796, 98);
    text(main.value, center, 958, 146, 900, white, "center", 550);
    text(main.label.toUpperCase(), center, 1086, 40, 600, muted, "center");
    summary(main, 1491);
    brand(center, 1718, true);
  } else if (style === "split") {
    split(ctx);
    text(data.day.toUpperCase(), left, 224, 42, 700, black);
    title(492, 134, black);
    const step = Math.min(227, 736 / data.stats.length);
    data.stats.forEach(({ label, value }, i) => {
      const y = 1190 + (i - (data.stats.length - 1) / 2) * step;
      if (i) rule(y - step / 2);
      text(label, left, y, 48, 500, muted);
      text(value, right, y, 101, 800, white, "right", 596);
    });
    brand(left, 1704);
    sport(924, 1704, 76);
  } else {
    const main = data.primary;
    brand(left, 214);
    sport(926, 214, 74);
    title(415, 105);
    text(data.day, left, 576, 42, 500, muted);
    ctx.save();
    ctx.translate(center, 925);
    ctx.rotate(-0.12);
    text(main.label.toUpperCase(), 0, -170, 44, 700, blue, "center");
    fit(main.value, 314, 900, 926);
    ctx.lineWidth = 8;
    ctx.strokeStyle = black;
    for (let i = echoColors.length - 1; i >= 0; i--) {
      ctx.fillStyle = echoColors[i];
      ctx.strokeText(main.value, 0, (i + 1) * 42);
      ctx.fillText(main.value, 0, (i + 1) * 42);
    }
    ctx.fillStyle = white;
    ctx.strokeText(main.value, 0, 0);
    ctx.fillText(main.value, 0, 0);
    ctx.restore();
    if (data.stats.length > 1) rule(1438);
    summary(main, 1555);
  }
}
