import React, { useState } from 'react';
import {
  FileText,
  Download,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Waves,
  ShieldAlert,
  Info,
  Calendar,
  Layers,
} from 'lucide-react';
import { SonarAnalysisResult } from '../types/sonar';
import { exportAnalysisToPDF, exportAnalysisToCSV, SCIENTIFIC_DISCLAIMER } from '../utils/exportReport';

interface ReportsViewProps {
  history: SonarAnalysisResult[];
  onOpenAnalysis: (id: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ history, onOpenAnalysis }) => {
  const [selectedScanId, setSelectedScanId] = useState<string>(
    history.length > 0 ? history[0].id : ''
  );

  const selectedScan = history.find((h) => h.id === selectedScanId) || history[0];

  if (!selectedScan) {
    return (
      <div className="p-12 text-center bg-slate-900/60 rounded-2xl border border-slate-800">
        <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white">No Survey Reports Available</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
          Execute an AI Side-Scan Sonar analysis first to generate hydrographic inspection reports and download PDF or CSV summaries.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-cyan-400" />
            <span>Hydrographic Acoustic Survey Reports</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Generate formal documentation with full acoustic reasoning, detection coordinates, and human sign-off.
          </p>
        </div>

        {/* Scan Selector & Download Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {history.length > 1 && (
            <select
              value={selectedScanId}
              onChange={(e) => setSelectedScanId(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {history.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.image_name} ({h.id})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => exportAnalysisToPDF(selectedScan)}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF Report</span>
          </button>

          <button
            onClick={() => exportAnalysisToCSV(selectedScan)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700 flex items-center gap-2 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Report Preview Document Card */}
      <div className="p-8 rounded-2xl bg-slate-900/95 border border-slate-800 shadow-2xl max-w-4xl mx-auto space-y-6">
        {/* Document Header */}
        <div className="border-b border-slate-800 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
              <span>SONAR AI · Hydrographic Inspection Document</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              Acoustic Debris Assessment Report
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Report Reference ID: {selectedScan.id}
            </p>
          </div>

          <div className="text-right text-xs text-slate-400 space-y-1 font-mono">
            <div className="flex items-center sm:justify-end gap-1.5 text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>{new Date(selectedScan.timestamp).toLocaleString()}</span>
            </div>
            <div>Model: {selectedScan.model_used}</div>
            <div>Engine Status: Complete</div>
          </div>
        </div>

        {/* Section 1: Survey Target Metadata */}
        <div>
          <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider mb-3">
            01 · Target Echogram Metadata
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800/80">
              <span className="text-slate-500 block mb-1">Image Name</span>
              <span className="font-bold text-slate-200 truncate block">{selectedScan.image_name}</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800/80">
              <span className="text-slate-500 block mb-1">Dimensions</span>
              <span className="font-mono font-bold text-slate-200">
                {selectedScan.dimensions.width} x {selectedScan.dimensions.height} px
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800/80">
              <span className="text-slate-500 block mb-1">File Size</span>
              <span className="font-mono font-bold text-slate-200">
                {(selectedScan.file_size_bytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800/80">
              <span className="text-slate-500 block mb-1">Features Detected</span>
              <span className="font-mono font-bold text-cyan-400">
                {selectedScan.total_detected_objects}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Sonar Image & Overall Classification */}
        <div>
          <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider mb-3">
            02 · Visual Echogram & Overall Assessment
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2 relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <img
                src={selectedScan.image_data_url}
                alt={selectedScan.image_name}
                className="w-full h-56 object-cover"
              />
              <div className="absolute bottom-2 left-2 px-2 py-1 bg-slate-950/80 rounded text-[10px] font-mono text-cyan-400 border border-slate-800">
                Echogram Preview · Acoustic Swath Record
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <div>
                <span className="text-[11px] text-slate-400 font-medium">Primary Classification</span>
                <div
                  className={`text-base font-bold mt-0.5 ${
                    selectedScan.overall_classification.includes('Man-Made')
                      ? 'text-rose-400'
                      : selectedScan.overall_classification.includes('Natural')
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {selectedScan.overall_classification}
                </div>
              </div>

              <div>
                <span className="text-[11px] text-slate-400 font-medium">Man-Made Confidence</span>
                <div className="text-2xl font-bold font-mono text-white tabular-nums">
                  {selectedScan.overall_man_made_confidence}%
                </div>
              </div>

              <div>
                <span className="text-[11px] text-slate-400 font-medium">Human Review Flag</span>
                <div className="text-xs font-semibold text-slate-300 mt-0.5">
                  {selectedScan.human_verification_required
                    ? 'Review Required'
                    : 'Discretionary / Low Urgency'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: AI Executive Acoustic Interpretation */}
        <div>
          <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider mb-2">
            03 · Acoustic Interpretation Summary
          </h3>
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs text-slate-200 leading-relaxed">
            {selectedScan.image_summary}
          </div>
        </div>

        {/* Section 4: Object-Level Breakdown Table */}
        <div>
          <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider mb-3">
            04 · Itemized Object Detections & Signatures
          </h3>
          {selectedScan.detections.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-950/50 text-slate-500 text-xs text-center border border-slate-800">
              No localized target objects identified in this survey scan.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedScan.detections.map((det) => (
                <div
                  key={det.object_id}
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono font-bold bg-slate-800 text-cyan-300 border border-slate-700 text-[11px]">
                        Target #{det.object_id}
                      </span>
                      <span className="font-bold text-white text-sm">
                        {det.object_category}
                      </span>
                      <span
                        className={`font-semibold ${
                          det.classification === 'Man-Made'
                            ? 'text-rose-400'
                            : det.classification === 'Natural'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        ({det.classification} · {det.man_made_confidence}%)
                      </span>
                    </div>
                    <p className="text-slate-300 text-xs mt-1">
                      <span className="text-slate-400 font-medium">Signature: </span>
                      {det.description}
                    </p>
                    <p className="text-slate-400 text-xs">
                      <span className="text-slate-500 font-medium">Reasoning: </span>
                      {det.reasoning}
                    </p>
                  </div>

                  <div className="shrink-0 text-right md:border-l md:border-slate-800 md:pl-4">
                    <span className="text-[10px] text-slate-500 uppercase font-mono block">Human Verification</span>
                    <span
                      className={`text-xs font-semibold ${
                        det.human_review === 'Confirmed Man-Made'
                          ? 'text-rose-400'
                          : det.human_review === 'Confirmed Natural'
                          ? 'text-emerald-400'
                          : det.human_review === 'Uncertain'
                          ? 'text-amber-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {det.human_review || 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 5: Limitations & Disclaimer */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Technical Limitations
            </h4>
            <ul className="text-xs text-slate-400 list-disc list-inside space-y-1">
              {selectedScan.limitations.map((lim, idx) => (
                <li key={idx}>{lim}</li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-900/40 text-[11px] text-amber-300 leading-relaxed">
            <span className="font-bold text-amber-400 block mb-0.5">Scientific Responsibility Notice:</span>
            {SCIENTIFIC_DISCLAIMER}
          </div>
        </div>
      </div>
    </div>
  );
};
