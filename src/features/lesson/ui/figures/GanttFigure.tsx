import { FigureFrame } from "./FigureFrame";
import { LABEL_FONT_SIZE, fitText, scaleLinear } from "./model/geometry";
import type { FigureProps, GanttData } from "./model/types";

const WIDTH = 360;
const LABEL_WIDTH = 96;
const PLOT_LEFT = 100;
const PLOT_RIGHT = 348;
const AXIS_Y = 20;
const ROW_TOP = 30;
const ROW_HEIGHT = 22;
const BAR_HEIGHT = 10;
const DAY_MS = 86_400_000;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function parseDay(value: string): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(time) ? null : Math.round(time / DAY_MS);
}

function formatDay(day: number, span: number): string {
  const date = new Date(day * DAY_MS);
  const month = MONTHS[date.getUTCMonth()];
  if (span <= 45) return `${date.getUTCDate()} ${month}`;
  if (span <= 400) return month;
  return `${month} '${String(date.getUTCFullYear()).slice(2)}`;
}

/** Month starts read better than arbitrary days once a schedule spans weeks. */
function axisTicks(min: number, max: number): number[] {
  const span = max - min;
  if (span <= 45) {
    return [
      ...new Set(
        Array.from({ length: 5 }, (_, index) =>
          Math.round(min + (span * index) / 4),
        ),
      ),
    ];
  }
  const start = new Date(min * DAY_MS);
  const months: number[] = [];
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1),
  );
  while (cursor.getTime() <= max * DAY_MS) {
    const day = Math.round(cursor.getTime() / DAY_MS);
    if (day >= min && day <= max) months.push(day);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  if (months.length > 0 && months[0] - min > span * 0.12) months.unshift(min);
  const step = span > 900 ? 12 : span > 400 ? 3 : months.length > 7 ? 2 : 1;
  const ticks = months.filter((_, index) => index % step === 0);
  return ticks.length > 0 ? ticks : [min, max];
}

/**
 * Rows of bars on a shared date axis. The today marker is passed in rather
 * than read from the clock, so a printed lesson figure stays reproducible.
 */
export function GanttFigure({ data, className, ariaLabel }: FigureProps<GanttData>) {
  const tasks = data.tasks.flatMap((task) => {
    const start = parseDay(task.start);
    const end = parseDay(task.end);
    if (start === null || end === null) return [];
    return [{ label: task.label, start, end: Math.max(end, start + 1) }];
  });
  const today = parseDay(data.today);
  const explicitStart = data.start ? parseDay(data.start) : null;
  const explicitEnd = data.end ? parseDay(data.end) : null;
  const label = ariaLabel ?? data.title ?? `Gantt chart of ${tasks.length} tasks`;

  if (tasks.length === 0) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={120}
        className={className}
        empty
      />
    );
  }

  const starts = tasks.map((task) => task.start);
  const ends = tasks.map((task) => task.end);
  if (explicitStart !== null) starts.push(explicitStart);
  if (explicitEnd !== null) ends.push(explicitEnd);
  if (today !== null) {
    starts.push(today);
    ends.push(today);
  }
  const min = Math.min(...starts);
  const max = Math.max(...ends);
  const span = Math.max(1, max - min);
  const xOf = scaleLinear([min, max], [PLOT_LEFT, PLOT_RIGHT]);
  const plotBottom = ROW_TOP + tasks.length * ROW_HEIGHT;
  const height = plotBottom + 18;
  const tickDays = axisTicks(min, max);

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      <line
        x1={PLOT_LEFT}
        x2={PLOT_RIGHT}
        y1={AXIS_Y}
        y2={AXIS_Y}
        stroke="currentColor"
        strokeOpacity={0.3}
      />

      {tickDays.map((day) => (
        <g key={day}>
          <line
            x1={xOf(day)}
            x2={xOf(day)}
            y1={AXIS_Y + 4}
            y2={plotBottom}
            stroke="currentColor"
            strokeOpacity={0.1}
          />
          <text
            x={xOf(day)}
            y={AXIS_Y - 6}
            textAnchor={
              day === tickDays[0]
                ? "start"
                : day === tickDays[tickDays.length - 1]
                  ? "end"
                  : "middle"
            }
            fontSize={LABEL_FONT_SIZE}
            opacity={0.58}
          >
            {formatDay(day, span)}
          </text>
        </g>
      ))}

      {tasks.map((task, index) => {
        const y = ROW_TOP + index * ROW_HEIGHT;
        const barX = xOf(task.start);
        const barWidth = Math.max(2, xOf(task.end) - barX);
        return (
          <g key={`${task.label}-${index}`}>
            <text
              x={LABEL_WIDTH - 8}
              y={y + ROW_HEIGHT / 2 + 3}
              textAnchor="end"
              fontSize={LABEL_FONT_SIZE}
              opacity={0.72}
            >
              {fitText(task.label, LABEL_WIDTH - 16, LABEL_FONT_SIZE)}
            </text>
            <rect
              x={barX}
              y={y + (ROW_HEIGHT - BAR_HEIGHT) / 2}
              width={barWidth}
              height={BAR_HEIGHT}
              rx={1.5}
              opacity={0.55}
            />
          </g>
        );
      })}

      {today !== null && today >= min && today <= max ? (
        <g>
          <line
            x1={xOf(today)}
            x2={xOf(today)}
            y1={AXIS_Y + 4}
            y2={plotBottom}
            stroke="currentColor"
            strokeOpacity={0.5}
            strokeDasharray="3 3"
          />
          <text
            x={xOf(today)}
            y={plotBottom + 14}
            textAnchor="middle"
            fontSize={8.5}
            opacity={0.55}
          >
            Today
          </text>
        </g>
      ) : null}
    </FigureFrame>
  );
}
