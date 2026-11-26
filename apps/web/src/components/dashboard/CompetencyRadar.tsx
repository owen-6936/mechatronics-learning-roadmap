import type { DomainKey } from "@mechatronics/domain";

export interface RadarDataPoint {
  key: DomainKey;
  label: string;
  score: number;
}

interface CompetencyRadarProps {
  data: RadarDataPoint[];
}

export function CompetencyRadar({ data }: CompetencyRadarProps) {
  const size = 280;
  const center = size / 2;
  const radius = 92;
  const levels = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / data.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const getLabelPoint = (index: number) => {
    const angle = (Math.PI * 2 * index) / data.length - Math.PI / 2;
    const r = radius + 24;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const polygonPoints = data
    .map((item, i) => {
      const pt = getPoint(i, item.score);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-64 w-64 max-w-full overflow-visible"
        role="img"
        aria-label="5-Axis Mechatronics Competency Radar"
      >
        {/* Concentric grid rings */}
        {levels.map((lvl) => {
          const pts = data
            .map((_, i) => {
              const p = getPoint(i, lvl);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="rgb(51 65 85 / 0.7)"
              strokeWidth={lvl === 100 ? "1.5" : "1"}
              strokeDasharray={lvl === 100 ? undefined : "3 3"}
            />
          );
        })}

        {/* Axis spokes */}
        {data.map((item, i) => {
          const end = getPoint(i, 100);
          const lbl = getLabelPoint(i);
          return (
            <g key={item.key}>
              <line
                x1={center}
                y1={center}
                x2={end.x}
                y2={end.y}
                stroke="rgb(51 65 85 / 0.8)"
                strokeWidth="1"
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-300 text-[11px] font-medium"
              >
                {item.label}
              </text>
            </g>
          );
        })}

        {/* Active data polygon */}
        <polygon
          points={polygonPoints}
          fill="rgb(34 211 238 / 0.22)"
          stroke="#22d3ee"
          strokeWidth="2"
        />

        {/* Vertex dots */}
        {data.map((item, i) => {
          const pt = getPoint(i, item.score);
          return (
            <circle
              key={item.key}
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="#22d3ee"
              stroke="#0f172a"
              strokeWidth="1.5"
            >
              <title>{`${item.label}: ${item.score.toFixed(1)}%`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}
