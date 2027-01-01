import React, { useState } from 'react';
import {
  FileText,
  Download,
  FileSpreadsheet,
  Calendar,
  Globe,
  MapPin,
} from 'lucide-react';
import { CoordinateFormat, SonarAnalysisResult } from '../types/sonar';
import { exportAnalysisToPDF, exportAnalysisToCSV, SCIENTIFIC_DISCLAIMER } from '../utils/exportReport';
import {
  exportAnalysesToGeoJSON,
  exportAnalysesToKML,
  formatGeoSource,
  formatLatLon,
  isValidGeo,
} from '../utils/geo';

interface ReportsViewProps {
  history: SonarAnalysisResult[];
  coordinateFormat?: CoordinateFormat;
  onOpenAnalysis: (id: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  history,
  coordinateFormat = 'dd',
}) => {
  const [selectedScanId, setSelectedScanId] = useState<string>(
    history.length > 0 ? history[0].id : ''
  );

  const selectedScan = history.find((h) => h.id === selectedScanId) || history[0];

  if (!selectedScan) {
    return (
      <div className="tactical-card p-12 text-center rounded-2xl">
        <FileText className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white">No Survey Reports Available</h3>
        <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
          Execute an AI Side-Scan Sonar analysis first to generate hydrographic inspection reports and download PDF or CSV summaries.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and selector */}
      <div className="tactical-card relative flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
            <FileText className="w-5 h-5 text-emerald-400" />
            <span>Hydrographic Acoustic Survey Reports</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Generate formal documentation with full acoustic reasoning, detection coordinates, and human sign-off.
          </p>
        </div>

        {/* Scan Selector & Download Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {history.length > 1 && (
            <select
              value={selectedScanId}
              onChange={(e) => setSelectedScanId(e.target.value)}
              className="bg-[#040605] border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-emerald-500"
            >
              {history.map((h) => (
                <option key={h.id} value={h.id} className="bg-[#090d0b]">
                  {h.image_name} ({h.id})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => exportAnalysisToPDF(selectedScan, coordinateFormat)}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-950/60 transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF Report</span>
          </button>

          <button
            onClick={() => exportAnalysisToCSV(selectedScan)}
            className="px-4 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-neutral-200 font-medium text-xs border border-neutral-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export CSV</span>
          </button>

          {(selectedScan.geo || selectedScan.geoExtent) && (
            <>
              <button
                onClick={() =>
                  exportAnalysesToGeoJSON([selectedScan], selectedScan.image_name, {
                    includeApproximateDetections: Boolean(selectedScan.geoExtent),
                  })
                }
                className="px-3.5 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 font-medium text-xs border border-emerald-900/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Globe className="w-4 h-4 text-emerald-400" />
                <span>GeoJSON</span>
              </button>
              <button
                onClick={() =>
                  exportAnalysesToKML([selectedScan], selectedScan.image_name, {
                    includeApproximateDetections: Boolean(selectedScan.geoExtent),
                  })
                }
                className="px-3.5 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 font-medium text-xs border border-emerald-900/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Globe className="w-4 h-4 text-amber-400" />
                <span>KML</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Report Preview Document Card */}
      <div className="tactical-card relative p-8 rounded-2xl max-w-4xl mx-auto space-y-6 overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />

        {/* Document Header */}
        <div className="border-b border-neutral-800 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-wider mb-1">
              <span>SONAR AI · Hydrographic Inspection Document</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              Acoustic Debris Assessment Report
            </h1>
            <p className="text-xs text-neutral-400 mt-1 font-mono">
              Report Reference ID: {selectedScan.id}
            </p>
          </div>

          <div className="text-right text-xs text-neutral-400 space-y-1 font-mono">
            <div className="flex items-center sm:justify-end gap-1.5 text-neutral-200">
              <Calendar className="w-3.5 h-3.5 text-red-400" />
              <span>{new Date(selectedScan.timestamp).toLocaleString()}</span>
            </div>
            <div>Model: {selectedScan.model_used}</div>
            <div className="text-emerald-400">Engine Status: Complete</div>
          </div>
        </div>

        {/* Section 1: Survey Target Metadata */}
        <div>
          <h3 className="text-xs font-bold font-mono text-neutral-400 uppercase tracking-wider mb-3">
            01 · Target Echogram Metadata
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#040605] border border-neutral-800/90">
              <span className="text-neutral-500 block mb-1">Image Name</span>
              <span className="font-bold text-neutral-100 truncate block">{selectedScan.image_name}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#040605] border border-neutral-800/90">
              <span className="text-neutral-500 block mb-1">Dimensions</span>
              <span className="font-mono font-bold text-neutral-100 tabular-nums">
                {selectedScan.dimensions.width} × {selectedScan.dimensions.height} px
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#040605] border border-neutral-800/90">
              <span className="text-neutral-500 block mb-1">File Size</span>
              <span className="font-mono font-bold text-neutral-100 tabular-nums">
                {(selectedScan.file_size_bytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#040605] border border-neutral-800/90">
              <span className="text-neutral-500 block mb-1">Features Detected</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                {selectedScan.total_detected_objects}
              </span>
            </div>
          </div>

          {isValidGeo(selectedScan.geo) && (
            <div className="mt-3 p-3 rounded-lg bg-emerald-950/25 border border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-mono text-emerald-300 tabular-nums">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{formatLatLon(selectedScan.geo, coordinateFormat)}</span>
              </div>
              <div className="text-[11px] text-neutral-400 font-mono">
                Source: {formatGeoSource(selectedScan.geo.source)}
                {selectedScan.geo.depthM !== undefined ? ` · ${selectedScan.geo.depthM} m depth` : ''}
                {selectedScan.geo.recordedAt ? ` · ${new Date(selectedScan.geo.recordedAt).toLocaleString()}` : ''}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Sonar Image & Overall Classification */}
        <div>
          <h3 className="text-xs font-bold font-mono text-neutral-400 uppercase tracking-wider mb-3">
            02 · Visual Echogram & Overall Assessment
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2 relative rounded-xl overflow-hidden border border-neutral-800 bg-black">
              <img
                src={selectedScan.image_data_url}
                alt={selectedScan.image_name}
                className="w-full h-56 object-cover"
              />
              <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/85 rounded text-[10px] font-mono text-emerald-400 border border-neutral-800">
                Echogram Preview · Acoustic Swath Record
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#040605] border border-neutral-800 space-y-3">
              <div>
                <span className="text-[11px] text-neutral-400 font-medium">Primary Classification</span>
                <div
                  className={`text-base font-bold mt-0.5 ${
                    selectedScan.overall_classification.includes('Man-Made')
                      ? 'text-red-400'
                      : selectedScan.overall_classification.includes('Natural')
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {selectedScan.overall_classification}
                </div>
              </div>

              <div>
                <span className="text-[11px] text-neutral-400 font-medium">Man-Made Confidence</span>
                <div className="text-2xl font-bold font-mono text-white tabular-nums">
                  {selectedScan.overall_man_made_confidence}%
                </div>
              </div>

              <div>
                <span className="text-[11px] text-neutral-400 font-medium">Human Review Flag</span>
                <div className="text-xs font-semibold text-neutral-300 mt-0.5">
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
          <h3 className="text-xs font-bold font-mono text-neutral-400 uppercase tracking-wider mb-2">
            03 · Acoustic Interpretation Summary
          </h3>
          <div className="p-4 rounded-xl bg-[#040605] border border-neutral-800/90 text-xs text-neutral-200 leading-relaxed">
            {selectedScan.image_summary}
          </div>
        </div>

        {/* Section 4: Object-Level Breakdown Table */}
        <div>
          <h3 className="text-xs font-bold font-mono text-neutral-400 uppercase tracking-wider mb-3">
            04 · Itemized Object Detections & Signatures
          </h3>
          {selectedScan.detections.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#040605] text-neutral-500 text-xs text-center border border-neutral-800">
              No localized target objects identified in this survey scan.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedScan.detections.map((det) => (
                <div
                  key={det.object_id}
                  className="p-3.5 rounded-xl bg-[#040605] border border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-emerald-400 text-[11px]">
                        Target #{det.object_id}
                      </span>
                      <span className="font-bold text-white text-sm">
                        {det.object_category}
                      </span>
                      <span
                        className={`font-semibold ${
                          det.classification === 'Man-Made'
                            ? 'text-red-400'
                            : det.classification === 'Natural'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        ({det.classification} · {det.man_made_confidence}%)
                      </span>
                    </div>
                    <p className="text-neutral-300 text-xs mt-1">
                      <span className="text-neutral-500 font-medium">Signature: </span>
                      {det.description}
                    </p>
                    <p className="text-neutral-400 text-xs">
                      <span className="text-neutral-500 font-medium">Reasoning: </span>
                      {det.reasoning}
                    </p>
                  </div>

                  <div className="shrink-0 text-right md:border-l md:border-neutral-800 md:pl-4">
                    <span className="text-[10px] text-neutral-500 uppercase font-mono block">Human Verification</span>
                    <span
                      className={`text-xs font-semibold ${
                        det.human_review === 'Confirmed Man-Made'
                          ? 'text-red-400'
                          : det.human_review === 'Confirmed Natural'
                          ? 'text-emerald-400'
                          : det.human_review === 'Uncertain'
                          ? 'text-amber-400'
                          : 'text-neutral-400'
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
        <div className="pt-4 border-t border-neutral-800 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-1">
              Technical Limitations
            </h4>
            <ul className="text-xs text-neutral-400 list-disc list-inside space-y-1">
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
