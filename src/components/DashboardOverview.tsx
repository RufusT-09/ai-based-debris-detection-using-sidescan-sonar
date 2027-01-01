import React from 'react';
import {
  FolderKanban,
  AlertTriangle,
  Waves,
  Eye,
  ArrowRight,
  Clock,
  ChevronRight,
  FolderOpen,
  Radar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts';
import { SonarAnalysisResult } from '../types/sonar';

interface DashboardOverviewProps {
  history: SonarAnalysisResult[];
  onOpenAnalysis: (id: string) => void;
  onNavigateToAnalysis: () => void;
  onNavigateToBulk: () => void;
  onLoadSample: (sampleId: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  history,
  onOpenAnalysis,
  onNavigateToAnalysis,
  onNavigateToBulk,
  onLoadSample,
}) => {
  const totalAnalyzed = history.length;

  let totalManMade = 0;
  let totalNatural = 0;
  let totalUncertain = 0;
  let totalArtifacts = 0;
  let imagesRequiringReview = 0;

  history.forEach((scan) => {
    if (scan.human_verification_required) {
      imagesRequiringReview += 1;
    }

    scan.detections.forEach((det) => {
      const effectiveClass =
        det.human_review === 'Confirmed Man-Made'
          ? 'Man-Made'
          : det.human_review === 'Confirmed Natural'
          ? 'Natural'
          : det.human_review === 'Uncertain'
          ? 'Unknown'
          : det.classification;

      if (effectiveClass === 'Man-Made') totalManMade += 1;
      else if (effectiveClass === 'Natural') totalNatural += 1;
      else if (effectiveClass === 'Acoustic Artifact') totalArtifacts += 1;
      else totalUncertain += 1;
    });
  });

  const categoryData = [
    { name: 'Man-Made Debris', value: totalManMade, color: '#ef4444' },
    { name: 'Natural Seabed', value: totalNatural, color: '#22c55e' },
    { name: 'Uncertain / Ambiguous', value: totalUncertain, color: '#f59e0b' },
    { name: 'Acoustic Artifacts', value: totalArtifacts, color: '#737373' },
  ].filter((d) => d.value > 0);

  const confidenceBuckets = [
    { range: '0-39%', label: 'Low', count: 0, fill: '#22c55e' },
    { range: '40-59%', label: 'Uncertain', count: 0, fill: '#eab308' },
    { range: '60-79%', label: 'Moderate', count: 0, fill: '#f97316' },
    { range: '80-100%', label: 'High', count: 0, fill: '#ef4444' },
  ];

  history.forEach((scan) => {
    scan.detections.forEach((det) => {
      const conf = det.man_made_confidence;
      if (conf >= 80) confidenceBuckets[3].count += 1;
      else if (conf >= 60) confidenceBuckets[2].count += 1;
      else if (conf >= 40) confidenceBuckets[1].count += 1;
      else confidenceBuckets[0].count += 1;
    });
  });

  return (
    <div className="space-y-6">
      {/* Hero Banner with concentric radar rings & red/green command aesthetics */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-2xl tactical-hero border border-neutral-800/90 shadow-2xl shadow-black/70">
        {/* Decorative concentric radar rings on the right */}
        <div
          aria-hidden="true"
          className="radar-rings pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full opacity-45"
        />
        <div className="tactical-rule absolute inset-x-0 top-0 opacity-90 pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-semibold mb-3">
              <Radar className="w-4 h-4 text-emerald-400" />
              <span>Hydrographic Acoustic Debris Intelligence</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight text-balance">
              Detect Man-Made Seabed Debris with Precision
            </h2>
            <p className="text-neutral-300 text-sm mt-3 leading-relaxed max-w-xl">
              Upload single echograms or entire survey folders to separate anthropogenic targets—pipelines, ghost nets, and wreckage—from natural rock outcrops and sand ripples.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-3 shrink-0">
            <button
              onClick={onNavigateToBulk}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2 shadow-xl shadow-red-950/60 border border-red-400/30 whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Analyze Bulk Folder</span>
            </button>
            <button
              onClick={onNavigateToAnalysis}
              className="px-5 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-bold text-sm transition-all border border-emerald-500/45 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Single Image Scan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-400">Total Scans Analyzed</span>
            <div className="p-2 rounded-lg bg-emerald-950/70 border border-emerald-800/40 text-emerald-400">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-white tabular-nums">
              {totalAnalyzed}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Side-Scan Sonar surveys processed
            </p>
          </div>
        </div>

        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors hover:!border-red-500/45">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-400">Potential Debris Detected</span>
            <div className="p-2 rounded-lg bg-red-950/70 border border-red-800/40 text-red-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-red-400 tabular-nums">
              {totalManMade}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Anthropogenic objects flagged
            </p>
          </div>
        </div>

        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-400">Natural Seabed Features</span>
            <div className="p-2 rounded-lg bg-emerald-950/70 border border-emerald-800/40 text-emerald-400">
              <Waves className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-emerald-400 tabular-nums">
              {totalNatural}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Boulders, ridges & ripple fields
            </p>
          </div>
        </div>

        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors hover:!border-amber-500/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-400">Requires Human Review</span>
            <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-800/40 text-amber-400">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-amber-400 tabular-nums">
              {imagesRequiringReview}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Scans awaiting expert check
            </p>
          </div>
        </div>
      </div>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Classification Distribution */}
        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white">Feature Classification Distribution</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Balance of flagged man-made debris vs natural seabed features
            </p>
          </div>

          {categoryData.length > 0 ? (
            <div className="h-56 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={4}
                    stroke="#060907"
                    strokeWidth={2}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d0b',
                      borderColor: '#26342d',
                      borderRadius: '10px',
                      color: '#f3f6f4',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2.5 ml-2 pr-4 text-xs shrink-0">
                {categoryData.map((item) => (
                  <div key={item.name} className="flex items-center gap-2 whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-neutral-300">{item.name}</span>
                    <span className="font-mono font-bold text-white tabular-nums ml-1">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-neutral-500 text-xs">
              <Waves className="w-8 h-8 mb-2 opacity-40 text-emerald-500" />
              <span>No feature data available yet</span>
              <span className="text-[11px] text-neutral-500 mt-1">
                Analyze an image or folder to populate charts
              </span>
            </div>
          )}
        </div>

        {/* Confidence Range Distribution */}
        <div className="tactical-card p-5 rounded-xl flex flex-col justify-between transition-colors">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white">Man-Made Confidence Spread</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Low likelihood (green) through high-confidence debris (red)
            </p>
          </div>

          {totalManMade + totalNatural + totalUncertain + totalArtifacts > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={confidenceBuckets}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <XAxis dataKey="range" stroke="#737373" fontSize={11} />
                  <YAxis stroke="#737373" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d0b',
                      borderColor: '#26342d',
                      borderRadius: '10px',
                      color: '#f3f6f4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {confidenceBuckets.map((entry, idx) => (
                      <Cell key={`bar-${idx}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-neutral-500 text-xs">
              <Clock className="w-8 h-8 mb-2 opacity-40 text-red-500" />
              <span>No confidence data recorded</span>
              <span className="text-[11px] text-neutral-500 mt-1">
                Run an analysis to measure confidence spread
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Recent Analysis Section */}
      <div className="tactical-card p-5 rounded-xl transition-colors">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white">Recent Sonar Inspections</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Latest analyzed echograms stored in browser memory
            </p>
          </div>
          <button
            onClick={onNavigateToAnalysis}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
          >
            <span>New Analysis</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-neutral-400 text-xs border border-dashed border-neutral-800 rounded-xl bg-black/35">
            <p className="text-neutral-300 font-medium">No sonar scans have been analyzed yet.</p>
            <p className="text-neutral-500 mt-1">
              Upload a folder, select an image, or try one of the sample echograms below.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => onLoadSample('pipe-debris')}
                className="px-3 py-1.5 rounded-lg bg-red-950/40 text-red-300 hover:bg-red-900/50 text-xs font-medium border border-red-800/50 transition-colors"
              >
                Pipeline Sample
              </button>
              <button
                onClick={() => onLoadSample('ghost-net')}
                className="px-3 py-1.5 rounded-lg bg-red-950/40 text-red-300 hover:bg-red-900/50 text-xs font-medium border border-red-800/50 transition-colors"
              >
                Ghost Net Sample
              </button>
              <button
                onClick={() => onLoadSample('rocky-outcrop')}
                className="px-3 py-1.5 rounded-lg bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50 text-xs font-medium border border-emerald-800/50 transition-colors"
              >
                Rocky Reef Sample
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-neutral-400 border-b border-neutral-800 font-mono">
                <tr>
                  <th className="pb-2.5 font-medium">Image Target</th>
                  <th className="pb-2.5 font-medium">Date & Time</th>
                  <th className="pb-2.5 font-medium">Objects</th>
                  <th className="pb-2.5 font-medium">Classification</th>
                  <th className="pb-2.5 font-medium">Max Confidence</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/60">
                {history.slice(0, 5).map((scan) => {
                  const maxConfidence = Math.max(
                    0,
                    ...scan.detections.map((d) => d.man_made_confidence),
                    scan.overall_man_made_confidence
                  );

                  return (
                    <tr
                      key={scan.id}
                      className="hover:bg-neutral-900/60 transition-colors group cursor-pointer"
                      onClick={() => onOpenAnalysis(scan.id)}
                    >
                      <td className="py-3 font-medium text-neutral-200 flex items-center gap-2.5">
                        <img
                          src={scan.image_data_url}
                          alt=""
                          className="w-10 h-7 object-cover rounded bg-black border border-neutral-800"
                        />
                        <span className="truncate max-w-[160px]">{scan.image_name}</span>
                      </td>
                      <td className="py-3 text-neutral-400 whitespace-nowrap">
                        {new Date(scan.timestamp).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 font-mono text-neutral-300 tabular-nums">
                        {scan.total_detected_objects}
                      </td>
                      <td className="py-3 font-medium">
                        <span
                          className={
                            scan.overall_classification.includes('Man-Made')
                              ? 'text-red-400'
                              : scan.overall_classification.includes('Natural')
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }
                        >
                          {scan.overall_classification}
                        </span>
                      </td>
                      <td
                        className={`py-3 font-mono font-bold tabular-nums ${
                          maxConfidence >= 80
                            ? 'text-red-400'
                            : maxConfidence >= 40
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {maxConfidence}%
                      </td>
                      <td className="py-3">
                        <span
                          className={`text-[11px] font-medium ${
                            scan.human_verification_required
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {scan.human_verification_required ? 'Needs Review' : 'Verified'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAnalysis(scan.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-black group-hover:border-emerald-400 font-semibold transition-colors"
                        >
                          Open View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
