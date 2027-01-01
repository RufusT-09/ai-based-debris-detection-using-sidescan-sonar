import React, { useState } from 'react';
import {
  History,
  Search,
  Trash2,
  Download,
  Clock,
  MapPin,
} from 'lucide-react';
import { CoordinateFormat, SonarAnalysisResult } from '../types/sonar';
import { exportAnalysisToCSV } from '../utils/exportReport';
import { formatLatLon, isValidGeo } from '../utils/geo';

interface DetectionHistoryProps {
  history: SonarAnalysisResult[];
  coordinateFormat?: CoordinateFormat;
  onOpenAnalysis: (id: string) => void;
  onDeleteAnalysis: (id: string) => void;
  onClearHistory: () => void;
}

export const DetectionHistory: React.FC<DetectionHistoryProps> = ({
  history,
  coordinateFormat = 'dd',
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
      <div className="tactical-card relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
            <History className="w-5 h-5 text-emerald-400" />
            <span>Detection History & Inspection Records</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Browse and reopen acoustic scans analyzed in this session ({history.length} records).
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={onClearHistory}
              className="px-3 py-1.5 rounded-lg bg-red-950/45 hover:bg-red-900/60 text-red-300 border border-red-800/70 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Clear All Records
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 bg-[#090d0b] border border-neutral-800/90 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by file name, category, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#040605] border border-neutral-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#040605] rounded-lg border border-neutral-800">
          <button
            onClick={() => setClassificationFilter('all')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              classificationFilter === 'all'
                ? 'bg-neutral-800 text-white font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setClassificationFilter('man-made')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              classificationFilter === 'man-made'
                ? 'bg-red-950/80 text-red-300 font-semibold border border-red-800/70'
                : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
            }`}
          >
            Man-Made
          </button>
          <button
            onClick={() => setClassificationFilter('natural')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              classificationFilter === 'natural'
                ? 'bg-emerald-950/80 text-emerald-300 font-semibold border border-emerald-800/70'
                : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
            }`}
          >
            Natural
          </button>
          <button
            onClick={() => setClassificationFilter('unknown')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              classificationFilter === 'unknown'
                ? 'bg-amber-950/80 text-amber-300 font-semibold border border-amber-800/70'
                : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
            }`}
          >
            Uncertain
          </button>
        </div>
      </div>

      {/* History Table */}
      {filteredHistory.length === 0 ? (
        <div className="py-16 text-center bg-[#090d0b] rounded-2xl border border-neutral-800/80">
          <Clock className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-neutral-300">No Records Found</h4>
          <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
            {history.length === 0
              ? 'No sonar inspections have been recorded yet. Analyze an image to populate history.'
              : 'No scans match your current search query or filter.'}
          </p>
        </div>
      ) : (
        <div className="tactical-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-neutral-400 border-b border-neutral-800 uppercase tracking-wider font-mono bg-[#040605]">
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
              <tbody className="divide-y divide-neutral-800/70">
                {filteredHistory.map((scan) => {
                  const maxConfidence = Math.max(
                    0,
                    ...scan.detections.map((d) => d.man_made_confidence),
                    scan.overall_man_made_confidence
                  );

                  return (
                    <tr
                      key={scan.id}
                      className="hover:bg-emerald-950/15 transition-colors cursor-pointer"
                      onClick={() => onOpenAnalysis(scan.id)}
                    >
                      <td className="py-3 px-4 font-medium text-neutral-200 flex items-center gap-3">
                        <img
                          src={scan.image_data_url}
                          alt=""
                          className="w-12 h-9 object-cover rounded bg-black border border-neutral-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-neutral-100 truncate max-w-[200px]">
                            {scan.image_name}
                          </div>
                          <div className="text-[10px] text-neutral-500 font-mono mt-0.5 tabular-nums">
                            {scan.id} · {(scan.file_size_bytes / 1024).toFixed(1)} KB
                          </div>
                          {isValidGeo(scan.geo) && (
                            <div className="text-[10px] text-emerald-400 font-mono mt-0.5 flex items-center gap-1 tabular-nums">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span>{formatLatLon(scan.geo, coordinateFormat)}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-neutral-400 whitespace-nowrap font-mono">
                        {new Date(scan.timestamp).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="py-3 px-4 font-mono font-medium text-neutral-200 tabular-nums">
                        {scan.total_detected_objects}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            scan.overall_classification.includes('Man-Made')
                              ? 'text-red-400'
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
                          className={`text-[11px] font-medium font-mono ${
                            scan.human_verification_required
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {scan.human_verification_required ? 'Pending Review' : 'Verified'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => exportAnalysisToCSV(scan)}
                            title="Export CSV"
                            className="p-1.5 rounded hover:bg-neutral-900 text-neutral-400 hover:text-emerald-400 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteAnalysis(scan.id)}
                            title="Delete Record"
                            className="p-1.5 rounded hover:bg-neutral-900 text-neutral-400 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenAnalysis(scan.id)}
                            className="px-2.5 py-1 rounded bg-[#040605] border border-emerald-800/70 text-emerald-400 hover:bg-emerald-500 hover:text-black font-semibold transition-colors"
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
