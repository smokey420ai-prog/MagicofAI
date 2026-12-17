"use client";

interface LineBarProps {
  variant: "line" | "bar";
  data: number[];
  labels?: string[];
  color?: string;
  height?: number;
  /** Serializable Y-axis tick format (functions can't cross the server/client boundary). */
  yFormat?: "usd-k" | "pct";
}

interface DonutProps {
  variant: "donut";
  segments: { name: string; pct: number; color: string }[];
  size?: number;
}

type SvgChartProps = LineBarProps | DonutProps;

const W = 600;
const H = 220;
const PAD = 28;

/** Pure-SVG charts: line, bar and donut. No chart libraries. */
export default function SvgChart(props: SvgChartProps) {
  if (props.variant === "donut") return <Donut {...props} />;
  const { data, labels = [], color = "#8b5cf6", height = H, yFormat } = props;
  const formatTick = (v: number) =>
    yFormat === "usd-k" ? `$${Math.round(v / 1000)}k` : yFormat === "pct" ? `${v.toFixed(1)}%` : String(Math.round(v));
  const max = Math.max(...data, 1);
  const min = 0;
  const innerW = W - PAD * 2;
  const innerH = height - PAD * 2;
  const x = (i: number) => PAD + (i / Math.max(data.length - 1, 1)) * innerW;
  const y = (v: number) => PAD + innerH - ((v - min) / (max - min)) * innerH;

  if (props.variant === "bar") {
    const bw = innerW / data.length;
    return (
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="Bar chart">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.9" />
            <stop offset="100%" stopColor={color} stopOpacity="0.25" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={PAD} x2={W - PAD} y1={y(max * f)} y2={y(max * f)} stroke="rgba(255,255,255,0.07)" />
        ))}
        {data.map((v, i) => (
          <g key={i}>
            <rect
              x={x(i) - bw * 0.32}
              y={y(v)}
              width={bw * 0.64}
              height={Math.max(innerH + PAD - y(v), 2)}
              rx={4}
              fill="url(#barGrad)"
            />
            {labels[i] && (
              <text x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="#94a3b8">
                {labels[i]}
              </text>
            )}
          </g>
        ))}
      </svg>
    );
  }

  // line
  const pts = data.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const area = `${PAD},${y(0)} ${pts} ${x(data.length - 1)},${y(0)}`;
  const gid = `lineGrad-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={PAD} x2={W - PAD} y1={y(max * f)} y2={y(max * f)} stroke="rgba(255,255,255,0.07)" />
          {yFormat && (
            <text x={PAD - 6} y={y(max * f) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {formatTick(max * f)}
            </text>
          )}
        </g>
      ))}
      <polygon points={area} fill={`url(#${gid})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill={color} stroke="#0b0d1d" strokeWidth="1.5" />
      ))}
      {labels.map((l, i) => (
        <text key={l + i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="#94a3b8">
          {l}
        </text>
      ))}
    </svg>
  );
}

function Donut({ segments, size = 180 }: DonutProps) {
  const R = 70;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label="Donut chart">
        <circle cx="90" cy="90" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="26" />
        {segments.map((s) => {
          const start = acc;
          acc += s.pct;
          return (
            <circle
              key={s.name}
              cx="90"
              cy="90"
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth="26"
              strokeDasharray={`${(s.pct / 100) * C} ${C}`}
              strokeDashoffset={-((start / 100) * C)}
              transform="rotate(-90 90 90)"
              strokeLinecap="butt"
            />
          );
        })}
        <text x="90" y="86" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">
          {segments.reduce((a, s) => a + s.pct, 0)}%
        </text>
        <text x="90" y="106" textAnchor="middle" fontSize="11" fill="#94a3b8">
          allocated
        </text>
      </svg>
      <ul className="space-y-2">
        {segments.map((s) => (
          <li key={s.name} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} />
            <span className="text-slate-300">{s.name}</span>
            <span className="font-semibold text-white">{s.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
