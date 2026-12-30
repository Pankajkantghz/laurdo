type Point = [number, number];
const sides = [-1, 1];
const blue = "var(--action)";
const water = "#579adb";
const equipment = "#8891a9";
const tau = 2 * Math.PI;
const { cos, sin } = Math;

function segment([x, y]: Point, angle: number, length: number): Point {
  return [x + length * sin(angle), y + length * cos(angle)];
}

// Solve the intermediate joint from a hand or foot position.
function joint([x, y]: Point, [u, v]: Point, length: number, bend: number): Point {
  const dx = u - x, dy = v - y;
  const distance = Math.max(0.01, Math.hypot(dx, dy));
  const offset = bend * Math.sqrt(Math.max(0, length ** 2 - distance ** 2 / 4)) / distance;
  return [(x + u) / 2 + dy * offset, (y + v) / 2 - dx * offset];
}

function limb(points: Point[], width = 6, color = "currentColor") {
  return <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth={width} />;
}

function surface(y: number) {
  return <g>
    <rect y={y} width="180" height={180 - y} fill={water} opacity=".14" />
    {Array.from({ length: 10 }, (_, i) =>
      <path key={i} d={`M${i * 18} ${y}q4 -4 9 0t9 0`} fill="none" stroke={water} strokeWidth="2" />)}
  </g>;
}

function torso(hip: Point, shoulder: Point, head: Point) {
  return <>
    {limb([hip, shoulder], 17, blue)}
    <circle cx={head[0]} cy={head[1]} r="9" fill="currentColor" />
  </>;
}

function stride(name: string, t: number) {
  const uphill = name === "hill sprints";
  const hiking = name === "hiking";
  const pack = hiking || name === "rucking";
  const walking = pack || name === "walking, outdoor";
  const aqua = name === "aqua jogging";
  const treadmill = name === "assault runner";
  const shuttle = name === "shuttle runs";
  const angle = shuttle ? 4 * t : t;
  const turn = shuttle ? Math.abs(cos(t)) ** 20 : 0;
  const lean = (walking || aqua ? 3 : 10) + turn * 17;
  const hip: Point = [85, 99 + 17 * turn - 4 * sin(angle) ** 2];
  const shoulder: Point = [85 + lean, hip[1] - 35 + 15 * turn];
  return <>
    {shuttle && [21, 159].map(x => <path key={x} d={`M${x - 6} 151l6 -15 6 15Z`} fill="#ed8c43" />)}
    <g transform={shuttle ? `translate(${90 - 49 * cos(t)} 25) scale(${sin(t) < 0 ? -0.83 : 0.83} .83) translate(-85 0)` : undefined}>
      <g transform={`rotate(${uphill ? -14 : hiking ? -8 : 0} 85 150)`}>
        {!aqua && <path d={treadmill ? "M22 142Q85 163 157 141" : "M13 151H157"} stroke={equipment} strokeWidth={treadmill ? 7 : 2} fill="none" />}
        {treadmill && limb([[149, 143], [157, 67], [127, 67]], 5, equipment)}
        {pack && <rect x="61" y="61" width="19" height="35" rx="5" fill={equipment} />}
        {torso(hip, shoulder, [shoulder[0] + lean * .45, shoulder[1] - 17 + turn * 13])}
        {sides.map(side => {
          const swing = side * cos(angle) * (1 - turn);
          const lift = Math.max(0, side * sin(angle));
          const foot: Point = [85 + swing * (walking ? 18 : 23) - turn * side * 16,
            146 - lift * (walking ? 9 : 30) - (aqua ? 9 : 0)];
          const knee = joint(hip, foot, 26, 1);
          const elbow = segment(shoulder, -swing * .82, 21);
          const hand = segment(elbow, (walking ? .45 : 1.35) - swing * .85, 21);
          return <g key={side} opacity={side < 0 ? .48 : 1}>
            {limb([hip, knee, foot, [foot[0] + 9, foot[1]]], 7)}
            {limb([shoulder, elbow, hand])}
            {hiking && limb([hand, [hand[0] - 12, 149]], 2, equipment)}
          </g>;
        })}
      </g>
    </g>
    {aqua && surface(57)}
  </>;
}

function swimming(name: string, t: number) {
  const board = name === "kickboard swimming";
  const breast = name === "swimming, breaststroke";
  const butterfly = name === "swimming, butterfly";
  const back = name === "swimming, backstroke";
  const hip: Point = [78, 95 + (butterfly ? sin(2 * t) * 5 : 0)];
  const shoulder: Point = [111, 91 - (breast || butterfly ? 9 * sin(t) : 0)];
  const recovery = (1 - cos(t)) / 2;
  return <>
    {torso(hip, shoulder, [126, shoulder[1] - (back || board ? 5 : 1)])}
    {sides.map(side => {
      const stroke = butterfly ? t : t + (side < 0 ? Math.PI : 0);
      const kick = breast ? 0 : butterfly ? sin(2 * t - 1) : side * sin(3 * t);
      const knee: Point = [51, hip[1] + (breast ? 15 * recovery : 4 * kick)];
      const foot: Point = [24 + (breast ? 17 * recovery : 0), 96 + (breast ? -11 * recovery : 12 * kick)];
      const reach = back ? -stroke : stroke;
      const hand: Point = board ? [154, 90] : breast ? [159 - 43 * recovery, shoulder[1] + 12 * recovery]
        : [111 + 48 * cos(reach), shoulder[1] + 45 * sin(reach)];
      const elbow = joint(shoulder, hand, 24, sin(reach) < 0 || breast ? -1 : 1);
      return <g key={side} opacity={side < 0 ? .45 : 1}>
        {limb([hip, knee, foot, [foot[0] - 9, foot[1] + kick * 2]], 7)}
        {limb([shoulder, elbow, hand])}
      </g>;
    })}
    {board && limb([[141, 93], [173, 93]], 7, blue)}
    {surface(89)}
  </>;
}

function bike(t: number) {
  const hip: Point = [66, 87], shoulder: Point = [81, 54];
  return <>
    {limb([[30, 151], [157, 151]], 4, equipment)}
    {limb([[48, 150], [65, 94], [80, 124], [134, 120]], 5, equipment)}
    {limb([[51, 94], [76, 94]], 6, equipment)}
    <circle cx="134" cy="120" r="29" stroke={equipment} strokeWidth="5" fill="none" />
    {Array.from({ length: 8 }, (_, i) => <g key={i}>
      {limb([[134, 120], segment([134, 120], i * tau / 8 - 2 * t, 25)], 3, equipment)}
    </g>)}
    {torso(hip, shoulder, [88, 37])}
    {sides.map(side => {
      const foot: Point = [80 + side * 14 * cos(t), 124 + side * 14 * sin(t)];
      const handle: Point = [118 - side * 10 * cos(t), 61];
      return <g key={side} opacity={side < 0 ? .5 : 1}>
        {limb([[80, 124], foot], 4, equipment)}
        {limb([[117, 118], handle], 4, equipment)}
        {limb([hip, joint(hip, foot, 27, 1), foot, [foot[0] + 9, foot[1]]], 7)}
        {limb([shoulder, joint(shoulder, handle, 24, -1), handle])}
      </g>;
    })}
  </>;
}

function rowing(t: number) {
  const drive = (1 - cos(t)) / 2;
  const hip: Point = [94 - 36 * drive, 113];
  const shoulder: Point = [hip[0] + 12 - 21 * drive, 78];
  const grip: Point = [151 - 82 * drive, 88 + 6 * drive];
  return <>
    {surface(132)}
    <path d="M6 117H174L157 134H27Z" fill={equipment} />
    {torso(hip, shoulder, [shoulder[0], 61])}
    {limb([hip, joint(hip, [126, 113], 35, 1), [126, 113]], 7)}
    {limb([grip, [106, 116], [61 + 82 * drive, 144 - 18 * Math.max(0, -sin(t))]], 4, equipment)}
    {limb([shoulder, joint(shoulder, grip, 24, -1), grip])}
  </>;
}

function kettlebell(name: string, t: number) {
  const extension = name === "kettlebell overhead triceps extension";
  const combined = name === "kettlebell halo with overhead extension";
  const angle = combined ? Math.min(Math.PI, t * 1.5) + Math.max(0, t * 1.5 - tau) : t;
  const press = extension ? (1 + cos(t)) / 2 :
    combined && t > tau / 3 && t < 2 * tau / 3 ? (1 - cos(3 * t)) / 2 : 0;
  const x = extension ? 90 : 90 + 28 * sin(angle);
  const y = (extension ? 51 : 63 + 14 * cos(angle)) - 30 * press;
  const behind = extension || cos(angle) < 0;
  const weight = <g transform={`translate(${x} ${y}) rotate(${extension ? 180 : angle * 180 / Math.PI})`}>
    <rect x="-7" y="-8" width="14" height="13" rx="4" stroke={equipment} strokeWidth="4" fill="none" />
    <circle cy="-10" r="9" fill={equipment} />
  </g>;
  return <>
    {limb([[43, 165], [137, 165]], 2, equipment)}
    {limb([[73, 160], [81, 109], [99, 109], [107, 160]], 8)}
    {torso([90, 107], [90, 75], [90, 56])}
    {sides.map(side => {
      const shoulder: Point = [90 + side * 10, 75];
      const hand: Point = [x + side * 6, y];
      const raise = extension ? 1 : (1 - cos(angle)) / 2;
      const elbow: Point = [
        90 + side * (19 - 6 * raise) + (x - 90) * .55,
        94 - 47 * raise,
      ];
      return <g key={side}>{limb([shoulder, elbow, hand])}</g>;
    })}
    {weight}
    {behind && <circle cx="90" cy="56" r="10" fill="currentColor" />}
  </>;
}

const scenes = new Map<string, (name: string, angle: number) => React.ReactNode>();
for (const name of ["aqua jogging", "assault runner", "hiking", "hill sprints", "rucking", "shuttle runs", "sprints", "walking, outdoor"]) scenes.set(name, stride);
for (const name of ["kickboard swimming", "swimming, backstroke", "swimming, breaststroke", "swimming, butterfly", "swimming, freestyle"]) scenes.set(name, swimming);
for (const name of ["kettlebell halo", "kettlebell halo with overhead extension", "kettlebell overhead triceps extension"]) scenes.set(name, kettlebell);
scenes.set("fan bike", (_, angle) => bike(angle));
scenes.set("rowing, on water", (_, angle) => rowing(angle));

export function movementScene(name: string) {
  return scenes.get(name);
}
