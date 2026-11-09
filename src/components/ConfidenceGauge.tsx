import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle, HelpCircle } from 'lucide-react';

interface ConfidenceGaugeProps {
  score: number;
  overallClassification?: string;
  size?: 'sm' | 'md' | 'lg';
  thresholds?: {
    high: number;
    moderate: number;
    uncertain: number;
  };
}

export const ConfidenceGauge: React.FC<ConfidenceGaugeProps> = ({
  score,
  overallClassification,
  size = 'md',
  thresholds = { high: 80, moderate: 60, uncertain: 40 },
}) => {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  // Determine category and style
  let statusText = 'Low Man-Made Likelihood';
  let statusColor = 'text-emerald-400';
  let strokeColor = '#10b981'; // Green
  let IconComponent = CheckCircle;
  let interpretation = 'Acoustic signatures align predominantly with natural seabed formations or ambient textures.';

  if (clampedScore >= thresholds.high) {
    statusText = 'High AI Confidence';
    statusColor = 'text-rose-400';
    strokeColor = '#ef4444'; // Red
    IconComponent = ShieldAlert;
    interpretation = 'Distinct geometric edges and sharp acoustic shadows strongly indicate anthropogenic marine debris.';
  } else if (clampedScore >= thresholds.moderate) {
    statusText = 'Moderate-to-High Confidence';
    statusColor = 'text-amber-400';
    strokeColor = '#f59e0b'; // Amber
    IconComponent = AlertTriangle;
    interpretation = 'Acoustic anomalies present geometric tendencies inconsistent with typical surrounding seabed.';
  } else if (clampedScore >= thresholds.uncertain) {
    statusText = 'Uncertain — Human Verification Recommended';
    statusColor = 'text-yellow-400';
    strokeColor = '#eab308'; // Yellow
    IconComponent = HelpCircle;
    interpretation = 'Ambiguous acoustic return with mixed characteristics. Expert visual sonar inspection required.';
  }

  // SVG dimensions
  const dim = size === 'sm' ? 120 : size === 'lg' ? 220 : 160;
  const strokeWidth = size === 'sm' ? 8 : size === 'lg' ? 14 : 10;
  const radius = (dim - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  // Semi-circle arc or 270 degree arc
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - (arcLength * clampedScore) / 100;

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-900/80 rounded-xl border border-slate-800 text-center">
      <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
        <svg
          width={dim}
          height={dim}
          className="transform -rotate-[135deg]"
          viewBox={`0 0 ${dim} ${dim}`}
        >
          {/* Background track */}
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="transparent"
            stroke="#1e293b"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Active progress arc */}
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {/* Center Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-bold font-mono tabular-nums text-white">
            {clampedScore}
            <span className="text-sm font-normal text-slate-400 ml-0.5">%</span>
          </span>
          <span className="text-[11px] font-medium tracking-wide uppercase text-slate-400 mt-0.5">
            Man-Made
          </span>
        </div>
      </div>

      {/* Label and Interpretation */}
      <div className="mt-2 flex flex-col items-center max-w-xs">
        <div className={`flex items-center gap-1.5 text-xs font-semibold ${statusColor}`}>
          <IconComponent className="w-3.5 h-3.5" />
          <span>{statusText}</span>
        </div>
        {overallClassification && (
          <div className="text-sm font-medium text-slate-200 mt-1">
            {overallClassification}
          </div>
        )}
        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
          {interpretation}
        </p>
      </div>
    </div>
  );
};
