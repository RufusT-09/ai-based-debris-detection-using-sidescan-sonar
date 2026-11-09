import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  FileImage,
  Trash2,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Download,
  FileText,
  RefreshCw,
  Sliders,
  Layers,
  ArrowRight,
  ShieldAlert,
  HelpCircle,
  Info,
} from 'lucide-react';
import { SonarAnalysisResult, HumanReviewStatus, SonarSettings } from '../types/sonar';
import { SAMPLE_SONAR_IMAGES, loadImageAsBase64 } from '../utils/samples';
import { ConfidenceGauge } from './ConfidenceGauge';
import { DetectionVisualization } from './DetectionVisualization';
import { DetectionCards } from './DetectionCards';
import { exportAnalysisToPDF, exportAnalysisToCSV, SCIENTIFIC_DISCLAIMER } from '../utils/exportReport';

interface SonarImageAnalysisProps {
  currentAnalysis: SonarAnalysisResult | null;
  onAnalysisComplete: (result: SonarAnalysisResult) => void;
  onUpdateAnalysis: (result: SonarAnalysisResult) => void;
  settings: SonarSettings;
  pendingSampleId?: string | null;
  onClearPendingSample?: () => void;
}

export const SonarImageAnalysis: React.FC<SonarImageAnalysisProps> = ({
  currentAnalysis,
  onAnalysisComplete,
  onUpdateAnalysis,
  settings,
  pendingSampleId,
  onClearPendingSample,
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

  // Auto-load pending sample if passed from dashboard
  useEffect(() => {
    if (pendingSampleId) {
      handleSelectSample(pendingSampleId);
      onClearPendingSample?.();
    }
  }, [pendingSampleId]);

  // Process File upload
  const handleFileChange = (file: File) => {
    if (!file) return;
    setErrorMessage(null);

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
      };

      onAnalysisComplete(completeResult);
    } catch (err: any) {
      console.error('Analysis error:', err);
      setErrorMessage(
        err.message || 'An error occurred during AI analysis. Please verify your Gemini API key in Settings.'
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

    // Check if any detections still require review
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
  };

  const stagesList = [
    { step: 1, label: 'Image Uploaded' },
    { step: 2, label: 'Sonar Preprocessing' },
    { step: 3, label: 'AI Feature Analysis' },
    { step: 4, label: 'Seabed Classification' },
    { step: 5, label: 'Confidence Scoring' },
    { step: 6, label: 'Analysis Completed' },
  ];

  // Active view: either showing analysis results OR the upload staging interface
  const displayResult = currentAnalysis;

  return (
    <div className="space-y-6">
      {/* Upload & Staging Panel */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileImage className="w-5 h-5 text-cyan-400" />
              <span>Side-Scan Sonar Inspection Workbench</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Analyze exported acoustic waterfall images (PNG, JPG, TIFF, WEBP) to detect anthropogenic debris.
            </p>
          </div>

          {/* Sample quick switcher buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 font-medium mr-1">Sample Scans:</span>
            {SAMPLE_SONAR_IMAGES.map((sample) => (
              <button
                key={sample.id}
                onClick={() => handleSelectSample(sample.id)}
                disabled={isAnalyzing}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-cyan-300 border border-slate-700/80 transition-colors disabled:opacity-50"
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
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center ${
              isDragOver
                ? 'border-cyan-400 bg-cyan-950/20'
                : 'border-slate-800 hover:border-slate-700 bg-slate-950/60'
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
            <div className="w-14 h-14 rounded-2xl bg-cyan-950/50 border border-cyan-800/60 flex items-center justify-center text-cyan-400 mb-4 shadow-lg shadow-cyan-950/50">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Select or Drop a Side-Scan Sonar Image
            </h3>
            <p className="text-xs text-slate-400 max-w-md">
              Supports standard hydrographic survey exports (PNG, JPEG, WEBP, TIFF). Echograms with acoustic shadows and specular highlights yield optimal detection accuracy.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200 border border-slate-700">
                Browse Files
              </span>
              <span className="text-xs text-slate-500">or load sample dataset above</span>
            </div>
          </div>
        )}

        {/* Staged Image Preview Bar (Prior to analysis) */}
        {stagedImage && !displayResult && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <img
                  src={stagedImage.dataUrl}
                  alt="Staged Preview"
                  className="w-20 h-16 object-cover rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                />
                <div className="text-xs">
                  <h4 className="font-bold text-white truncate max-w-xs">{stagedImage.name}</h4>
                  <p className="text-slate-400 mt-0.5">
                    {stagedImage.width} x {stagedImage.height} px · {(stagedImage.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                  <p className="text-cyan-400 font-mono text-[11px] mt-0.5">
                    Ready for Gemini 3.8 Flash Vision Inference
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  onClick={handleClear}
                  disabled={isAnalyzing}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>

                {/* Prominent Run Button */}
                <button
                  onClick={handleRunAnalysis}
                  disabled={isAnalyzing}
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/20 disabled:opacity-50"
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
          </div>
        )}

        {/* Analysis Stages Indicator (Section 5) */}
        {isAnalyzing && (
          <div className="mt-4 p-4 rounded-xl bg-slate-950/80 border border-cyan-900/40">
            <div className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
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
                        ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow-sm shadow-cyan-500/20'
                        : isPassed
                        ? 'bg-slate-900/80 border-emerald-900/60 text-emerald-400'
                        : 'bg-slate-950/40 border-slate-800/80 text-slate-500'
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
          <div className="mt-4 p-3.5 rounded-xl bg-red-950/50 border border-red-800/60 text-red-200 text-xs flex items-start gap-2.5">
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
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-300">Active Scan:</span>
              <span className="text-xs font-mono font-bold text-white bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                {displayResult.image_name}
              </span>
              <span className="text-xs text-slate-400 hidden sm:inline">
                Analyzed with {displayResult.model_used} in {displayResult.processing_time_ms || 1200}ms
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => exportAnalysisToPDF(displayResult)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => exportAnalysisToCSV(displayResult)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={handleClear}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors"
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
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-white">
                    Identified Acoustic Targets ({displayResult.detections.length})
                  </h3>
                  <span className="text-xs text-slate-400">
                    Click target card to spotlight on canvas
                  </span>
                </div>
                <DetectionCards
                  detections={displayResult.detections}
                  selectedObjectId={selectedObjectId}
                  onSelectObject={(id) => setSelectedObjectId(id)}
                  onUpdateHumanReview={handleUpdateHumanReview}
                />
              </div>
            </div>

            {/* Right 1 Col: Overall Score, Summary & Limitations */}
            <div className="space-y-4">
              {/* Overall Assessment Score & Gauge */}
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Assessment Rating</h3>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                      displayResult.overall_classification.includes('Man-Made')
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                        : displayResult.overall_classification.includes('Natural')
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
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
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center">
                  <div className="p-2 rounded-lg bg-slate-950/60">
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Man-Made</span>
                    <span className="text-sm font-bold font-mono text-rose-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Man-Made').length}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/60">
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Natural</span>
                    <span className="text-sm font-bold font-mono text-emerald-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Natural').length}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/60">
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Uncertain</span>
                    <span className="text-sm font-bold font-mono text-amber-400 tabular-nums">
                      {displayResult.detections.filter((d) => d.classification === 'Unknown' || d.classification === 'Acoustic Artifact').length}
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Generated Interpretation Summary */}
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  <span>Acoustic Interpretation Summary</span>
                </h4>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {displayResult.image_summary}
                </p>
              </div>

              {/* Technical Limitations */}
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Technical Limitations & Caveats
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-400 list-disc list-inside">
                  {displayResult.limitations.map((lim, idx) => (
                    <li key={idx} className="leading-snug">
                      {lim}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Mandatory Scientific Disclaimer (Section 16) */}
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
