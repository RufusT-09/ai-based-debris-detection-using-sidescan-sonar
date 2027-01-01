import React, { useMemo, useRef, useState } from 'react';
import {
  FolderUp,
  Files,
  Play,
  Pause,
  Square,
  RotateCcw,
  Trash2,
  Download,
  FileSpreadsheet,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Waves,
  LayoutGrid,
  List,
  ArrowUpDown,
  Eye,
  FolderOpen,
  RefreshCw,
  HelpCircle,
  MapPin,
  Upload,
  Globe,
} from 'lucide-react';
import {
  BulkQueueItem,
  GeoLocation,
  SonarAnalysisResult,
  SonarSettings,
} from '../types/sonar';
import {
  DiscoveredFile,
  extractFilesFromDataTransfer,
  formatBytes,
  isSupportedSonarFile,
} from '../utils/fileLoader';
import {
  SCIENTIFIC_DISCLAIMER,
  exportBatchToCSV,
  exportBatchToPDF,
} from '../utils/exportReport';
import {
  GeoCsvMatchResult,
  exportAnalysesToGeoJSON,
  exportAnalysesToKML,
  formatGeoSource,
  formatLatLon,
  matchGeoCsvToFiles,
  parseGeoCsv,
  validateGeoInput,
} from '../utils/geo';

type BulkFilter = 'all' | 'high' | 'review' | 'natural' | 'pending' | 'error';
type BulkSort = 'confidence-desc' | 'folder-order' | 'detections-desc' | 'name-asc';

interface BulkFolderAnalysisProps {
  queue: BulkQueueItem[];
  folderName: string;
  skippedCount: number;
  isRunning: boolean;
  isPaused: boolean;
  concurrency: number;
  priorityThreshold: number;
  settings: SonarSettings;
  onAddFiles: (files: DiscoveredFile[], detectedFolderName: string, skipped: number) => void;
  onLoadDemoFolder: () => void;
  onStart: () => void;
  onPauseToggle: () => void;
  onStop: () => void;
  onRetryFailed: () => void;
  onClearQueue: () => void;
  onRemoveItem: (id: string) => void;
  onChangeConcurrency: (n: number) => void;
  onChangePriorityThreshold: (val: number) => void;
  onInspectResult: (result: SonarAnalysisResult) => void;
  defaultGeo?: GeoLocation;
  onChangeDefaultGeo: (geo: GeoLocation | undefined) => void;
  onApplyGeoCsvMap: (matched: Map<string, GeoLocation>) => void;
}

export const BulkFolderAnalysis: React.FC<BulkFolderAnalysisProps> = ({
  queue,
  folderName,
  skippedCount,
  isRunning,
  isPaused,
  concurrency,
  priorityThreshold,
  settings,
  onAddFiles,
  onLoadDemoFolder,
  onStart,
  onPauseToggle,
  onStop,
  onRetryFailed,
  onClearQueue,
  onRemoveItem,
  onChangeConcurrency,
  onChangePriorityThreshold,
  onInspectResult,
  defaultGeo,
  onChangeDefaultGeo,
  onApplyGeoCsvMap,
}) => {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const geoCsvInputRef = useRef<HTMLInputElement>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [filter, setFilter] = useState<BulkFilter>('all');
  const [sortBy, setSortBy] = useState<BulkSort>('confidence-desc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);

  // Batch geo-referencing UI state (client-side only)
  const [defLat, setDefLat] = useState(defaultGeo ? String(defaultGeo.latitude) : '');
  const [defLon, setDefLon] = useState(defaultGeo ? String(defaultGeo.longitude) : '');
  const [defDepth, setDefDepth] = useState(defaultGeo?.depthM !== undefined ? String(defaultGeo.depthM) : '');
  const [defErrors, setDefErrors] = useState<{ latitude?: string; longitude?: string; depthM?: string }>({});
  const [defSaved, setDefSaved] = useState<string | null>(null);
  const [csvStatus, setCsvStatus] = useState<{
    fileName: string;
    match: GeoCsvMatchResult;
    errors: string[];
  } | null>(null);

  const coordinateFormat = settings.coordinateFormat || 'dd';

  const handleApplyDefaultGeo = () => {
    setDefSaved(null);
    const res = validateGeoInput(defLat, defLon, {
      depthRaw: defDepth,
      source: 'batch-default',
    });
    if (!res.valid || !res.geo) {
      setDefErrors(res.errors);
      return;
    }
    setDefErrors({});
    onChangeDefaultGeo(res.geo);
    setDefSaved('Default batch location saved locally.');
  };

  const handleClearDefaultGeo = () => {
    setDefLat('');
    setDefLon('');
    setDefDepth('');
    setDefErrors({});
    setDefSaved(null);
    onChangeDefaultGeo(undefined);
  };

  const handleGeoCsvChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const text = await file.text();
    const parsed = parseGeoCsv(text);
    const match = matchGeoCsvToFiles(
      parsed.rows,
      queue.map((q) => ({ fileName: q.fileName, relativePath: q.relativePath }))
    );

    setCsvStatus({
      fileName: file.name,
      match,
      errors: parsed.errors,
    });

    if (match.matched.size > 0) {
      onApplyGeoCsvMap(match.matched);
    }
  };

  const processDiscoveredFiles = (discovered: DiscoveredFile[], fallbackName: string) => {
    setUploadWarning(null);
    const valid = discovered.filter((d) => isSupportedSonarFile(d.file));
    const skipped = discovered.length - valid.length;

    if (valid.length === 0) {
      setUploadWarning(
        'No supported sonar image files (PNG, JPG, JPEG, WEBP, TIFF) were found in the selection.'
      );
      return;
    }

    const firstPath = valid[0].relativePath || '';
    const pathParts = firstPath.split('/').filter(Boolean);
    const derivedName = pathParts.length > 1 ? pathParts[0] : fallbackName;

    valid.sort((a, b) => a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true }));

    onAddFiles(valid, derivedName, skipped);
  };

  const handleFolderInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const discovered: DiscoveredFile[] = fileList.map((file) => ({
      file,
      relativePath: (file as any).webkitRelativePath || file.name,
    }));
    processDiscoveredFiles(discovered, 'Uploaded Sonar Folder');
    e.target.value = '';
  };

  const handleFilesInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const discovered: DiscoveredFile[] = fileList.map((file) => ({
      file,
      relativePath: file.name,
    }));
    processDiscoveredFiles(discovered, `${fileList.length} Selected Scans`);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const discovered = await extractFilesFromDataTransfer(e.dataTransfer);
    if (discovered.length === 0) return;
    processDiscoveredFiles(discovered, 'Dropped Sonar Folder');
  };

  // Live batch metrics
  const metrics = useMemo(() => {
    const total = queue.length;
    const completed = queue.filter((i) => i.status === 'completed');
    const analyzing = queue.filter((i) => i.status === 'analyzing');
    const queued = queue.filter((i) => i.status === 'queued');
    const errored = queue.filter((i) => i.status === 'error');

    const highConfidence = completed.filter(
      (i) => i.peakManMadeConfidence >= priorityThreshold
    );
    const needsReview = completed.filter(
      (i) =>
        i.peakManMadeConfidence < priorityThreshold &&
        i.peakManMadeConfidence >= settings.uncertainThreshold
    );
    const naturalLow = completed.filter(
      (i) => i.peakManMadeConfidence < settings.uncertainThreshold
    );

    const processedCount = completed.length + errored.length;
    const progressPct = total > 0 ? Math.round((processedCount / total) * 100) : 0;

    return {
      total,
      completed,
      analyzing,
      queued,
      errored,
      highConfidence,
      needsReview,
      naturalLow,
      processedCount,
      progressPct,
    };
  }, [queue, priorityThreshold, settings.uncertainThreshold]);

  // Rank map based on peak man-made confidence across completed items
  const rankMap = useMemo(() => {
    const map = new Map<string, number>();
    const ranked = [...metrics.completed].sort((a, b) => {
      if (b.peakManMadeConfidence !== a.peakManMadeConfidence) {
        return b.peakManMadeConfidence - a.peakManMadeConfidence;
      }
      const detB = b.result?.total_detected_objects || 0;
      const detA = a.result?.total_detected_objects || 0;
      return detB - detA;
    });
    ranked.forEach((item, idx) => map.set(item.id, idx + 1));
    return map;
  }, [metrics.completed]);

  const filteredAndSorted = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const filtered = queue.filter((item) => {
      if (filter === 'high') {
        if (item.status !== 'completed' || item.peakManMadeConfidence < priorityThreshold) {
          return false;
        }
      } else if (filter === 'review') {
        if (
          item.status !== 'completed' ||
          item.peakManMadeConfidence >= priorityThreshold ||
          item.peakManMadeConfidence < settings.uncertainThreshold
        ) {
          return false;
        }
      } else if (filter === 'natural') {
        if (item.status !== 'completed' || item.peakManMadeConfidence >= settings.uncertainThreshold) {
          return false;
        }
      } else if (filter === 'pending') {
        if (item.status !== 'queued' && item.status !== 'analyzing') {
          return false;
        }
      } else if (filter === 'error') {
        if (item.status !== 'error') {
          return false;
        }
      }

      if (query) {
        const matchesName =
          item.fileName.toLowerCase().includes(query) ||
          item.relativePath.toLowerCase().includes(query);
        const matchesResult =
          item.result?.overall_classification.toLowerCase().includes(query) ||
          item.result?.image_summary.toLowerCase().includes(query) ||
          item.result?.detections.some((d) =>
            d.object_category.toLowerCase().includes(query)
          );
        if (!matchesName && !matchesResult) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'folder-order') {
        return a.orderIndex - b.orderIndex;
      }
      if (sortBy === 'name-asc') {
        return a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true });
      }
      if (sortBy === 'detections-desc') {
        const detA = a.status === 'completed' ? a.result?.total_detected_objects || 0 : -1;
        const detB = b.status === 'completed' ? b.result?.total_detected_objects || 0 : -1;
        if (detB !== detA) return detB - detA;
        return b.peakManMadeConfidence - a.peakManMadeConfidence;
      }

      const statusWeight = (status: BulkQueueItem['status']) => {
        if (status === 'completed') return 3;
        if (status === 'analyzing') return 2;
        if (status === 'queued') return 1;
        return 0;
      };
      const wDiff = statusWeight(b.status) - statusWeight(a.status);
      if (wDiff !== 0) return wDiff;
      if (b.peakManMadeConfidence !== a.peakManMadeConfidence) {
        return b.peakManMadeConfidence - a.peakManMadeConfidence;
      }
      return a.orderIndex - b.orderIndex;
    });
  }, [queue, filter, sortBy, searchTerm, priorityThreshold, settings.uncertainThreshold]);

  const completedResults = useMemo(
    () => metrics.completed.map((i) => i.result!).filter(Boolean),
    [metrics.completed]
  );

  const getTierMeta = (item: BulkQueueItem) => {
    if (item.status === 'analyzing') {
      return {
        label: 'Analyzing',
        colorClass: 'text-emerald-300',
        barClass: 'bg-emerald-500',
        borderClass: 'border-emerald-600/70',
      };
    }
    if (item.status === 'queued') {
      return {
        label: 'Queued',
        colorClass: 'text-neutral-400',
        barClass: 'bg-neutral-600',
        borderClass: 'border-neutral-800/90',
      };
    }
    if (item.status === 'error') {
      return {
        label: 'Failed',
        colorClass: 'text-red-400',
        barClass: 'bg-red-600',
        borderClass: 'border-red-900/70',
      };
    }
    if (item.peakManMadeConfidence >= priorityThreshold) {
      return {
        label: 'High-Confidence Man-Made',
        colorClass: 'text-red-400',
        barClass: 'bg-red-500',
        borderClass: 'border-red-500/55 shadow-md shadow-red-950/30',
      };
    }
    if (item.peakManMadeConfidence >= settings.uncertainThreshold) {
      return {
        label: 'Review Recommended',
        colorClass: 'text-amber-400',
        barClass: 'bg-amber-500',
        borderClass: 'border-amber-500/35',
      };
    }
    return {
      label: 'Natural / Low Likelihood',
      colorClass: 'text-emerald-400',
      barClass: 'bg-emerald-500',
      borderClass: 'border-emerald-600/35',
    };
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/tiff,.tif,.tiff"
        className="hidden"
        onChange={handleFolderInput}
        {...({ webkitdirectory: '', directory: '' } as any)}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/tiff,.tif,.tiff"
        className="hidden"
        onChange={handleFilesInput}
      />
      <input
        ref={geoCsvInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleGeoCsvChange}
      />

      {/* Top Ingestion & Control Panel */}
      <div className="tactical-card relative rounded-2xl p-6 space-y-5 overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
              <FolderOpen className="w-5 h-5 text-red-400" />
              <span>Bulk Sonar Folder Analysis & Priority Ranking</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-1">
              Upload an entire folder of exported Side-Scan Sonar images. Each scan is analyzed with {settings.model} and ranked by peak man-made debris confidence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => folderInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-red-950/60 whitespace-nowrap shrink-0"
            >
              <FolderUp className="w-4 h-4" />
              <span>Select Folder</span>
            </button>
            <button
              onClick={() => filesInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-neutral-200 font-medium text-xs border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Files className="w-4 h-4 text-emerald-400" />
              <span>Add Images</span>
            </button>
            <button
              onClick={onLoadDemoFolder}
              disabled={isRunning}
              className="px-3.5 py-2 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 font-medium text-xs border border-emerald-800/70 flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Waves className="w-4 h-4 text-emerald-400" />
              <span>Load Demo Folder (4)</span>
            </button>
          </div>
        </div>

        {/* Folder Drop Zone when queue is empty */}
        {queue.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onClick={() => folderInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center overflow-hidden ${
              isDragOver
                ? 'border-red-500 bg-red-950/20'
                : 'border-neutral-800 hover:border-red-800/70 bg-[#040605]/80 sonar-grid-pattern'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-red-950/55 border border-red-800/70 flex items-center justify-center text-red-400 mb-4 shadow-lg shadow-red-950/50">
              <FolderUp className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Drop a Folder of Sonar Images Here
            </h3>
            <p className="text-xs text-neutral-400 max-w-lg leading-relaxed">
              Nested subfolders are scanned automatically. Supported formats: PNG, JPG, JPEG, WEBP, and TIFF. Once analyzed, images are ranked with the highest-confidence man-made objects at the top.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-500">
              <span>Click to browse folder</span>
              <span aria-hidden="true">·</span>
              <span>or use Load Demo Folder above to test with live AI</span>
            </div>
          </div>
        ) : (
          /* Compact Drop Banner + Run Controls when queue is loaded */
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`p-4 rounded-xl border transition-colors space-y-4 ${
              isDragOver
                ? 'border-red-500 bg-red-950/20'
                : 'border-neutral-800 bg-[#040605]/90'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-neutral-200 font-semibold">
                  <span>{folderName || 'Loaded Sonar Folder'}</span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {metrics.total} sonar {metrics.total === 1 ? 'image' : 'images'}
                  </span>
                  {skippedCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-neutral-600">·</span>
                      <span className="text-neutral-400 font-normal">
                        {skippedCount} non-image skipped
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  Drag and drop another folder or image batch here to append to the queue.
                </p>
              </div>

              {/* Execution Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {!isRunning ? (
                  <button
                    onClick={onStart}
                    disabled={metrics.queued.length === 0}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {metrics.completed.length > 0 && metrics.queued.length > 0
                        ? `Resume Remaining (${metrics.queued.length})`
                        : metrics.queued.length > 0
                        ? `Analyze Folder (${metrics.queued.length})`
                        : 'All Analyzed'}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={onPauseToggle}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={onStop}
                      className="px-3.5 py-2 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-neutral-200 font-medium text-xs border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop</span>
                    </button>
                  </>
                )}

                {metrics.errored.length > 0 && !isRunning && (
                  <button
                    onClick={onRetryFailed}
                    className="px-3.5 py-2 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 font-medium text-xs border border-red-800/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Failed ({metrics.errored.length})</span>
                  </button>
                )}

                <button
                  onClick={onClearQueue}
                  disabled={isRunning}
                  className="px-3 py-2 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-neutral-300 hover:text-red-300 font-medium text-xs border border-neutral-800 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Batch Settings Strip */}
            <div className="pt-3 border-t border-neutral-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-5">
                {/* Priority Threshold Slider */}
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="bulk-priority-threshold"
                    className="text-neutral-400 whitespace-nowrap"
                  >
                    High-Confidence Cutoff:
                  </label>
                  <input
                    id="bulk-priority-threshold"
                    type="range"
                    min={50}
                    max={95}
                    step={5}
                    value={priorityThreshold}
                    onChange={(e) => onChangePriorityThreshold(Number(e.target.value))}
                    className="w-28 accent-red-500"
                  />
                  <span className="font-mono font-bold text-red-400 tabular-nums w-10">
                    {priorityThreshold}%
                  </span>
                </div>

                {/* Concurrency Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-neutral-400 whitespace-nowrap">Parallel Scans:</span>
                  <div className="flex items-center gap-0.5 p-0.5 bg-[#090d0b] rounded-lg border border-neutral-800">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        onClick={() => onChangeConcurrency(n)}
                        disabled={isRunning}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors disabled:opacity-50 ${
                          concurrency === n
                            ? 'bg-emerald-500 text-black font-bold'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Export Batch Results */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    exportBatchToPDF(completedResults, folderName || 'Sonar_Folder', priorityThreshold)
                  }
                  disabled={completedResults.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-neutral-200 font-medium text-xs border border-neutral-800 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-red-400" />
                  <span>Export Ranked PDF</span>
                </button>
                <button
                  onClick={() =>
                    exportBatchToCSV(completedResults, folderName || 'Sonar_Folder', priorityThreshold)
                  }
                  disabled={completedResults.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-neutral-200 font-medium text-xs border border-neutral-800 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() =>
                    exportAnalysesToGeoJSON(completedResults, folderName || 'Sonar_Folder', {
                      includeApproximateDetections: true,
                    })
                  }
                  disabled={completedResults.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-emerald-300 font-medium text-xs border border-emerald-900/70 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>GeoJSON</span>
                </button>
                <button
                  onClick={() =>
                    exportAnalysesToKML(completedResults, folderName || 'Sonar_Folder', {
                      includeApproximateDetections: true,
                    })
                  }
                  disabled={completedResults.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-emerald-300 font-medium text-xs border border-emerald-900/70 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                  <span>KML</span>
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            {(isRunning || metrics.processedCount > 0) && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-neutral-300">
                    {isRunning
                      ? isPaused
                        ? `Paused · ${metrics.processedCount} / ${metrics.total} completed`
                        : `Processing ${metrics.analyzing.length} active · ${metrics.processedCount} / ${metrics.total} completed`
                      : metrics.processedCount === metrics.total
                      ? `Folder analysis complete · ${metrics.completed.length} succeeded, ${metrics.errored.length} failed`
                      : `${metrics.processedCount} / ${metrics.total} processed`}
                  </span>
                  <span className="text-emerald-400 font-bold tabular-nums">{metrics.progressPct}%</span>
                </div>
                <div className="w-full h-2 bg-[#090d0b] rounded-full overflow-hidden border border-neutral-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isPaused
                        ? 'bg-amber-500'
                        : 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-red-500'
                    }`}
                    style={{ width: `${metrics.progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {uploadWarning && (
          <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-800/60 text-amber-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{uploadWarning}</span>
          </div>
        )}

        {/* Batch Geo-Referencing Strip (Client-side only, never sent to Gemini) */}
        <div className="pt-4 border-t border-neutral-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>Default Location for Batch & CSV Coordinate Import</span>
            </div>

            <button
              type="button"
              onClick={() => geoCsvInputRef.current?.click()}
              disabled={queue.length === 0}
              className="px-3 py-1.5 rounded-lg bg-[#040605] hover:bg-emerald-950/50 text-emerald-300 border border-neutral-800 hover:border-emerald-800/70 text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV (filename, lat, lon)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs items-start">
            <div>
              <input
                type="text"
                inputMode="decimal"
                value={defLat}
                onChange={(e) => {
                  setDefLat(e.target.value);
                  setDefSaved(null);
                }}
                placeholder="Default Latitude (-90..90)"
                className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
                  defErrors.latitude ? 'border-red-500' : 'border-neutral-800 focus:border-emerald-500'
                }`}
              />
              {defErrors.latitude && <p className="text-[10px] text-red-400 mt-1">{defErrors.latitude}</p>}
            </div>
            <div>
              <input
                type="text"
                inputMode="decimal"
                value={defLon}
                onChange={(e) => {
                  setDefLon(e.target.value);
                  setDefSaved(null);
                }}
                placeholder="Default Longitude (-180..180)"
                className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
                  defErrors.longitude ? 'border-red-500' : 'border-neutral-800 focus:border-emerald-500'
                }`}
              />
              {defErrors.longitude && <p className="text-[10px] text-red-400 mt-1">{defErrors.longitude}</p>}
            </div>
            <div>
              <input
                type="text"
                inputMode="decimal"
                value={defDepth}
                onChange={(e) => {
                  setDefDepth(e.target.value);
                  setDefSaved(null);
                }}
                placeholder="Depth (m, optional)"
                className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
                  defErrors.depthM ? 'border-red-500' : 'border-neutral-800 focus:border-emerald-500'
                }`}
              />
              {defErrors.depthM && <p className="text-[10px] text-red-400 mt-1">{defErrors.depthM}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyDefaultGeo}
                className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors whitespace-nowrap"
              >
                Set Default
              </button>
              {defaultGeo && (
                <button
                  type="button"
                  onClick={handleClearDefaultGeo}
                  className="px-2.5 py-1.5 rounded-lg bg-[#040605] border border-neutral-800 text-neutral-400 hover:text-red-400 text-xs transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
            <span>
              {defaultGeo ? (
                <span className="text-emerald-400 font-mono">
                  Batch default: {formatLatLon(defaultGeo, coordinateFormat)} (used for unmatched files without EXIF/CSV)
                </span>
              ) : (
                'CSV columns: filename, latitude, longitude, optional depth, timestamp. Unmatched files keep the batch default or no location.'
              )}
            </span>
            {defSaved && <span className="text-emerald-400">{defSaved}</span>}
          </div>

          {csvStatus && (
            <div className="p-3 rounded-lg bg-[#040605] border border-emerald-900/60 text-[11px] space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                <span className="text-white font-semibold">{csvStatus.fileName}</span>
                <span className="text-emerald-400">
                  {csvStatus.match.matchedCount} matched
                </span>
                <span className={csvStatus.match.unmatchedCount > 0 ? 'text-amber-400' : 'text-neutral-400'}>
                  {csvStatus.match.unmatchedCount} unmatched
                </span>
                {csvStatus.match.unusedCsvCount > 0 && (
                  <span className="text-neutral-500">
                    {csvStatus.match.unusedCsvCount} unused CSV rows
                  </span>
                )}
              </div>
              {csvStatus.match.unmatchedFilenames.length > 0 && (
                <p className="text-neutral-500 truncate">
                  Unmatched: {csvStatus.match.unmatchedFilenames.slice(0, 5).join(', ')}
                  {csvStatus.match.unmatchedFilenames.length > 5 ? '…' : ''}
                </p>
              )}
              {csvStatus.errors.length > 0 && (
                <p className="text-red-400">
                  CSV warnings: {csvStatus.errors.slice(0, 2).join(' · ')}
                  {csvStatus.errors.length > 2 ? ` (+${csvStatus.errors.length - 2} more)` : ''}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Batch KPI Summary Strip */}
      {queue.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => setFilter('all')}
            className={`tactical-card text-left p-4 rounded-xl transition-colors ${
              filter === 'all' ? 'ring-1 ring-emerald-500/70' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Total Folder Scans</span>
              <FolderOpen className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-white tabular-nums">
              {metrics.completed.length}
              <span className="text-sm font-normal text-neutral-500"> / {metrics.total}</span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              {metrics.queued.length} queued · {metrics.analyzing.length} active
            </p>
          </button>

          <button
            onClick={() => setFilter('high')}
            className={`tactical-card text-left p-4 rounded-xl transition-colors ${
              filter === 'high' ? 'ring-1 ring-red-500/80' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>High-Confidence Man-Made</span>
              <ShieldAlert className="w-4 h-4 text-red-400" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-red-400 tabular-nums">
              {metrics.highConfidence.length}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              Peak score &ge; {priorityThreshold}% threshold
            </p>
          </button>

          <button
            onClick={() => setFilter('review')}
            className={`tactical-card text-left p-4 rounded-xl transition-colors ${
              filter === 'review' ? 'ring-1 ring-amber-500/70' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Moderate / Review Needed</span>
              <HelpCircle className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-amber-400 tabular-nums">
              {metrics.needsReview.length}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              Score {settings.uncertainThreshold}%–{priorityThreshold - 1}%
            </p>
          </button>

          <button
            onClick={() => setFilter('natural')}
            className={`tactical-card text-left p-4 rounded-xl transition-colors ${
              filter === 'natural' ? 'ring-1 ring-emerald-500/70' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Natural / Low Likelihood</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-emerald-400 tabular-nums">
              {metrics.naturalLow.length}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              Peak score &lt; {settings.uncertainThreshold}%
            </p>
          </button>
        </div>
      )}

      {/* Filter, Search, Sort & View Controls */}
      {queue.length > 0 && (
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3.5 bg-[#090d0b] border border-neutral-800/90 rounded-xl">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#040605] rounded-lg border border-neutral-800">
            {[
              { id: 'all' as BulkFilter, label: `All (${metrics.total})` },
              { id: 'high' as BulkFilter, label: `High Confidence (${metrics.highConfidence.length})` },
              { id: 'review' as BulkFilter, label: `Review (${metrics.needsReview.length})` },
              { id: 'natural' as BulkFilter, label: `Natural (${metrics.naturalLow.length})` },
              { id: 'pending' as BulkFilter, label: `Pending (${metrics.queued.length + metrics.analyzing.length})` },
              ...(metrics.errored.length > 0
                ? [{ id: 'error' as BulkFilter, label: `Failed (${metrics.errored.length})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? tab.id === 'high'
                      ? 'bg-red-950/80 text-red-300 font-semibold border border-red-800/70'
                      : 'bg-emerald-950/60 text-emerald-300 font-semibold border border-emerald-800/60'
                    : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search file, subfolder, or object..."
                className="w-full bg-[#040605] border border-neutral-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-[#040605] border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as BulkSort)}
                className="bg-transparent text-neutral-200 focus:outline-none text-xs"
              >
                <option value="confidence-desc" className="bg-[#090d0b]">
                  Highest Confidence First
                </option>
                <option value="detections-desc" className="bg-[#090d0b]">
                  Most Detections
                </option>
                <option value="folder-order" className="bg-[#090d0b]">
                  Folder Order
                </option>
                <option value="name-asc" className="bg-[#090d0b]">
                  File Name (A–Z)
                </option>
              </select>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-[#040605] border border-neutral-800 rounded-lg">
              <button
                onClick={() => setViewMode('grid')}
                title="Grid View"
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-emerald-950/70 text-emerald-400'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                title="Table View"
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'table'
                    ? 'bg-emerald-950/70 text-emerald-400'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Area */}
      {queue.length > 0 && filteredAndSorted.length === 0 && (
        <div className="p-10 text-center bg-[#090d0b] rounded-xl border border-neutral-800 text-xs text-neutral-400">
          No sonar images match the current filter or search term.
        </div>
      )}

      {/* Grid View */}
      {queue.length > 0 && filteredAndSorted.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAndSorted.map((item) => {
            const tier = getTierMeta(item);
            const rank = rankMap.get(item.id);
            const manMadeCount =
              item.result?.detections.filter((d) => d.classification === 'Man-Made').length || 0;
            const naturalCount =
              item.result?.detections.filter((d) => d.classification === 'Natural').length || 0;
            const uncertainCount =
              item.result?.detections.filter(
                (d) => d.classification === 'Unknown' || d.classification === 'Acoustic Artifact'
              ).length || 0;
            const topManMade = item.result?.detections
              .filter((d) => d.classification === 'Man-Made')
              .sort((a, b) => b.man_made_confidence - a.man_made_confidence)[0];

            return (
              <div
                key={item.id}
                className={`rounded-xl bg-[#090d0b] border overflow-hidden flex flex-col justify-between transition-all ${tier.borderClass}`}
              >
                {/* Thumbnail Header */}
                <div className="relative h-40 bg-black flex items-center justify-center overflow-hidden">
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.fileName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-neutral-500 text-xs">
                      <Waves className="w-7 h-7 opacity-40" />
                      <span>Preview unavailable (TIFF/raw)</span>
                    </div>
                  )}

                  {/* Contrast scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040605]/95 via-black/30 to-transparent pointer-events-none" />

                  {/* Bottom metadata over scrim */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      {rank && (
                        <span className="font-mono text-[11px] font-bold text-emerald-300 mr-2">
                          Rank #{rank}
                        </span>
                      )}
                      <span className={`text-[11px] font-semibold ${tier.colorClass}`}>
                        {tier.label}
                      </span>
                    </div>
                    {item.status === 'completed' && (
                      <span className="font-mono font-bold text-lg text-white tabular-nums shrink-0">
                        {item.peakManMadeConfidence}%
                      </span>
                    )}
                    {item.status === 'analyzing' && (
                      <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                    )}
                    {item.status === 'queued' && (
                      <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div>
                      <h4
                        className="text-sm font-bold text-white truncate"
                        title={item.relativePath}
                      >
                        {item.fileName}
                      </h4>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 font-mono truncate mt-0.5">
                        <span className="truncate">{item.relativePath}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{formatBytes(item.sizeBytes)}</span>
                      </div>
                      {(item.result?.geo || item.geo) && (
                        <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 mt-1 tabular-nums">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {formatLatLon((item.result?.geo || item.geo)!, coordinateFormat)} · {formatGeoSource((item.result?.geo || item.geo)!.source)}
                          </span>
                        </div>
                      )}
                    </div>

                    {item.status === 'completed' && item.result && (
                      <>
                        {/* Confidence Progress Bar */}
                        <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${tier.barClass}`}
                            style={{ width: `${item.peakManMadeConfidence}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-300">
                          <span>{item.result.overall_classification}</span>
                          <span aria-hidden="true" className="text-neutral-600">·</span>
                          <span className="font-mono tabular-nums">
                            {manMadeCount} man-made / {naturalCount} natural / {uncertainCount} uncertain
                          </span>
                        </div>

                        {topManMade && (
                          <div className="text-[11px] text-red-300 font-medium">
                            Top debris candidate: {topManMade.object_category} ({topManMade.man_made_confidence}%)
                          </div>
                        )}

                        <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                          {item.result.image_summary}
                        </p>
                      </>
                    )}

                    {item.status === 'analyzing' && (
                      <p className="text-xs text-emerald-300">
                        Running Gemini acoustic signature and shadow analysis...
                      </p>
                    )}

                    {item.status === 'queued' && (
                      <p className="text-xs text-neutral-500">
                        Waiting in queue for batch analysis.
                      </p>
                    )}

                    {item.status === 'error' && (
                      <p className="text-xs text-red-300 leading-relaxed">
                        {item.error || 'Analysis failed for this image.'}
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-neutral-800/80 flex items-center justify-between gap-2">
                    {item.status === 'completed' && item.result ? (
                      <button
                        onClick={() => onInspectResult(item.result!)}
                        className="flex-1 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Image & Boxes</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-neutral-500 font-mono">
                        {item.status === 'analyzing' ? 'Inference active' : item.status === 'error' ? 'Use Retry Failed' : 'Pending run'}
                      </span>
                    )}

                    {!isRunning && (
                      <button
                        onClick={() => onRemoveItem(item.id)}
                        title="Remove from queue"
                        className="p-2 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-neutral-900 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ranked Table View */}
      {queue.length > 0 && filteredAndSorted.length > 0 && viewMode === 'table' && (
        <div className="tactical-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-neutral-400 border-b border-neutral-800 font-mono bg-[#040605]">
                <tr>
                  <th className="py-3 px-4 font-medium">Rank</th>
                  <th className="py-3 px-4 font-medium">Sonar File / Path</th>
                  <th className="py-3 px-4 font-medium">Status / Tier</th>
                  <th className="py-3 px-4 font-medium">Peak Man-Made</th>
                  <th className="py-3 px-4 font-medium">Counts (M / N / U)</th>
                  <th className="py-3 px-4 font-medium">Top Candidate</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/70">
                {filteredAndSorted.map((item) => {
                  const tier = getTierMeta(item);
                  const rank = rankMap.get(item.id);
                  const manMadeCount =
                    item.result?.detections.filter((d) => d.classification === 'Man-Made').length || 0;
                  const naturalCount =
                    item.result?.detections.filter((d) => d.classification === 'Natural').length || 0;
                  const uncertainCount =
                    item.result?.detections.filter(
                      (d) =>
                        d.classification === 'Unknown' ||
                        d.classification === 'Acoustic Artifact'
                    ).length || 0;
                  const topManMade = item.result?.detections
                    .filter((d) => d.classification === 'Man-Made')
                    .sort((a, b) => b.man_made_confidence - a.man_made_confidence)[0];

                  return (
                    <tr
                      key={item.id}
                      onClick={() => item.result && onInspectResult(item.result)}
                      className={`hover:bg-emerald-950/15 transition-colors ${
                        item.result ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400 tabular-nums">
                        {rank ? `#${rank}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {item.previewUrl ? (
                            <img
                              src={item.previewUrl}
                              alt=""
                              className="w-11 h-8 rounded object-cover bg-black border border-neutral-800 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-8 rounded bg-black border border-neutral-800 flex items-center justify-center text-neutral-600 shrink-0">
                              <Waves className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-neutral-100 truncate max-w-[220px]">
                              {item.fileName}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-mono truncate max-w-[220px]">
                              {item.relativePath}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={`py-3 px-4 font-medium ${tier.colorClass} whitespace-nowrap`}>
                        {item.status === 'analyzing' ? 'Analyzing...' : tier.label}
                      </td>
                      <td className="py-3 px-4">
                        {item.status === 'completed' ? (
                          <div className="flex items-center gap-2 min-w-[110px]">
                            <span className="font-mono font-bold text-white tabular-nums w-9">
                              {item.peakManMadeConfidence}%
                            </span>
                            <div className="flex-1 h-1.5 bg-neutral-900 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${tier.barClass}`}
                                style={{ width: `${item.peakManMadeConfidence}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-neutral-500 font-mono">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-neutral-300 tabular-nums whitespace-nowrap">
                        {item.status === 'completed'
                          ? `${manMadeCount} / ${naturalCount} / ${uncertainCount}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-neutral-300 max-w-[180px] truncate">
                        {item.status === 'error'
                          ? item.error
                          : topManMade
                          ? topManMade.object_category
                          : item.result
                          ? item.result.overall_classification
                          : '—'}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {item.result && (
                            <button
                              onClick={() => onInspectResult(item.result!)}
                              className="px-2.5 py-1 rounded bg-[#040605] border border-emerald-800/70 text-emerald-400 hover:bg-emerald-500 hover:text-black font-semibold transition-colors"
                            >
                              Inspect
                            </button>
                          )}
                          {!isRunning && (
                            <button
                              onClick={() => onRemoveItem(item.id)}
                              title="Remove"
                              className="p-1.5 rounded text-neutral-500 hover:text-red-400 hover:bg-neutral-900 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* Scientific Disclaimer */}
      <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-900/40 text-[11px] text-amber-300 leading-relaxed">
        <span className="font-bold text-amber-400 block mb-0.5">Scientific Responsibility Advisory:</span>
        {SCIENTIFIC_DISCLAIMER}
      </div>
    </div>
  );
};
