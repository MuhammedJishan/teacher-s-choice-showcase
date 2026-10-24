import { cn } from "@/lib/utils";
import { Flame, Activity, Waves, Wind, ShieldAlert, type LucideIcon } from "lucide-react";

export type DisasterSlug = "fire" | "earthquake" | "flood" | "cyclone" | "other" | string;

interface DisasterIllustrationProps {
  slug: DisasterSlug;
  className?: string;
  disabled?: boolean;
}

interface IllustrationConfig {
  icon: LucideIcon;
  badgeBg: string;
  badgeRing: string;
  badgeGlow: string;
  bgGradient: string;
  tag: string;
  metric: string;
  footer: string;
  accentStroke: string;
  subtleStroke: string;
}

const fireConfig: IllustrationConfig = {
  icon: Flame,
  badgeBg: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
  badgeRing:
    "border-orange-300/80 bg-orange-100/70 dark:border-orange-800/60 dark:bg-orange-950/50",
  badgeGlow: "shadow-[0_8px_20px_-4px_rgba(234,88,12,0.35)]",
  bgGradient:
    "from-amber-500/10 via-orange-500/15 to-red-500/15 dark:from-amber-950/30 dark:via-orange-950/35 dark:to-red-950/35",
  tag: "THERMAL SAFETY LAB",
  metric: "MQ-2 SENSOR · TEMP MONITOR",
  footer: "PASS PROTOCOL // EVACUATION ROUTE",
  accentStroke: "#EA580C",
  subtleStroke: "rgba(249, 115, 22, 0.16)",
};

const earthquakeConfig: IllustrationConfig = {
  icon: Activity,
  badgeBg: "bg-gradient-to-br from-indigo-500 to-indigo-700 text-white",
  badgeRing:
    "border-indigo-300/80 bg-indigo-100/70 dark:border-indigo-800/60 dark:bg-indigo-950/50",
  badgeGlow: "shadow-[0_8px_20px_-4px_rgba(79,70,229,0.35)]",
  bgGradient:
    "from-indigo-500/10 via-indigo-500/15 to-slate-500/15 dark:from-indigo-950/30 dark:via-indigo-950/35 dark:to-slate-950/35",
  tag: "SEISMOLOGY LAB",
  metric: "3-AXIS ACCEL · P/S WAVEFORM",
  footer: "DROP, COVER, HOLD ON // SAFE ZONES",
  accentStroke: "#6366F1",
  subtleStroke: "rgba(99, 102, 241, 0.16)",
};

const floodConfig: IllustrationConfig = {
  icon: Waves,
  badgeBg: "bg-gradient-to-br from-blue-500 to-sky-600 text-white",
  badgeRing: "border-blue-300/80 bg-blue-100/70 dark:border-blue-800/60 dark:bg-blue-950/50",
  badgeGlow: "shadow-[0_8px_20px_-4px_rgba(37,99,235,0.35)]",
  bgGradient:
    "from-blue-500/10 via-sky-500/15 to-cyan-500/15 dark:from-blue-950/30 dark:via-sky-950/35 dark:to-cyan-950/35",
  tag: "HYDROLOGIC LAB",
  metric: "WATER STAGE · RUNOFF DYNAMICS",
  footer: "HIGH GROUND ROUTE // FLOOD STAGE GAUGE",
  accentStroke: "#2563EB",
  subtleStroke: "rgba(37, 99, 235, 0.16)",
};

const cycloneConfig: IllustrationConfig = {
  icon: Wind,
  badgeBg: "bg-gradient-to-br from-teal-500 to-emerald-600 text-white",
  badgeRing: "border-teal-300/80 bg-teal-100/70 dark:border-teal-800/60 dark:bg-teal-950/50",
  badgeGlow: "shadow-[0_8px_20px_-4px_rgba(13,148,136,0.35)]",
  bgGradient:
    "from-teal-500/10 via-emerald-500/15 to-teal-500/20 dark:from-teal-950/30 dark:via-emerald-950/35 dark:to-teal-950/35",
  tag: "ATMOSPHERIC LAB",
  metric: "ANEMOMETER · ISOBAR TRACKING",
  footer: "HIGH-WIND REFUGE // VORTEX SAFETY",
  accentStroke: "#0D9488",
  subtleStroke: "rgba(13, 148, 136, 0.16)",
};

const otherConfig: IllustrationConfig = {
  icon: ShieldAlert,
  badgeBg: "bg-gradient-to-br from-slate-600 to-slate-800 text-white",
  badgeRing: "border-slate-300/80 bg-slate-100/70 dark:border-slate-700/60 dark:bg-slate-900/50",
  badgeGlow: "shadow-[0_8px_20px_-4px_rgba(71,85,105,0.35)]",
  bgGradient:
    "from-slate-500/10 via-slate-500/15 to-navy/15 dark:from-slate-900/40 dark:via-slate-950/40 dark:to-slate-900/40",
  tag: "ALL-HAZARDS MATRIX",
  metric: "CAMPUS INCIDENT COMMAND · TRIAGE",
  footer: "MULTI-HAZARD PROTOCOL // SHELTER & FIRST AID",
  accentStroke: "#475569",
  subtleStroke: "rgba(100, 116, 139, 0.16)",
};

function getIllustrationConfig(slug: string): IllustrationConfig {
  switch (slug) {
    case "fire":
      return fireConfig;
    case "earthquake":
      return earthquakeConfig;
    case "flood":
      return floodConfig;
    case "cyclone":
      return cycloneConfig;
    case "other":
    default:
      return otherConfig;
  }
}

const cornerMarkers = [
  { x: 50, y: 55 },
  { x: 350, y: 55 },
  { x: 50, y: 230 },
  { x: 350, y: 230 },
  { x: 200, y: 142 },
];

export function DisasterIllustration({ slug, className, disabled }: DisasterIllustrationProps) {
  const conf = getIllustrationConfig(slug);
  const Icon = conf.icon;

  return (
    <div
      className={cn(
        "relative flex size-full items-center justify-center overflow-hidden bg-gradient-to-br select-none",
        conf.bgGradient,
        disabled && "opacity-85 grayscale-[30%]",
        className,
      )}
      aria-label={`${slug} disaster illustration`}
    >
      {/* SVG Engineering Blueprint Background */}
      <svg
        className="pointer-events-none absolute inset-0 size-full"
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          {/* Subtle grid pattern */}
          <pattern id={`grid-${slug}`} width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M 30 0 L 0 0 0 30" fill="none" stroke={conf.subtleStroke} strokeWidth="0.75" />
          </pattern>
        </defs>

        {/* Engineering Background Grid */}
        <rect width="400" height="300" fill={`url(#grid-${slug})`} />

        {/* Hazard-Specific Vector Graphics */}
        {slug === "fire" && (
          <g>
            {/* Concentric Heat Radiation Circles */}
            <circle
              cx="200"
              cy="140"
              r="60"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.4"
            />
            <circle
              cx="200"
              cy="140"
              r="95"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="6 6"
              opacity="0.3"
            />
            <circle
              cx="200"
              cy="140"
              r="130"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="8 8"
              opacity="0.2"
            />
            {/* Thermal Rise Vectors */}
            <path
              d="M 120 250 Q 130 180 150 140"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              strokeDasharray="3 3"
              opacity="0.35"
            />
            <path
              d="M 280 250 Q 270 180 250 140"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              strokeDasharray="3 3"
              opacity="0.35"
            />
            <path
              d="M 200 270 L 200 215"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              strokeDasharray="2 2"
              opacity="0.4"
            />
            {/* Fire Triangle Schematic Overlay */}
            <polygon
              points="200,60 320,240 80,240"
              fill="none"
              stroke={conf.subtleStroke}
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x="200"
              y="52"
              textAnchor="middle"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              HEAT
            </text>
            <text
              x="70"
              y="248"
              textAnchor="end"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              FUEL
            </text>
            <text
              x="330"
              y="248"
              textAnchor="start"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              OXYGEN
            </text>
          </g>
        )}

        {slug === "earthquake" && (
          <g>
            {/* Horizontal Timeline Grids */}
            <line
              x1="30"
              y1="100"
              x2="370"
              y2="100"
              stroke={conf.subtleStroke}
              strokeWidth="0.75"
            />
            <line
              x1="30"
              y1="140"
              x2="370"
              y2="140"
              stroke={conf.subtleStroke}
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <line
              x1="30"
              y1="180"
              x2="370"
              y2="180"
              stroke={conf.subtleStroke}
              strokeWidth="0.75"
            />
            {/* Epicenter shockwave rings from left coordinate */}
            <circle
              cx="100"
              cy="140"
              r="35"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.3"
            />
            <circle
              cx="100"
              cy="140"
              r="75"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.25"
            />
            <circle
              cx="100"
              cy="140"
              r="120"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="6 6"
              opacity="0.15"
            />
            {/* Epicenter target crosshair */}
            <line
              x1="92"
              y1="140"
              x2="108"
              y2="140"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              opacity="0.6"
            />
            <line
              x1="100"
              y1="132"
              x2="100"
              y2="148"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              opacity="0.6"
            />
            {/* Seismogram waveform trace */}
            <path
              d="M 30 140 L 80 140 Q 95 137 105 143 T 120 140 L 135 140 L 140 128 L 146 154 L 152 122 L 158 158 L 165 132 L 172 148 L 180 138 L 220 138 L 228 120 L 236 166 L 244 105 L 252 176 L 260 115 L 268 158 L 276 128 L 284 148 L 292 135 L 305 142 L 320 140 L 370 140"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="2"
              opacity="0.85"
            />
            {/* P-wave and S-wave phase tags */}
            <text
              x="140"
              y="112"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              P-WAVE
            </text>
            <text
              x="244"
              y="96"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.8"
            >
              S-WAVE (PEAK)
            </text>
          </g>
        )}

        {slug === "flood" && (
          <g>
            {/* Hydrologic Staff Gauge (Level scale on left) */}
            <rect
              x="40"
              y="70"
              width="16"
              height="150"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              opacity="0.5"
            />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <g key={i}>
                <line
                  x1="40"
                  y1={80 + i * 22}
                  x2={56}
                  y2={80 + i * 22}
                  stroke={conf.accentStroke}
                  strokeWidth="1"
                  opacity="0.6"
                />
                <line
                  x1="40"
                  y1={91 + i * 22}
                  x2={48}
                  y2={91 + i * 22}
                  stroke={conf.accentStroke}
                  strokeWidth="0.75"
                  opacity="0.4"
                />
                <text
                  x="36"
                  y={83 + i * 22}
                  textAnchor="end"
                  fill={conf.accentStroke}
                  fontSize="7"
                  fontFamily="monospace"
                  opacity="0.6"
                >
                  {(3.0 - i * 0.5).toFixed(1)}m
                </text>
              </g>
            ))}
            {/* Critical Flood Threshold Line */}
            <line
              x1="40"
              y1="124"
              x2="370"
              y2="124"
              stroke="#EF4444"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.6"
            />
            <text
              x="365"
              y="118"
              textAnchor="end"
              fill="#EF4444"
              fontSize="8"
              fontFamily="monospace"
              opacity="0.8"
            >
              CRITICAL FLOOD STAGE: 2.0M
            </text>
            {/* Flow Hydrodynamic Wave Contours */}
            <path
              d="M 60 170 Q 130 150 200 170 T 340 170 T 400 165"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="2"
              opacity="0.6"
            />
            <path
              d="M 50 205 Q 120 185 200 205 T 350 205 T 400 195"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              strokeDasharray="4 4"
              opacity="0.4"
            />
            <path
              d="M 40 235 Q 120 220 200 235 T 360 235 T 400 225"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              opacity="0.3"
            />
          </g>
        )}

        {slug === "cyclone" && (
          <g>
            {/* Isobar Atmospheric Pressure Curves (Concentric Ellipses) */}
            <ellipse
              cx="200"
              cy="140"
              rx="55"
              ry="42"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.2"
              opacity="0.5"
            />
            <ellipse
              cx="200"
              cy="140"
              rx="90"
              ry="70"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.4"
            />
            <ellipse
              cx="200"
              cy="140"
              rx="130"
              ry="102"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="0.8"
              strokeDasharray="6 4"
              opacity="0.3"
            />
            <ellipse
              cx="200"
              cy="140"
              rx="170"
              ry="132"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="0.7"
              strokeDasharray="8 6"
              opacity="0.2"
            />
            {/* Isobar Labels */}
            <text
              x="200"
              y="94"
              textAnchor="middle"
              fill={conf.accentStroke}
              fontSize="7"
              fontFamily="monospace"
              opacity="0.7"
            >
              972 hPa
            </text>
            <text
              x="200"
              y="66"
              textAnchor="middle"
              fill={conf.accentStroke}
              fontSize="7"
              fontFamily="monospace"
              opacity="0.6"
            >
              985 hPa
            </text>
            <text
              x="200"
              y="34"
              textAnchor="middle"
              fill={conf.accentStroke}
              fontSize="7"
              fontFamily="monospace"
              opacity="0.5"
            >
              1000 hPa
            </text>
            {/* Vortex Spiral Streamlines */}
            <path
              d="M 200 140 A 30 30 0 0 1 230 140 A 60 60 0 0 1 170 180 A 100 100 0 0 1 110 80 A 150 150 0 0 1 310 50"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1.5"
              opacity="0.4"
            />
            {/* Coordinate Crosshairs */}
            <line x1="200" y1="40" x2="200" y2="70" stroke={conf.subtleStroke} strokeWidth="1" />
            <line x1="200" y1="210" x2="200" y2="240" stroke={conf.subtleStroke} strokeWidth="1" />
            <line x1="90" y1="140" x2="120" y2="140" stroke={conf.subtleStroke} strokeWidth="1" />
            <line x1="280" y1="140" x2="310" y2="140" stroke={conf.subtleStroke} strokeWidth="1" />
          </g>
        )}

        {slug === "other" && (
          <g>
            {/* All-Hazards Coordinate Matrix */}
            <rect
              x="50"
              y="55"
              width="300"
              height="175"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.35"
            />
            {/* Quadrant dividing crosshairs */}
            <line
              x1="200"
              y1="55"
              x2="200"
              y2="230"
              stroke={conf.subtleStroke}
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1="50"
              y1="142"
              x2="350"
              y2="142"
              stroke={conf.subtleStroke}
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            {/* Corner Crosshairs */}
            {cornerMarkers.map((pt, i) => (
              <g key={i}>
                <line
                  x1={pt.x - 6}
                  y1={pt.y}
                  x2={pt.x + 6}
                  y2={pt.y}
                  stroke={conf.accentStroke}
                  strokeWidth="1.2"
                  opacity="0.6"
                />
                <line
                  x1={pt.x}
                  y1={pt.y - 6}
                  x2={pt.x}
                  y2={pt.y + 6}
                  stroke={conf.accentStroke}
                  strokeWidth="1.2"
                  opacity="0.6"
                />
              </g>
            ))}
            {/* Sector Labels */}
            <text
              x="65"
              y="75"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              SEC-I: MEDICAL / FIRST AID
            </text>
            <text
              x="335"
              y="75"
              textAnchor="end"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              SEC-II: HAZMAT ISOLATION
            </text>
            <text
              x="65"
              y="220"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              SEC-III: FACILITY LOCKDOWN
            </text>
            <text
              x="335"
              y="220"
              textAnchor="end"
              fill={conf.accentStroke}
              fontSize="8"
              fontFamily="monospace"
              opacity="0.7"
            >
              SEC-IV: MUSTER POINT
            </text>
            {/* Concentric Defense Perimeter Arcs */}
            <circle
              cx="200"
              cy="142"
              r="70"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="1"
              strokeDasharray="5 5"
              opacity="0.3"
            />
            <circle
              cx="200"
              cy="142"
              r="110"
              fill="none"
              stroke={conf.accentStroke}
              strokeWidth="0.75"
              strokeDasharray="6 6"
              opacity="0.2"
            />
          </g>
        )}
      </svg>

      {/* Top Header Engineering Telemetry */}
      <div className="absolute inset-x-3 top-3 flex items-start justify-between text-[10px] font-semibold tracking-wider font-mono opacity-75">
        <span className="rounded bg-background/70 px-1.5 py-0.5 backdrop-blur-xs text-foreground/80 border border-border/50">
          {conf.tag}
        </span>
        <span className="rounded bg-background/70 px-1.5 py-0.5 backdrop-blur-xs text-foreground/70 border border-border/50 hidden sm:inline-block">
          {conf.metric}
        </span>
      </div>

      {/* Central Iconic Badge */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        <div
          className={cn(
            "flex size-20 items-center justify-center rounded-2xl border-2 transition-transform duration-300 group-hover:scale-105 sm:size-24",
            conf.badgeRing,
            conf.badgeGlow,
          )}
        >
          <div
            className={cn(
              "flex size-14 items-center justify-center rounded-xl sm:size-16",
              conf.badgeBg,
            )}
          >
            <Icon className="size-7 stroke-[2.2] sm:size-8" />
          </div>
        </div>
      </div>

      {/* Bottom Technical Subline / Protocol Placard */}
      <div className="absolute inset-x-3 bottom-3 flex justify-center">
        <span className="truncate rounded-md bg-background/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-foreground/75 shadow-xs backdrop-blur-xs border border-border/60">
          {conf.footer}
        </span>
      </div>
    </div>
  );
}
