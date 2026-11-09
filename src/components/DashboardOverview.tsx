import React from 'react';
import {
  FolderKanban,
  AlertTriangle,
  Waves,
  Eye,
  ArrowRight,
  Clock,
  Sparkles,
  FileCheck,
  ChevronRight,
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
  onLoadSample: (sampleId: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  history,
  onOpenAnalysis,
  onNavigateToAnalysis,
  onLoadSample,
}) => {
  // Aggregate real statistics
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
      // If human reviewed, take human review into account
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

  // Chart data
  const categoryData = [
    { name: 'Man-Made Debris', value: totalManMade, color: '#ef4444' },
    { name: 'Natural Seabed', value: totalNatural, color: '#10b981' },
    { name: 'Uncertain / Ambiguous', value: totalUncertain, color: '#f59e0b' },
    { name: 'Acoustic Artifacts', value: totalArtifacts, color: '#94a3b8' },
  ].filter((d) => d.value > 0);

  // Confidence spread
  const confidenceBuckets = [
    { range: '0-39%', label: 'Low', count: 0 },
    { range: '40-59%', label: 'Uncertain', count: 0 },
    { range: '60-79%', label: 'Moderate', count: 0 },
    { range: '80-100%', label: 'High', count: 0 },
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
      {/* Hero Welcome & Quick Start Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/60 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold tracking-wider uppercase mb-2">
            <Waves className="w-4 h-4" />
            <span>Intelligent Hydrographic Acoustic Inspection</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Autonomous Underwater Debris Detection
          </h2>
          <p className="text-slate-300 text-sm mt-2 leading-relaxed">
            Upload side-scan sonar waterfall imagery to distinguish anthropogenic targets—such as discarded pipelines, lost ghost nets, and maritime wreckage—from natural rock outcrops and ripple sediment.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch gap-3 shrink-0">
          <button
            onClick={onNavigateToAnalysis}
            className="px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 whitespace-nowrap"
          >
            <span>Analyze Sonar Image</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onLoadSample('pipe-debris')}
            className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-colors border border-slate-700 flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>Load Demo Pipeline</span>
          </button>
        </div>
      </div>

      {/* Summary Stat Cards (4 Cards Required) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total Scans Analyzed</span>
            <div className="p-2 rounded-lg bg-cyan-950 text-cyan-400">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-white tabular-nums">
              {totalAnalyzed}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Side-Scan Sonar surveys processed
            </p>
          </div>
        </div>

        {/* Card 2 */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Potential Debris Detected</span>
            <div className="p-2 rounded-lg bg-rose-950 text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-rose-400 tabular-nums">
              {totalManMade}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Anthropogenic objects identified
            </p>
          </div>
        </div>

        {/* Card 3 */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Natural Seabed Features</span>
            <div className="p-2 rounded-lg bg-emerald-950 text-emerald-400">
              <Waves className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-emerald-400 tabular-nums">
              {totalNatural}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Boulders, ridges & ripple fields
            </p>
          </div>
        </div>

        {/* Card 4 */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Requires Human Review</span>
            <div className="p-2 rounded-lg bg-amber-950 text-amber-400">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold font-mono text-amber-400 tabular-nums">
              {imagesRequiringReview}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Scans with ambiguous acoustic returns
            </p>
          </div>
        </div>
      </div>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Classification Distribution */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">Feature Classification Distribution</h3>
              <p className="text-xs text-slate-400 mt-0.5">Ratio of identified man-made debris vs natural features</p>
            </div>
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
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 ml-2 pr-4 text-xs">
                {categoryData.map((item) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-300">{item.name}:</span>
                    <span className="font-mono font-bold text-white tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-slate-500 text-xs">
              <Waves className="w-8 h-8 mb-2 opacity-40" />
              <span>No feature data available yet</span>
              <span className="text-[11px] text-slate-500 mt-1">Analyze an image to populate charts</span>
            </div>
          )}
        </div>

        {/* Confidence Range Distribution */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">Man-Made Confidence Spread</h3>
              <p className="text-xs text-slate-400 mt-0.5">Distribution of AI confidence across detected features</p>
            </div>
          </div>

          {totalManMade + totalNatural + totalUncertain + totalArtifacts > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={confidenceBuckets} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="range" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-slate-500 text-xs">
              <Clock className="w-8 h-8 mb-2 opacity-40" />
              <span>No confidence data recorded</span>
              <span className="text-[11px] text-slate-500 mt-1">Run an analysis to measure confidence spread</span>
            </div>
          )}
        </div>
      </div>

      {/* Recent Analysis Section */}
      <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white">Recent Sonar Inspections</h3>
            <p className="text-xs text-slate-400 mt-0.5">Recently analyzed echograms stored in local memory</p>
          </div>
          <button
            onClick={onNavigateToAnalysis}
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
          >
            <span>New Analysis</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-xs border border-dashed border-slate-800 rounded-lg">
            <p>No sonar scans have been analyzed yet.</p>
            <p className="text-slate-500 mt-1">Upload an image or load one of the provided hackathon sample echograms.</p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                onClick={() => onLoadSample('pipe-debris')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-cyan-400 hover:bg-slate-700 text-xs font-medium border border-slate-700"
              >
                Pipeline Sample
              </button>
              <button
                onClick={() => onLoadSample('ghost-net')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-cyan-400 hover:bg-slate-700 text-xs font-medium border border-slate-700"
              >
                Ghost Net Sample
              </button>
              <button
                onClick={() => onLoadSample('rocky-outcrop')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-cyan-400 hover:bg-slate-700 text-xs font-medium border border-slate-700"
              >
                Rocky Reef Sample
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800 uppercase tracking-wider font-mono">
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
              <tbody className="divide-y divide-slate-800/60">
                {history.slice(0, 5).map((scan) => {
                  const maxConfidence = Math.max(
                    0,
                    ...scan.detections.map((d) => d.man_made_confidence),
                    scan.overall_man_made_confidence
                  );

                  return (
                    <tr
                      key={scan.id}
                      className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => onOpenAnalysis(scan.id)}
                    >
                      <td className="py-3 font-medium text-slate-200 flex items-center gap-2">
                        <img
                          src={scan.image_data_url}
                          alt=""
                          className="w-9 h-7 object-cover rounded bg-slate-950 border border-slate-800"
                        />
                        <span className="truncate max-w-[160px]">{scan.image_name}</span>
                      </td>
                      <td className="py-3 text-slate-400 whitespace-nowrap">
                        {new Date(scan.timestamp).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 font-mono text-slate-300">
                        {scan.total_detected_objects}
                      </td>
                      <td className="py-3 font-medium">
                        <span
                          className={
                            scan.overall_classification.includes('Man-Made')
                              ? 'text-rose-400'
                              : scan.overall_classification.includes('Natural')
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }
                        >
                          {scan.overall_classification}
                        </span>
                      </td>
                      <td className="py-3 font-mono font-bold text-white tabular-nums">
                        {maxConfidence}%
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                            scan.human_verification_required
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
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
                          className="px-2.5 py-1 rounded bg-slate-800 text-cyan-400 group-hover:bg-cyan-500 group-hover:text-slate-950 font-medium transition-colors"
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
