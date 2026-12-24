import { activityLabel } from "../../lib/activity-types";

type SetData = { reps: number; weight?: number | string | null };
type Exercise = SetData & {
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
  { id: "wide-flow", name: "Wide Flow", orientation: "landscape" },
  { id: "wide-grid", name: "Wide Grid", orientation: "landscape" },
] as const;
export type StoryStyle = typeof storyStyles[number]["id"];
export const isLandscapeStory = (style: StoryStyle) => style === "wide-flow" || style === "wide-grid";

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

  return {
    sport,
    title: activity.title.trim() || activityLabel(sport),
    day: date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }),
    stats: stats.map(stat => ({ ...stat, label: translate(stat.label) })),
    primary: (() => { const stat = stats.find(item => item.label === "Distance" || item.label === "Sets") ?? stats[0]; return { ...stat, label: translate(stat.label) }; })(),
    duration: (() => { const stat = stats.find(item => item.label === "Time"); return stat ? { ...stat, label: translate(stat.label) } : undefined; })(),
  };
}

const loadImage = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});

export async function storyAssets(icon: SVGSVGElement) {
  const svg = new XMLSerializer().serializeToString(icon).replaceAll("currentColor", "#ff641a");
  const [logo, sport] = await Promise.all([
    loadImage("/favicon.svg?v=3"),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
  ]);
  return { logo, sport };
}

type StoryData = ReturnType<typeof storyData>;
type StoryAssets = Awaited<ReturnType<typeof storyAssets>>;

type Context = CanvasRenderingContext2D;
const orange = "#ff641a";
const white = "#fffaf4";
const black = "#0a0a0b";
const muted = "#cbc9c7";
const font = 'Inter, system-ui, -apple-system, "Segoe UI", "Liberation Sans", sans-serif';

// The two edges trade places across the canvas, twisting the strands into a ribbon.
function ribbon(ctx: Context, alpha = 1) {
  ctx.save();
  const paint = ctx.createLinearGradient(0, 0, 1080, 0);
  paint.addColorStop(0, "#ef3910");
  paint.addColorStop(0.26, "#ff8835");
  paint.addColorStop(0.52, "#ff3900");
  paint.addColorStop(0.79, "#ffac47");
  paint.addColorStop(1, "#ff4812");
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    ctx.strokeStyle = i === 48 ? "#ffdfaa" : paint;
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
    ctx.strokeStyle = `hsl(${9 + 24 * sweep}, 100%, ${46 + 20 * sweep}%)`;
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
  ctx.fillStyle = orange;
  ctx.fillRect(0, 0, 1080, 786);
  // Slanted cuts follow the angle of the two strokes in Laurdo's mark.
  ctx.transform(1, 0, -0.51, 1, 0, 0);
  ctx.fillStyle = black;
  ctx.fillRect(836, 0, 72, 302);
  ctx.fillRect(934, 0, 164, 302);
  ctx.fillStyle = "#ff9d54";
  ctx.fillRect(1124, 0, 72, 302);
  ctx.restore();
}

const echoColors = ["#ff7730", "#ff5915", "#f3440d", "#be300c", "#822009"];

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
    ctx.strokeStyle = "#ff6a22";
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.bezierCurveTo(180, 30, 310, 30, 470, 260);
    ctx.bezierCurveTo(600, 450, 710, 420, 860, 145);
    ctx.bezierCurveTo(940, 10, 1020, 60, 1140, 300);
    ctx.stroke();
    ctx.restore();
  } else if (style === "wide-grid") {
    ctx.fillStyle = "#171514";
    ctx.fillRect(0, 0, 1080, 432);
    echoColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.88 - i * 0.1;
      ctx.fillRect(756 + i * 34, 74 + i * 18, 230 - i * 18, 16);
    });
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = "#393431";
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
  canvas: HTMLCanvasElement, data: StoryData, assets: StoryAssets, style: StoryStyle, solid: boolean,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the activity image.");
  const landscape = isLandscapeStory(style);
  const width = landscape ? 1920 : 1080;
  const height = landscape ? 1080 : 1920;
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
      text(main.label.toUpperCase(), 198, 490, 35, 700, orange);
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
        text(stat.value, x + 28, 650, stat === main ? 79 : 67, 800, stat === main ? orange : white, "left", cellWidth - 56);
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
    text(main.label.toUpperCase(), assets.sport ? 158 : left, base - 104, 41, 700, orange);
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
    text(main.label.toUpperCase(), 0, -170, 44, 700, orange, "center");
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
