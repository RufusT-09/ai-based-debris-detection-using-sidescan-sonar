import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  FileImage,
  Trash2,
  Sparkles,
  AlertTriangle,
  Download,
  FileText,
  RefreshCw,
  Info,
  ArrowLeft,
  FolderOpen,
  Globe,
} from 'lucide-react';
import { SonarAnalysisResult, HumanReviewStatus, SonarSettings, GeoLocation, GeoExtent } from '../types/sonar';
import { SAMPLE_SONAR_IMAGES, loadImageAsBase64 } from '../utils/samples';
import { ConfidenceGauge } from './ConfidenceGauge';
import { DetectionVisualization } from './DetectionVisualization';
import { DetectionCards } from './DetectionCards';
import { LocationPanel } from './LocationPanel';
import { exportAnalysisToPDF, exportAnalysisToCSV, SCIENTIFIC_DISCLAIMER } from '../utils/exportReport';
import {
  extractExifGpsFromFile,
  exportAnalysesToGeoJSON,
  exportAnalysesToKML,
  formatLatLon,
  formatGeoSource,
} from '../utils/geo';

interface SonarImageAnalysisProps {
  currentAnalysis: SonarAnalysisResult | null;
  onAnalysisComplete: (result: SonarAnalysisResult) => void;
  onUpdateAnalysis: (result: SonarAnalysisResult) => void;
  settings: SonarSettings;
  pendingSampleId?: string | null;
  onClearPendingSample?: () => void;
  onBackToBulk?: () => void;
  onOpenBulk?: () => void;
}

export const SonarImageAnalysis: React.FC<SonarImageAnalysisProps> = ({
  currentAnalysis,
  onAnalysisComplete,
  onUpdateAnalysis,
  settings,
  pendingSampleId,
  onClearPendingSample,
  onBackToBulk,
  onOpenBulk,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Staged image before analysis
  const [stagedImage, setStagedImage] = useState<{
    name: string;
    dataUrl: string;
    width: number;
    height: number;
    sizeBytes: number;
    mimeType: string;
  } | null>(null);

  // Analysis workflow states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Interactive inspection state
  const [selectedObjectId, setSelectedObjectId] = useState<number | null>(null);
  const [showOverlay, setShowOverlay] = useState<boolean>(settings.showBoundingBoxes);
  const [isDragOver, setIsDragOver] = useState(false);

  // Client-side only geo-referencing state (never sent to Gemini API)
  const [stagedGeo, setStagedGeo] = useState<GeoLocation | undefined>(undefined);
  const [stagedGeoExtent, setStagedGeoExtent] = useState<GeoExtent | undefined>(undefined);
  const [exifStatus, setExifStatus] = useState<'idle' | 'found' | 'missing' | 'unsupported'>('idle');
  const [showApproximateCoords, setShowApproximateCoords] = useState(false);

  const coordinateFormat = settings.coordinateFormat || 'dd';

  // Auto-load pending sample if passed from dashboard
  useEffect(() => {
    if (pendingSampleId) {
      handleSelectSample(pendingSampleId);
      onClearPendingSample?.();
    }
  }, [pendingSampleId]);

  // Process File upload (+ best-effort EXIF GPS extraction kept client-side)
  const handleFileChange = (file: File) => {
    if (!file) return;
    setErrorMessage(null);
    setExifStatus('idle');
    setStagedGeo(undefined);
    setStagedGeoExtent(undefined);

    void extractExifGpsFromFile(file).then((gps) => {
      if (gps) {
        setStagedGeo(gps);
        setExifStatus('found');
      } else {
        setExifStatus('missing');
      }
    });

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setStagedImage({
          name: file.name,
          dataUrl,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          sizeBytes: file.size,
          mimeType: file.type || 'image/jpeg',
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Drag & drop handlers
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  // Load a demo sample image
  const handleSelectSample = async (sampleId: string) => {
    setErrorMessage(null);
    setStagedGeo(undefined);
    setStagedGeoExtent(undefined);
    setExifStatus('missing');
    const sample = SAMPLE_SONAR_IMAGES.find((s) => s.id === sampleId);
    if (!sample) return;

    try {
      const { dataUrl, width, height, sizeBytes } = await loadImageAsBase64(sample.src);
      setStagedImage({
        name: `${sample.title}.jpg`,
        dataUrl,
        width,
        height,
        sizeBytes,
        mimeType: 'image/jpeg',
      });
    } catch (err: any) {
      setErrorMessage('Could not load sample sonar file: ' + err.message);
    }
  };

  // Execute Gemini AI analysis
  const handleRunAnalysis = async () => {
    if (!stagedImage) return;

    setIsAnalyzing(true);
    setErrorMessage(null);
    setSelectedObjectId(null);

    // Stage 1: Image Uploaded
    setAnalysisStage(1);

    const startTime = performance.now();

    try {
      // Stage 2: Preprocessing
      setTimeout(() => setAnalysisStage(2), 400);

      // Stage 3: AI Feature Analysis
      setTimeout(() => setAnalysisStage(3), 900);

      // Stage 4: Natural vs Man-Made Classification
      setTimeout(() => setAnalysisStage(4), 1600);

      // Stage 5: Confidence Score Generation
      setTimeout(() => setAnalysisStage(5), 2300);

      const response = await fetch('/api/analyze-sonar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64: stagedImage.dataUrl,
          mimeType: stagedImage.mimeType,
          model: settings.model,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with HTTP ${response.status}`);
      }

      const rawResult = await response.json();
      const endTime = performance.now();

      // Stage 6: Analysis Completed
      setAnalysisStage(6);

      const completeResult: SonarAnalysisResult = {
        id: `SSS-${Date.now().toString(36).toUpperCase()}`,
        image_name: stagedImage.name,
        timestamp: new Date().toISOString(),
        image_data_url: stagedImage.dataUrl,
        dimensions: { width: stagedImage.width, height: stagedImage.height },
        file_size_bytes: stagedImage.sizeBytes,
        image_summary: rawResult.image_summary || 'Analysis complete.',
        overall_classification: rawResult.overall_classification || 'Unknown',
        overall_man_made_confidence: rawResult.overall_man_made_confidence ?? 50,
        total_detected_objects: rawResult.detections?.length || 0,
        human_verification_required: rawResult.human_verification_required ?? true,
        detections: (rawResult.detections || []).map((det: any, idx: number) => ({
          ...det,
          object_id: det.object_id || idx + 1,
          human_review: 'Pending',
        })),
        limitations: rawResult.limitations || [
          'Classification is based on acoustic return intensity and shadows.',
        ],
        model_used: settings.model,
        processing_time_ms: Math.round(endTime - startTime),
        ...(stagedGeo ? { geo: stagedGeo } : {}),
        ...(stagedGeoExtent ? { geoExtent: stagedGeoExtent } : {}),
      };

      onAnalysisComplete(completeResult);
    } catch (err: any) {
      console.error('Analysis error:', err);
      setErrorMessage(
        err.message || 'An error occurred during AI analysis. Please verify your server configuration.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Update human review for a specific detection
  const handleUpdateHumanReview = (objectId: number, status: HumanReviewStatus) => {
    if (!currentAnalysis) return;

    const updatedDetections = currentAnalysis.detections.map((d) =>
      d.object_id === objectId ? { ...d, human_review: status } : d
    );

    const anyPending = updatedDetections.some(
      (d) => d.human_verification_required && (!d.human_review || d.human_review === 'Pending')
    );

    const updated = {
      ...currentAnalysis,
      detections: updatedDetections,
      human_verification_required: anyPending,
    };

    onUpdateAnalysis(updated);
  };

  // Reset active inspection to upload new image
  const handleClear = () => {
    setStagedImage(null);
    setErrorMessage(null);
    setAnalysisStage(0);
    setSelectedObjectId(null);
    setStagedGeo(undefined);
    setStagedGeoExtent(undefined);
    setExifStatus('idle');
    setShowApproximateCoords(false);
  };

  const stagesList = [
    { step: 1, label: 'Image Uploaded' },
    { step: 2, label: 'Sonar Preprocessing' },
    { step: 3, label: 'AI Feature Analysis' },
    { step: 4, label: 'Seabed Classification' },
    { step: 5, label: 'Confidence Scoring' },
    { step: 6, label: 'Analysis Completed' },
  ];

  const displayResult = currentAnalysis;

  return (
    <div className="space-y-6">
      {/* Upload & Staging Panel */}
      <div className="tactical-card relative rounded-2xl p-6 overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
              <FileImage className="w-5 h-5 text-emerald-400" />
              <span>Side-Scan Sonar Inspection Workbench</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-1">
              Analyze exported acoustic waterfall images (PNG, JPG, TIFF, WEBP) to detect anthropogenic debris.
            </p>
          </div>

          {/* Sample quick switcher buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-neutral-500 font-medium mr-1">Samples:</span>
            {SAMPLE_SONAR_IMAGES.map((sample) => (
              <button
                key={sample.id}
                onClick={() => handleSelectSample(sample.id)}
                disabled={isAnalyzing}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#040605] hover:bg-emerald-950/50 text-neutral-300 hover:text-emerald-300 border border-neutral-800 hover:border-emerald-800/70 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {sample.id === 'pipe-debris'
                  ? 'Pipeline'
                  : sample.id === 'ghost-net'
                  ? 'Ghost Net'
                  : sample.id === 'rocky-outcrop'
                  ? 'Rocky Reef'
                  : 'Shipwreck'}
              </button>
            ))}
            {onOpenBulk && (
              <button
                onClick={onOpenBulk}
                disabled={isAnalyzing}
                className="ml-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/70 flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Bulk Folder</span>
              </button>
            )}
          </div>
        </div>

        {/* Drag & Drop Upload Zone */}
        {!stagedImage && !displayResult && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center overflow-hidden ${
              isDragOver
                ? 'border-emerald-500 bg-emerald-950/25'
                : 'border-neutral-800 hover:border-emerald-800/80 bg-[#040605]/80 sonar-grid-pattern'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/tiff"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileChange(e.target.files[0]);
              }}
            />
            <div className="w-14 h-14 rounded-2xl bg-emerald-950/60 border border-emerald-800/70 flex items-center justify-center text-emerald-400 mb-4 shadow-lg shadow-emerald-950/60">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Select or Drop a Side-Scan Sonar Image
            </h3>
            <p className="text-xs text-neutral-400 max-w-md leading-relaxed">
              Supports standard hydrographic survey exports (PNG, JPEG, WEBP, TIFF). Echograms with acoustic shadows and specular highlights yield optimal detection accuracy.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <span className="px-3.5 py-1.5 rounded-lg bg-[#090d0b] text-xs font-semibold text-emerald-300 border border-emerald-800/70 hover:bg-emerald-950/60 transition-colors">
                Browse Files
              </span>
              <span className="text-xs text-neutral-500">or load a sample scan above</span>
            </div>
          </div>
        )}

        {/* Staged Image Preview Bar (Prior to analysis) */}
        {stagedImage && !displayResult && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-[#040605] border border-neutral-800">
              <div className="flex items-center gap-4 w-full sm:w-auto min-w-0">
                <img
                  src={stagedImage.dataUrl}
                  alt="Staged Preview"
                  className="w-24 h-16 object-cover rounded-lg bg-black border border-neutral-800 shrink-0"
                />
                <div className="text-xs min-w-0">
                  <h4 className="font-bold text-white truncate max-w-xs">{stagedImage.name}</h4>
                  <p className="text-neutral-400 mt-0.5 font-mono tabular-nums">
                    {stagedImage.width} × {stagedImage.height} px · {(stagedImage.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                  <p className="text-emerald-400 font-mono text-[11px] mt-0.5">
                    Ready for {settings.model} vision inference
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end shrink-0">
                <button
                  onClick={handleClear}
                  disabled={isAnalyzing}
                  className="px-3 py-2 rounded-lg bg-[#090d0b] hover:bg-neutral-900 text-neutral-300 hover:text-red-300 text-xs font-medium border border-neutral-800 flex items-center gap-1.5 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>

                {/* Prominent Run Button */}
                <button
                  onClick={handleRunAnalysis}
                  disabled={isAnalyzing}
                  className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs transition-all flex items-center gap-2 shadow-lg shadow-red-950/60 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isAnalyzing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Analyzing Acoustic Features...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>ANALYZE SONAR IMAGE</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <LocationPanel
              geo={stagedGeo}
              geoExtent={stagedGeoExtent}
              coordinateFormat={coordinateFormat}
              exifStatus={exifStatus}
              showExtentEditor
              approximateEnabled={showApproximateCoords}
              onApproximateToggle={setShowApproximateCoords}
              onChangeGeo={setStagedGeo}
              onChangeGeoExtent={setStagedGeoExtent}
            />
          </div>
        )}

        {/* Analysis Stages Indicator */}
        {isAnalyzing && (
          <div className="mt-4 p-4 rounded-xl bg-[#040605]/95 border border-emerald-900/60">
            <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-red-400" />
              <span>Acoustic Inference Engine in Progress</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {stagesList.map((stage) => {
                const isPassed = analysisStage > stage.step;
                const isCurrent = analysisStage === stage.step;

                return (
                  <div
                    key={stage.step}
                    className={`p-2.5 rounded-lg border text-center transition-all ${
                      isCurrent
                        ? 'bg-red-950/50 border-red-500/80 text-red-200 shadow-sm shadow-red-950/60'
                        : isPassed
                        ? 'bg-emerald-950/35 border-emerald-800/70 text-emerald-400'
                        : 'bg-[#090d0b] border-neutral-800/80 text-neutral-500'
                    }`}
                  >
                    <div className="text-[10px] font-mono font-bold mb-1">
                      {isPassed ? '✓ STAGE ' + stage.step : '0' + stage.step}
                    </div>
                    <div className="text-xs font-medium leading-tight">
                      {stage.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Error Alert Display */}
        {errorMessage && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-950/50 border border-red-800/70 text-red-200 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-red-300">Analysis Error: </span>
              {errorMessage}
            </div>
          </div>
        )}
      </div>

      {/* Analysis Results View */}
      {displayResult && (
        <div className="space-y-6">
          {/* Action Ribbon & Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#090d0b] border border-neutral-800/90">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              {displayResult.batch_id && onBackToBulk && (
                <button
                  onClick={onBackToBulk}
                  className="px-2.5 py-1.5 rounded-lg bg-[#040605] hover:bg-emerald-950/50 text-emerald-300 text-xs font-medium border border-neutral-800 hover:border-emerald-800/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Folder</span>
                </button>
              )}
              <span className="text-xs font-medium text-neutral-400">Active Scan:</span>
              <span className="text-xs font-mono font-bold text-white truncate max-w-[260px]">
                {displayResult.relative_path || displayResult.image_name}
              </span>
              <span className="text-xs text-neutral-500 font-mono hidden sm:inline tabular-nums">
                · {displayResult.model_used} · {displayResult.processing_time_ms || 1200}ms
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => exportAnalysisToPDF(displayResult, coordinateFormat)}
                className="px-3 py-1.5 rounded-lg bg-[#040605] hover:bg-neutral-900 text-neutral-200 text-xs font-medium border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-red-400" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => exportAnalysisToCSV(displayResult)}
                className="px-3 py-1.5 rounded-lg bg-[#040605] hover:bg-neutral-900 text-neutral-200 text-xs font-medium border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>Export CSV</span>
              </button>
              {(displayResult.geo || displayResult.geoExtent) && (
                <>
                  <button
                    onClick={() =>
                      exportAnalysesToGeoJSON([displayResult], displayResult.image_name, {
                        includeApproximateDetections: showApproximateCoords,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 text-xs font-medium border border-emerald-900/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-emerald-400" />
                    <span>GeoJSON</span>
                  </button>
                  <button
                    onClick={() =>
                      exportAnalysesToKML([displayResult], displayResult.image_name, {
                        includeApproximateDetections: showApproximateCoords,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 text-xs font-medium border border-emerald-900/70 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-amber-400" />
                    <span>KML</span>
                  </button>
                </>
              )}
              <button
                onClick={handleClear}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-red-950/50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Analyze Another</span>
              </button>
            </div>
          </div>

          {/* Main Inspection Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Sonar Echogram Stage */}
            <div className="lg:col-span-2 space-y-4">
              <DetectionVisualization
                imageUrl={displayResult.image_data_url}
                detections={displayResult.detections}
                selectedObjectId={selectedObjectId}
                onSelectObject={(id) => setSelectedObjectId(id)}
                showOverlay={showOverlay}
                onToggleOverlay={() => setShowOverlay(!showOverlay)}
                palette={settings.colorPalette}
              />

              {/* Detected Feature Cards & Human Verification Module */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-bold text-white">
                    Identified Acoustic Targets ({displayResult.detections.length})
                  </h3>
                  <span className="text-xs text-neutral-400">
                    Click target card to spotlight on canvas
                  </span>
                </div>
                <DetectionCards
                  detections={displayResult.detections}
                  selectedObjectId={selectedObjectId}
                  onSelectObject={(id) => setSelectedObjectId(id)}
                  onUpdateHumanReview={handleUpdateHumanReview}
                  geoExtent={displayResult.geoExtent}
                  showApproximateCoords={showApproximateCoords}
                  coordinateFormat={coordinateFormat}
                />
              </div>

              <LocationPanel
                geo={displayResult.geo}
                geoExtent={displayResult.geoExtent}
                coordinateFormat={coordinateFormat}
                showExtentEditor
                approximateEnabled={showApproximateCoords}
                onApproximateToggle={setShowApproximateCoords}
                onChangeGeo={(nextGeo) => {
                  onUpdateAnalysis({ ...displayResult, geo: nextGeo });
                }}
                onChangeGeoExtent={(nextExtent) => {
                  onUpdateAnalysis({ ...displayResult, geoExtent: nextExtent });
                }}
              />
            </div>

            {/* Right 1 Col: Overall Score, Summary & Limitations */}
            <div className="space-y-4">
              {/* Overall Assessment Score & Gauge */}
              <div className="tactical-card rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">Assessment Rating</h3>
                  <span
                    className={`text-[11px] font-semibold font-mono ${
                      displayResult.overall_classification.includes('Man-Made')
                        ? 'text-red-400'
                        : displayResult.overall_classification.includes('Natural')
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {displayResult.overall_classification}
                  </span>
                </div>

                <ConfidenceGauge
                  score={displayResult.overall_man_made_confidence}
                  overallClassification={displayResult.overall_classification}
                  thresholds={{
                    high: settings.highConfidenceThreshold,
                    moderate: settings.moderateConfidenceThreshold,
                    uncertain: settings.uncertainThreshold,
                  }}
                />

                {/* Score breakdown metrics */}
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-800/80 text-center">
                  <div className="p-2.5 rounded-lg bg-[#040605] border border-red-950/70">
                    <span className="text-[10px] text-neutral-400 uppercase font-mono block">Man-Made</span>
                    <span className="text-base font-bold font-mono text-red-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Man-Made').length}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#040605] border border-emerald-950/70">
                    <span className="text-[10px] text-neutral-400 uppercase font-mono block">Natural</span>
                    <span className="text-base font-bold font-mono text-emerald-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Natural').length}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#040605] border border-amber-950/70">
                    <span className="text-[10px] text-neutral-400 uppercase font-mono block">Uncertain</span>
                    <span className="text-base font-bold font-mono text-amber-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Unknown' || d.classification === 'Acoustic Artifact').length}
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Generated Interpretation Summary */}
              <div className="tactical-card rounded-xl p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  <span>Acoustic Interpretation Summary</span>
                </h4>
                <p className="text-xs text-neutral-200 leading-relaxed">
                  {displayResult.image_summary}
                </p>
                {displayResult.geo && (
                  <div className="mt-3 pt-3 border-t border-neutral-800 text-[11px] font-mono text-emerald-300 tabular-nums space-y-0.5">
                    <div>{formatLatLon(displayResult.geo, coordinateFormat)}</div>
                    <div className="text-neutral-500">
                      Source: {formatGeoSource(displayResult.geo.source)}
                      {displayResult.geo.depthM !== undefined ? ` · ${displayResult.geo.depthM} m depth` : ''}
                    </div>
                  </div>
                )}
              </div>

              {/* Technical Limitations */}
              <div className="tactical-card rounded-xl p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Technical Limitations & Caveats
                </h4>
                <ul className="space-y-1.5 text-xs text-neutral-400 list-disc list-inside">
                  {displayResult.limitations.map((lim, idx) => (
                    <li key={idx} className="leading-snug">
                      {lim}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Mandatory Scientific Disclaimer */}
              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-900/40 text-[11px] text-amber-300 leading-relaxed">
                <span className="font-bold text-amber-400 block mb-1">Scientific Responsibility Advisory:</span>
                {SCIENTIFIC_DISCLAIMER}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
