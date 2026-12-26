import type { ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Plus,
  Minus,
  CircleDot,
  Heart,
  Utensils,
  Sparkles,
  AlertTriangle,
  Dna,
  Radio,
} from "lucide-react";
import type {
  Metric,
  SimEvent,
  Organism,
  OrganismView,
} from "../../../shared/types";
import { eid, formatTime } from "../store";
export function Panel({
  title,
  eyebrow,
  children,
  action,
  className = "",
}: {
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || eyebrow) && (
        <div className="panel-heading">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h3>{title}</h3>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Badge({
  children,
  tone = "green",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`badge ${tone}`}>
      <span />
      {children}
    </span>
  );
}
export function Meter({
  label,
  value,
  max = 1,
  color = "mint",
  detail,
}: {
  label: string;
  value: number;
  max?: number;
  color?: string;
  detail?: string;
}) {
  return (
    <div className={`meter ${color}`}>
      <div>
        <span>{label}</span>
        <b>{detail ?? value.toFixed(3)}</b>
      </div>
      <div className="meter-track">
        <i
          style={{ width: `${Math.min(100, (Math.abs(value) / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}
export function MetricCard({
  label,
  value,
  unit,
  detail,
  series,
  color = "mint",
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  detail?: ReactNode;
  series?: number[];
  color?: string;
}) {
  return (
    <div className={`metric-card ${color}`}>
      <div className="metric-label">
        {label}
        <CircleDot size={13} />
      </div>
      <div className="metric-main">
        {value}
        <span>{unit}</span>
      </div>
      <div className="metric-footer">
        <span>{detail}</span>
        {series && <Sparkline values={series} color={color} />}
      </div>
    </div>
  );
}
const colors: Record<string, string> = {
  mint: "#a7c4b8",
  purple: "#94a7b4",
  amber: "#c4aa83",
  blue: "#99b7bc",
  red: "#c48e89",
};
export function Sparkline({
  values,
  color = "mint",
}: {
  values: number[];
  color?: string;
}) {
  if (!values.length) return null;
  const min = Math.min(...values),
    max = Math.max(...values),
    points = values
      .map(
        (v, i) =>
          `${(i / Math.max(1, values.length - 1)) * 110},${25 - ((v - min) / Math.max(1, max - min)) * 22}`,
      )
      .join(" ");
  return (
    <svg viewBox="0 0 110 30" className="sparkline" aria-label="Measured trend">
      <polyline
        points={points}
        fill="none"
        stroke={colors[color]}
        strokeWidth="1.5"
      />
    </svg>
  );
}
export function Chart({
  data,
  fields = ["foragers", "hunters"],
  height = 180,
}: {
  data: Metric[];
  fields?: (keyof Metric)[];
  height?: number;
}) {
  const width = 650,
    pad = 38,
    max = Math.max(1, ...data.flatMap((m) => fields.map((f) => Number(m[f]))));
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Measured ${fields.join(" and ")} over simulation time`}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={pad}
            y1={height - 25 - t * (height - 40)}
            x2={width - 12}
            y2={height - 25 - t * (height - 40)}
            stroke="#2b3837"
            strokeDasharray="3 5"
          />
          <text x="3" y={height - 21 - t * (height - 40)}>
            {Math.round(t * max)}
          </text>
        </g>
      ))}
      {fields.map((f, k) => {
        const pts = data
          .map(
            (m, i) =>
              `${pad + (i / Math.max(1, data.length - 1)) * (width - pad - 12)},${height - 25 - (Number(m[f]) / max) * (height - 40)}`,
          )
          .join(" ");
        return (
          <g key={f}>
            <polyline
              points={pts}
              fill="none"
              stroke={Object.values(colors)[k]}
              strokeWidth="2"
            />
            {data.length > 1 && k === 0 && (
              <polygon
                points={`${pad},${height - 25} ${pts} ${width - 12},${height - 25}`}
                fill={Object.values(colors)[k]}
                opacity=".035"
              />
            )}
          </g>
        );
      })}
      <text x={pad} y={height - 3}>
        {formatTime(data[0]?.time ?? 0)}
      </text>
      <text x={width - 12} y={height - 3} textAnchor="end">
        {formatTime(data.at(-1)?.time ?? 0)}
      </text>
    </svg>
  );
}
export function EventFeed({
  events,
  limit = 5,
  onSelect,
}: {
  events: SimEvent[];
  limit?: number;
  onSelect?: (e: SimEvent) => void;
}) {
  const icons = {
    birth: Sparkles,
    death: Minus,
    feed: Utensils,
    hunt: AlertTriangle,
    escape: ArrowUpRight,
    threat: Radio,
    change: Plus,
    extinction: AlertTriangle,
    surgery: Dna,
  };
  return (
    <div className="event-feed">
      {events
        .slice(-limit)
        .reverse()
        .map((e) => {
          const Icon = icons[e.type];
          return (
            <button
              className={`event ${e.type}`}
              key={e.id}
              onClick={() => onSelect?.(e)}
              disabled={!onSelect}
            >
              <span className="event-icon">
                <Icon size={13} />
              </span>
              <span>
                <b>{e.message}</b>
                <small>
                  {e.type === "change"
                    ? "Environment"
                    : e.organism
                      ? eid(e.organism)
                      : "Ecosystem"}{" "}
                  <span>·</span> {e.type}
                </small>
              </span>
              <time>{formatTime(e.time).slice(3)}</time>
              {onSelect && <ChevronRight size={12} />}
            </button>
          );
        })}
      {!events.length && (
        <p className="muted empty">Events appear as the simulation runs.</p>
      )}
    </div>
  );
}
export function OrganismGlyph({
  organism,
  size = 140,
}: {
  organism: Organism | OrganismView;
  size?: number;
}) {
  const c = organism.role === "hunter" ? "#a5b7c0" : "#b1cebf";
  return (
    <svg
      viewBox="0 0 200 160"
      width={size}
      height={size * 0.8}
      role="img"
      aria-label={`${organism.role} morphology`}
    >
      <defs>
        <radialGradient id={`glow-${organism.id}`}>
          <stop stopColor={c} stopOpacity=".18" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="100"
        cy="80"
        rx="95"
        ry="70"
        fill={`url(#glow-${organism.id})`}
      />
      <g transform="translate(100 80) rotate(-25)" fill="none" stroke={c}>
        <ellipse rx="29" ry="19" strokeWidth="1.1" opacity=".5" />
        <path d="M-28 0 Q-7 -35 38 0 Q-7 35 -28 0Z" fill={c} fillOpacity=".1" />
        <path d="M-21 0 Q-9 -15 23 0 Q-9 15 -21 0Z" strokeWidth="1.2" />
        <path
          d="M-27 -8 Q-56 -20 -68 -5 M-30 0 Q-54 -2 -78 13 M-25 9 Q-52 20 -65 26"
          opacity=".35"
        />
        <circle r="7" fill={c} fillOpacity={organism.energy / 200} />
        <circle cx="3" r="3" fill={c} />
        <path
          d="M-8 -18 L-12 -28 M8 -17 L13 -27 M-8 18 L-12 28 M8 17 L13 27"
          opacity=".4"
        />
      </g>
      <circle
        cx="100"
        cy="80"
        r="64"
        fill="none"
        stroke={c}
        strokeDasharray="2 7"
        opacity=".16"
      />
    </svg>
  );
}
export function EmptySelection() {
  return (
    <div className="empty">
      <CircleDot size={28} />
      <h3>Select a lifeform</h3>
      <p>
        Choose an organism in the ecosystem to inspect its real neural state.
      </p>
    </div>
  );
}
