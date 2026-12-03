import { useEffect, useState, type ReactNode } from "react";

type Point = { date?: string; label: string; value: number };
export const BarChart = ({
  points,
  label,
  unit,
  onSelect,
  selectedIndex: controlledIndex,
  renderDetail,
  detailOnClickOnly = false,
  height = 250,
}: {
  points: Point[];
  label: string;
  unit: string;
  onSelect?: (index: number) => void;
  selectedIndex?: number | null;
  renderDetail?: (index: number) => ReactNode;
  detailOnClickOnly?: boolean;
  height?: number;
}) => {
  const [active, setActive] = useState<number | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const pointKeys = points.map((point) => point.label).join("|");
  useEffect(() => {
    setActive(null);
  }, [pointKeys, controlledIndex]);
  const selectedIndex =
    controlledIndex === undefined
      ? points.findIndex((point) => point.label === selectedLabel)
      : (controlledIndex ?? -1);
  const highlighted = active ?? (selectedIndex >= 0 ? selectedIndex : null);
  const detailIndex = detailOnClickOnly
    ? selectedIndex >= 0
      ? selectedIndex
      : null
    : highlighted;
  const width = 640,
    left = 55,
    right = 16,
    top = 28,
    bottom = 48;
  const max = Math.max(1, ...points.map((point) => point.value)) * 1.1;
  const plotWidth = width - left - right;
  const slot = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.min(28, slot * 0.65);
  const baseline = height - bottom;
  const y = (value: number) => baseline - (value / max) * (baseline - top);
  const current = detailOnClickOnly
    ? detailIndex == null
      ? undefined
      : points[detailIndex]
    : highlighted == null
      ? points[points.length - 1]
      : points[highlighted];
  return (
    <div className="trend-chart nutrition-bar-chart flex flex-1 flex-col pt-0">
      {(!detailOnClickOnly || current) && (
        <div
          className="trend-chart-readout mb-2 flex items-baseline justify-between gap-3 text-xs text-muted"
          aria-live="polite"
        >
          <span>{current?.label ?? "No history yet"}</span>
          <strong>
            {current
              ? current.value.toLocaleString(undefined, {
                  maximumFractionDigits: 1,
                })
              : "—"}{" "}
            <small>{unit}</small>
          </strong>
        </div>
      )}
      <div className="bar-chart-plot relative flex flex-1 items-center">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full"
          role="group"
          aria-label={label}
        >
          <line
            x1={left}
            x2={left}
            y1={top}
            y2={baseline}
            stroke="var(--line)"
          />
          <line
            x1={left}
            x2={width - right}
            y1={baseline}
            y2={baseline}
            stroke="var(--subtle)"
          />
          <text x={left} y="14" fill="var(--subtle)" fontSize="11">
            {unit}
          </text>
          <text
            x={(left + width - right) / 2}
            y={height - 4}
            textAnchor="middle"
            fill="var(--subtle)"
            fontSize="11"
          >
            Date
          </text>
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <line
                x1={left}
                x2={width - right}
                y1={y((max * tick) / 4)}
                y2={y((max * tick) / 4)}
                stroke="var(--line)"
                opacity=".7"
              />
              <text
                x={left - 9}
                y={y((max * tick) / 4) + 4}
                textAnchor="end"
                fill="var(--subtle)"
                fontSize="10"
              >
                {((max * tick) / 4).toLocaleString(undefined, {
                  maximumFractionDigits: max < 10 ? 1 : 0,
                })}
              </text>
            </g>
          ))}
          {points.map((point, index) => (
            <g
              key={`${point.label}-${index}`}
              tabIndex={0}
              role="button"
              aria-pressed={selectedIndex === index}
              aria-label={`${point.label}: ${point.value} ${unit}`}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
              onClick={() => {
                setSelectedLabel(point.label);
                setActive(index);
                onSelect?.(index);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedLabel(point.label);
                  setActive(index);
                  onSelect?.(index);
                }
              }}
            >
              <rect
                x={left + index * slot}
                y={top}
                width={slot}
                height={baseline - top}
                fill="transparent"
              />
              <rect
                x={left + index * slot + (slot - barWidth) / 2}
                y={y(point.value)}
                width={barWidth}
                height={Math.max(0, baseline - y(point.value))}
                rx="3"
                fill="var(--accent)"
                opacity={
                  highlighted == null || highlighted === index ? 0.9 : 0.35
                }
                pointerEvents="none"
              />
              <title>
                {point.label}: {point.value} {unit}
              </title>
            </g>
          ))}
          {points.length > 0 ? (
            [
              ...new Set(
                Array.from({ length: Math.min(5, points.length) }, (_, index) =>
                  Math.round(
                    (index / Math.max(1, Math.min(5, points.length) - 1)) *
                      (points.length - 1),
                  ),
                ),
              ),
            ].map((index, tick, ticks) => (
              <text
                key={index}
                x={left + (index + 0.5) * slot}
                y={height - 26}
                textAnchor={
                  tick === 0
                    ? "start"
                    : tick === ticks.length - 1
                      ? "end"
                      : "middle"
                }
                fill="var(--subtle)"
                fontSize="11"
              >
                {points[index].date
                  ? new Date(
                      `${points[index].date}T12:00:00`,
                    ).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })
                  : points[index].label}
              </text>
            ))
          ) : (
            <text
              x="340"
              y="120"
              textAnchor="middle"
              fill="var(--subtle)"
              fontSize="13"
            >
              No earlier days to show
            </text>
          )}
        </svg>
        {renderDetail && detailIndex != null && points[detailIndex] && (
          <div
            className="pointer-events-none absolute top-2 z-2 w-[min(240px,100%)] rounded-[10px] border border-line bg-surface p-3.5 text-ink shadow-[0_4px_16px_#00000018]"
            style={{
              left: `clamp(0px, ${((left + (detailIndex + 0.5) * slot) / width) * 100}%, max(0px, calc(100% - 240px)))`,
            }}
            role="status"
          >
            {renderDetail(detailIndex)}
          </div>
        )}
      </div>
      <p className="trend-chart-hint text-[10px] text-muted">
        Select a bar to see its daily total.
      </p>
    </div>
  );
};
