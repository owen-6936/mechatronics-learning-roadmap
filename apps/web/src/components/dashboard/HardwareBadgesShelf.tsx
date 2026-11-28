import { Link } from "react-router-dom";
import {
  HARDWARE_BADGE_CATALOG,
  type BadgeRecord,
} from "@mechatronics/domain";
import { Award, Lock } from "lucide-react";

interface HardwareBadgesShelfProps {
  earnedBadges: BadgeRecord[];
}

export function HardwareBadgesShelf({
  earnedBadges,
}: HardwareBadgesShelfProps) {
  const earnedMap = new Map(earnedBadges.map((b) => [b.badgeId, b]));

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-400">
          <Award className="h-4 w-4 text-amber-400" />
          <span>Hardware Badges</span>
        </h2>
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs text-amber-300 tabular-nums">
          {earnedBadges.length}/{HARDWARE_BADGE_CATALOG.length} Unlocked
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
        {HARDWARE_BADGE_CATALOG.map((spec) => {
          const earned = earnedMap.get(spec.badgeId);
          return (
            <Link
              key={spec.badgeId}
              to={`/node/${spec.nodeId}`}
              className={`group flex flex-col justify-between rounded-xl border p-3 text-xs transition ${
                earned
                  ? "border-amber-400/60 bg-amber-500/10 text-amber-100 shadow-[0_0_16px_-8px_rgba(251,191,36,0.6)] hover:border-amber-300"
                  : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  Phase {spec.phase} Boss
                </span>
                {earned ? (
                  <Award className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <Lock className="h-3 w-3 text-slate-600" />
                )}
              </div>
              <div className="mt-1.5 font-semibold text-white group-hover:text-cyan-300">
                {spec.name}
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-400">
                {earned
                  ? `Earned ${new Date(earned.earnedAt).toLocaleDateString()}`
                  : "Defeat Boss"}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
