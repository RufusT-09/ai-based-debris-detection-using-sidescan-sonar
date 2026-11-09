import React, { useState } from 'react';
import {
  History,
  Search,
  Filter,
  Eye,
  Trash2,
  Download,
  AlertTriangle,
  Waves,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { SonarAnalysisResult } from '../types/sonar';
import { exportAnalysisToCSV } from '../utils/exportReport';

interface DetectionHistoryProps {
  history: SonarAnalysisResult[];
  onOpenAnalysis: (id: string) => void;
  onDeleteAnalysis: (id: string) => void;
  onClearHistory: () => void;
}

export const DetectionHistory: React.FC<DetectionHistoryProps> = ({
  history,
  onOpenAnalysis,
  onDeleteAnalysis,
  onClearHistory,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [classificationFilter, setClassificationFilter] = useState<string>('all');

  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.image_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.image_summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.detections.some((d) => d.object_category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesClass =
      classificationFilter === 'all'
        ? true
        : classificationFilter === 'man-made'
        ? item.overall_classification.toLowerCase().includes('man-made')
        : classificationFilter === 'natural'
        ? item.overall_classification.toLowerCase().includes('natural')
        : item.overall_classification.toLowerCase().includes('unknown');

    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-cyan-400" />
            <span>Detection History & Inspection Records</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Browse and reopen acoustic scans analyzed in this session ({history.length} records).
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={onClearHistory}
              className="px-3 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-900/60 text-xs font-medium transition-colors"
            >
              Clear All Records
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by file name, category, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800">
          <button
            onClick={() => setClassificationFilter('all')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              classificationFilter === 'all'
                ? 'bg-slate-800 text-white font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setClassificationFilter('man-made')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              classificationFilter === 'man-made'
                ? 'bg-rose-950 text-rose-300 font-bold border border-rose-800'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Man-Made
          </button>
          <button
            onClick={() => setClassificationFilter('natural')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              classificationFilter === 'natural'
                ? 'bg-emerald-950 text-emerald-300 font-bold border border-emerald-800'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Natural
          </button>
          <button
            onClick={() => setClassificationFilter('unknown')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              classificationFilter === 'unknown'
                ? 'bg-amber-950 text-amber-300 font-bold border border-amber-800'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Uncertain
          </button>
        </div>
      </div>

      {/* History Table */}
      {filteredHistory.length === 0 ? (
        <div className="py-16 text-center bg-slate-900/40 rounded-2xl border border-slate-800/80">
          <Clock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-slate-300">No Records Found</h4>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {history.length === 0
              ? 'No sonar inspections have been recorded yet. Analyze an image to populate history.'
              : 'No scans match your current search query or filter.'}
          </p>
        </div>
      ) : (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800 uppercase tracking-wider font-mono bg-slate-950/60">
                <tr>
                  <th className="py-3 px-4 font-medium">Echogram</th>
                  <th className="py-3 px-4 font-medium">Date & Time</th>
                  <th className="py-3 px-4 font-medium">Features</th>
                  <th className="py-3 px-4 font-medium">Classification</th>
                  <th className="py-3 px-4 font-medium">Confidence</th>
                  <th className="py-3 px-4 font-medium">Review Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredHistory.map((scan) => {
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
                      <td className="py-3 px-4 font-medium text-slate-200 flex items-center gap-3">
                        <img
                          src={scan.image_data_url}
                          alt=""
                          className="w-12 h-9 object-cover rounded bg-slate-950 border border-slate-800 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-100 truncate max-w-[200px]">
                            {scan.image_name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            ID: {scan.id} · {(scan.file_size_bytes / 1024).toFixed(1)} KB
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                        {new Date(scan.timestamp).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="py-3 px-4 font-mono font-medium text-slate-200">
                        {scan.total_detected_objects}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            scan.overall_classification.includes('Man-Made')
                              ? 'text-rose-400'
                              : scan.overall_classification.includes('Natural')
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {scan.overall_classification}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-white tabular-nums">
                        {maxConfidence}%
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                            scan.human_verification_required
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {scan.human_verification_required ? 'Pending Review' : 'Verified'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => exportAnalysisToCSV(scan)}
                            title="Export CSV"
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-emerald-400 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteAnalysis(scan.id)}
                            title="Delete Record"
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenAnalysis(scan.id)}
                            className="px-2.5 py-1 rounded bg-slate-800 text-cyan-400 hover:bg-cyan-500 hover:text-slate-950 font-medium transition-colors"
                          >
                            Open
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
