import { useState } from "react";
import type { DomainKey, GrowthTimelinePoint } from "@mechatronics/domain";
import { TrendingUp } from "lucide-react";

interface GrowthTimelineChartProps {
  points: GrowthTimelinePoint[];
}

const OVERLAY_SERIES: Array<{
  key: DomainKey;
  label: string;
  stroke: string;
}> = [
  { key: "programming", label: "Programming", stroke: "#34d399" },
  { key: "electrical", label: "Electrical", stroke: "#f59e0b" },
  { key: "mechanical", label: "Mechanical", stroke: "#f472b6" },
  { key: "math", label: "Math", stroke: "#818cf8" },
  { key: "physics", label: "Physics", stroke: "#a78bfa" },
];

export function GrowthTimelineChart({ points }: GrowthTimelineChartProps) {
  const [activeOverlay, setActiveOverlay] = useState<DomainKey | null>("electrical");

  const width = 520;
  const height = 180;
  const padX = 34;
  const padY = 18;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const getX = (index: number) =>
    points.length <= 1
      ? padX + plotW / 2
      : padX + (index / (points.length - 1)) * plotW;

  const getY = (val: number) =>
    padY + plotH - (Math.min(100, Math.max(0, val)) / 100) * plotH;

  const cmiCoords = points.map((p, i) => ({ x: getX(i), y: getY(p.cmi), val: p.cmi }));
  const cmiPath = cmiCoords.map((pt) => `${pt.x},${pt.y}`).join(" ");

  const overlaySpec = activeOverlay
    ? OVERLAY_SERIES.find((s) => s.key === activeOverlay) ?? null
    : null;
  const overlayCoords = overlaySpec
    ? points.map((p, i) => ({
        x: getX(i),
        y: getY(p[overlaySpec.key]),
        val: p[overlaySpec.key],
      }))
    : [];
  const overlayPath = overlayCoords.map((pt) => `${pt.x},${pt.y}`).join(" ");

  const latest = points[points.length - 1];

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-4 w-4 text-cyan-400" />
            <span>CMI &amp; Pillar Growth Timeline</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {points.length > 1
              ? `${points.length} recorded snapshots across reviews and current mastery`
              : "Complete FSRS reviews to plot your historical growth curve."}
          </p>
        </div>

        <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
          {OVERLAY_SERIES.map((s) => {
            const active = activeOverlay === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setActiveOverlay(active ? null : s.key)}
                className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-slate-500 bg-slate-800 text-white"
                    : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="CMI and Pillar Growth Timeline"
          className="h-44 w-full overflow-visible"
        >
          {[0, 50, 100].map((pct) => {
            const y = getY(pct);
            return (
              <g key={pct}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="rgb(51 65 85 / 0.5)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padX - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[9px]"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {overlaySpec && overlayCoords.length > 1 && (
            <polyline
              fill="none"
              stroke={overlaySpec.stroke}
              strokeWidth="2"
              strokeDasharray="4 3"
              points={overlayPath}
            />
          )}

          {cmiCoords.length > 1 && (
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={cmiPath}
            />
          )}

          {cmiCoords.map((pt, idx) => (
            <circle
              key={`cmi-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r={idx === cmiCoords.length - 1 ? 4.5 : 3}
              fill="#22d3ee"
              stroke="#020617"
              strokeWidth="1.5"
            />
          ))}

          {overlaySpec &&
            overlayCoords.map((pt, idx) => (
              <circle
                key={`ov-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={3}
                fill={overlaySpec.stroke}
              />
            ))}
        </svg>
      </div>

      {latest && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 font-mono text-[11px] text-slate-400 tabular-nums">
          <span>
            CMI:{" "}
            <strong className="text-cyan-300">{latest.cmi.toFixed(1)}%</strong>
            {overlaySpec && (
              <>
                {" · "}
                {overlaySpec.label}:{" "}
                <strong className="text-slate-200">
                  {latest[overlaySpec.key].toFixed(1)}%
                </strong>
              </>
            )}
          </span>
          <span>
            Updated {new Date(latest.timestamp).toLocaleDateString()}
          </span>
        </div>
      )}
    </section>
  );
}
