/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardOverview } from './components/DashboardOverview';
import { SonarImageAnalysis } from './components/SonarImageAnalysis';
import { BulkFolderAnalysis } from './components/BulkFolderAnalysis';
import { DetectionHistory } from './components/DetectionHistory';
import { ReportsView } from './components/ReportsView';
import { AboutProject } from './components/AboutProject';
import { SettingsModal } from './components/SettingsModal';
import { MapView } from './components/MapView';
import {
  BulkQueueItem,
  GeoLocation,
  SonarAnalysisResult,
  SonarSettings,
} from './types/sonar';
import { SAMPLE_SONAR_IMAGES, loadImageAsBase64 } from './utils/samples';
import {
  DiscoveredFile,
  computePeakManMadeConfidence,
  inferMimeType,
  readImageFileAsDataUrl,
} from './utils/fileLoader';
import {
  extractExifGpsFromFile,
  isValidGeo,
  isValidGeoExtent,
  sanitizeHistoryGeoFields,
} from './utils/geo';

const STORAGE_KEY_HISTORY = 'sonar_ai_history_v1';
const STORAGE_KEY_SETTINGS = 'sonar_ai_settings_v1';

const DEFAULT_SETTINGS: SonarSettings = {
  model: 'gemini-3.8-flash',
  highConfidenceThreshold: 80,
  moderateConfidenceThreshold: 60,
  uncertainThreshold: 40,
  colorPalette: 'default',
  showBoundingBoxes: true,
  theme: 'dark',
  coordinateFormat: 'dd',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Settings State
  const [settings, setSettings] = useState<SonarSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  // History State (backward-compatible with older records without geo fields)
  const [history, setHistory] = useState<SonarAnalysisResult[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HISTORY);
      return saved ? sanitizeHistoryGeoFields(JSON.parse(saved)) : [];
    } catch {
      return [];
    }
  });

  // Active analysis item being inspected in SonarImageAnalysis view
  const [currentAnalysis, setCurrentAnalysis] = useState<SonarAnalysisResult | null>(null);
  const [pendingSampleId, setPendingSampleId] = useState<string | null>(null);

  // Bulk Folder Analysis State (lifted so it persists across tab navigation)
  const [bulkQueue, setBulkQueue] = useState<BulkQueueItem[]>([]);
  const [bulkFolderName, setBulkFolderName] = useState<string>('');
  const [bulkSkippedCount, setBulkSkippedCount] = useState<number>(0);
  const [bulkBatchId, setBulkBatchId] = useState<string>('');
  const [isBulkRunning, setIsBulkRunning] = useState<boolean>(false);
  const [isBulkPaused, setIsBulkPaused] = useState<boolean>(false);
  const [bulkConcurrency, setBulkConcurrency] = useState<number>(2);
  const [bulkPriorityThreshold, setBulkPriorityThreshold] = useState<number>(
    settings.highConfidenceThreshold
  );
  const [bulkDefaultGeo, setBulkDefaultGeo] = useState<GeoLocation | undefined>(undefined);

  // Refs to control async batch workers safely
  const bulkQueueRef = useRef<BulkQueueItem[]>([]);
  const bulkPausedRef = useRef<boolean>(false);
  const bulkStopRef = useRef<boolean>(false);
  const bulkBatchIdRef = useRef<string>('');
  const bulkFolderNameRef = useRef<string>('');
  const bulkDefaultGeoRef = useRef<GeoLocation | undefined>(undefined);
  const settingsRef = useRef<SonarSettings>(settings);

  useEffect(() => {
    bulkQueueRef.current = bulkQueue;
  }, [bulkQueue]);

  useEffect(() => {
    bulkPausedRef.current = isBulkPaused;
  }, [isBulkPaused]);

  useEffect(() => {
    bulkBatchIdRef.current = bulkBatchId;
  }, [bulkBatchId]);

  useEffect(() => {
    bulkFolderNameRef.current = bulkFolderName;
  }, [bulkFolderName]);

  useEffect(() => {
    bulkDefaultGeoRef.current = bulkDefaultGeo;
  }, [bulkDefaultGeo]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Synchronize Settings to LocalStorage and Theme to Document Element
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings]);

  // Synchronize History to LocalStorage (guarded against QuotaExceededError on large bulk batches)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history));
    } catch {
      try {
        // Fallback: persist only the most recent 10 entries when bulk images exceed browser quota
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 10)));
      } catch {
        console.warn('LocalStorage quota reached; history kept in session memory.');
      }
    }
  }, [history]);

  // Helper to revoke blob preview URLs cleanly
  const revokeBlobUrl = (url?: string) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  };

  // Add a bulk folder / multi-file batch to the queue
  const handleAddBulkFiles = (
    discovered: DiscoveredFile[],
    detectedFolderName: string,
    skipped: number
  ) => {
    const newBatchId = bulkBatchId || `BATCH-${Date.now().toString(36).toUpperCase()}`;
    if (!bulkBatchId) setBulkBatchId(newBatchId);
    if (!bulkFolderName) setBulkFolderName(detectedFolderName);
    setBulkSkippedCount((prev) => prev + skipped);

    setBulkQueue((prev) => {
      const startIndex = prev.length;
      const existingPaths = new Set(prev.map((p) => `${p.relativePath}:${p.sizeBytes}`));

      const additions: BulkQueueItem[] = [];
      discovered.forEach((entry, idx) => {
        const dedupeKey = `${entry.relativePath}:${entry.file.size}`;
        if (existingPaths.has(dedupeKey)) return;

        const mimeType = inferMimeType(entry.file);
        const canPreview = mimeType !== 'image/tiff';
        const previewUrl = canPreview ? URL.createObjectURL(entry.file) : undefined;

        additions.push({
          id: `BQ-${Date.now().toString(36)}-${startIndex + idx}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          fileName: entry.file.name,
          relativePath: entry.relativePath,
          sizeBytes: entry.file.size,
          mimeType,
          file: entry.file,
          previewUrl,
          width: 0,
          height: 0,
          status: 'queued',
          peakManMadeConfidence: 0,
          orderIndex: startIndex + idx,
        });
      });

      return [...prev, ...additions];
    });

    // Best-effort client-side EXIF GPS extraction for newly added files
    discovered.forEach((entry) => {
      void extractExifGpsFromFile(entry.file).then((gps) => {
        if (!gps) return;
        setBulkQueue((prev) =>
          prev.map((item) =>
            item.relativePath === entry.relativePath &&
            item.sizeBytes === entry.file.size &&
            !item.geo
              ? { ...item, geo: gps }
              : item
          )
        );
      });
    });
  };

  // Apply CSV filename->location mapping to matching bulk queue items & completed results
  const handleApplyBulkGeoCsv = (matched: Map<string, GeoLocation>) => {
    const updatedResultIds = new Map<string, GeoLocation>();

    setBulkQueue((prev) =>
      prev.map((item) => {
        const geo = matched.get(item.relativePath) || matched.get(item.fileName);
        if (!geo) return item;
        if (item.result) {
          updatedResultIds.set(item.result.id, geo);
          return { ...item, geo, result: { ...item.result, geo } };
        }
        return { ...item, geo };
      })
    );

    if (updatedResultIds.size > 0) {
      setHistory((prev) =>
        prev.map((h) => {
          const geo = updatedResultIds.get(h.id);
          return geo ? { ...h, geo } : h;
        })
      );
      setCurrentAnalysis((prev) => {
        if (!prev) return prev;
        const geo = updatedResultIds.get(prev.id);
        return geo ? { ...prev, geo } : prev;
      });
    }
  };

  // Load the 4 built-in sonar samples as a demo folder batch
  const handleLoadDemoFolder = () => {
    const newBatchId = `BATCH-DEMO-${Date.now().toString(36).toUpperCase()}`;
    setBulkBatchId(newBatchId);
    setBulkFolderName('Demo_Survey_Folder');
    setBulkSkippedCount(0);

    setBulkQueue((prev) => {
      prev.forEach((item) => revokeBlobUrl(item.previewUrl));
      return SAMPLE_SONAR_IMAGES.map((sample, idx) => ({
        id: `DEMO-${sample.id}-${idx}`,
        fileName: `${sample.title}.jpg`,
        relativePath: `Demo_Survey_Folder/${String(idx + 1).padStart(2, '0')}_${sample.id}.jpg`,
        sizeBytes: 0,
        mimeType: 'image/jpeg',
        sampleSrc: sample.src,
        previewUrl: sample.src,
        width: 0,
        height: 0,
        status: 'queued',
        peakManMadeConfidence: 0,
        orderIndex: idx,
      }));
    });
  };

  // Analyze a single queue item via the live Gemini backend endpoint
  const analyzeSingleQueueItem = async (item: BulkQueueItem): Promise<void> => {
    const startedAt = performance.now();

    setBulkQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: 'analyzing', error: undefined } : q))
    );

    try {
      let dataUrl = '';
      let mimeType = item.mimeType || 'image/jpeg';
      let width = item.width;
      let height = item.height;
      let sizeBytes = item.sizeBytes;

      if (item.file) {
        const loaded = await readImageFileAsDataUrl(item.file, 1600);
        dataUrl = loaded.dataUrl;
        mimeType = loaded.mimeType;
        width = loaded.width;
        height = loaded.height;
      } else if (item.sampleSrc) {
        const loaded = await loadImageAsBase64(item.sampleSrc);
        dataUrl = loaded.dataUrl;
        mimeType = 'image/jpeg';
        width = loaded.width;
        height = loaded.height;
        sizeBytes = loaded.sizeBytes;
      } else {
        throw new Error('Source image data is unavailable.');
      }

      const activeModel = settingsRef.current.model || 'gemini-3.8-flash';
      const response = await fetch('/api/analyze-sonar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          model: activeModel,
        }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || `Server error (${response.status})`);
      }

      const rawResult = await response.json();
      const elapsed = Math.round(performance.now() - startedAt);

      const resolvedGeo = item.geo || bulkDefaultGeoRef.current;

      const analysisResult: SonarAnalysisResult = {
        id: `SSS-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 5)
          .toUpperCase()}`,
        image_name: item.fileName,
        relative_path: item.relativePath,
        batch_id: bulkBatchIdRef.current || undefined,
        batch_name: bulkFolderNameRef.current || undefined,
        timestamp: new Date().toISOString(),
        image_data_url: dataUrl,
        dimensions: { width, height },
        file_size_bytes: sizeBytes,
        image_summary: rawResult.image_summary || 'Analysis complete.',
        overall_classification: rawResult.overall_classification || 'Unknown',
        overall_man_made_confidence: rawResult.overall_man_made_confidence ?? 0,
        total_detected_objects: rawResult.detections?.length || 0,
        human_verification_required: rawResult.human_verification_required ?? true,
        detections: (rawResult.detections || []).map((det: any, idx: number) => ({
          ...det,
          object_id: det.object_id || idx + 1,
          human_review: 'Pending',
        })),
        limitations: rawResult.limitations || [
          'Classification is based on visible sonar acoustic signatures only.',
        ],
        model_used: activeModel,
        processing_time_ms: elapsed,
        ...(resolvedGeo ? { geo: resolvedGeo } : {}),
      };

      const peak = computePeakManMadeConfidence(analysisResult);

      setBulkQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: 'completed',
                width,
                height,
                sizeBytes,
                result: analysisResult,
                peakManMadeConfidence: peak,
                error: undefined,
              }
            : q
        )
      );

      setHistory((prev) => [analysisResult, ...prev]);
    } catch (err: any) {
      setBulkQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: 'error',
                error: err?.message || 'Failed to analyze sonar image.',
              }
            : q
        )
      );
    }
  };

  // Start / resume the concurrent bulk folder analysis runner
  const handleStartBulk = async () => {
    if (isBulkRunning) return;

    bulkStopRef.current = false;
    bulkPausedRef.current = false;
    setIsBulkPaused(false);
    setIsBulkRunning(true);

    const pendingIds = bulkQueueRef.current
      .filter((item) => item.status === 'queued')
      .map((item) => item.id);

    let cursor = 0;
    const workerCount = Math.max(1, Math.min(3, bulkConcurrency));

    const runWorker = async () => {
      while (!bulkStopRef.current) {
        // Respect pause state
        while (bulkPausedRef.current && !bulkStopRef.current) {
          await new Promise((r) => setTimeout(r, 200));
        }
        if (bulkStopRef.current) break;

        if (cursor >= pendingIds.length) break;
        const nextId = pendingIds[cursor++];
        const item = bulkQueueRef.current.find((q) => q.id === nextId);
        if (!item || item.status !== 'queued') continue;

        await analyzeSingleQueueItem(item);
      }
    };

    try {
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    } finally {
      setIsBulkRunning(false);
      setIsBulkPaused(false);
      bulkPausedRef.current = false;
    }
  };

  const handlePauseToggleBulk = () => {
    setIsBulkPaused((prev) => {
      const next = !prev;
      bulkPausedRef.current = next;
      return next;
    });
  };

  const handleStopBulk = () => {
    bulkStopRef.current = true;
    bulkPausedRef.current = false;
    setIsBulkPaused(false);
  };

  const handleRetryFailedBulk = () => {
    const nextQueue = bulkQueueRef.current.map((q) =>
      q.status === 'error' ? { ...q, status: 'queued' as const, error: undefined } : q
    );
    bulkQueueRef.current = nextQueue;
    setBulkQueue(nextQueue);
    bulkStopRef.current = false;
    void handleStartBulk();
  };

  const handleClearBulkQueue = () => {
    bulkStopRef.current = true;
    setIsBulkRunning(false);
    setIsBulkPaused(false);
    bulkQueueRef.current.forEach((item) => revokeBlobUrl(item.previewUrl));
    setBulkQueue([]);
    setBulkFolderName('');
    setBulkSkippedCount(0);
    setBulkBatchId('');
  };

  const handleRemoveBulkItem = (id: string) => {
    setBulkQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) revokeBlobUrl(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  // Handle new single-image analysis completion
  const handleAnalysisComplete = (newResult: SonarAnalysisResult) => {
    setCurrentAnalysis(newResult);
    setHistory((prev) => [newResult, ...prev]);
    setActiveTab('analysis');
  };

  // Handle updating an existing analysis (e.g. human verification) and sync with bulkQueue
  const handleUpdateAnalysis = (updatedResult: SonarAnalysisResult) => {
    setCurrentAnalysis(updatedResult);
    setHistory((prev) =>
      prev.map((item) => (item.id === updatedResult.id ? updatedResult : item))
    );
    setBulkQueue((prev) =>
      prev.map((q) =>
        q.result?.id === updatedResult.id
          ? {
              ...q,
              result: updatedResult,
              peakManMadeConfidence: computePeakManMadeConfidence(updatedResult),
            }
          : q
      )
    );
  };

  // Reopen a specific scan from history or dashboard
  const handleOpenAnalysis = (scanId: string) => {
    const scan = history.find((h) => h.id === scanId);
    if (scan) {
      setCurrentAnalysis(scan);
      setActiveTab('analysis');
    }
  };

  // Inspect a completed result directly from the bulk folder queue
  const handleInspectBulkResult = (result: SonarAnalysisResult) => {
    setCurrentAnalysis(result);
    setActiveTab('analysis');
  };

  // Delete scan from history
  const handleDeleteAnalysis = (scanId: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== scanId));
    if (currentAnalysis?.id === scanId) {
      setCurrentAnalysis(null);
    }
  };

  // Clear entire history
  const handleClearHistory = () => {
    setHistory([]);
    setCurrentAnalysis(null);
  };

  // Direct load sample from dashboard or sample shortcut
  const handleLoadSampleDirect = (sampleId: string) => {
    setCurrentAnalysis(null);
    setPendingSampleId(sampleId);
    setActiveTab('analysis');
  };

  const handleToggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  return (
    <div className="min-h-screen tactical-canvas text-neutral-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-black">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setIsMobileMenuOpen(false);
        }}
        onQuickUpload={() => {
          setCurrentAnalysis(null);
          setActiveTab('analysis');
          setIsMobileMenuOpen(false);
        }}
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenSettings={() => setIsSettingsOpen(true)}
            historyCount={history.length}
            geoTaggedCount={
              history.filter((h) => isValidGeo(h.geo) || isValidGeoExtent(h.geoExtent)).length
            }
            bulkQueueCount={bulkQueue.length}
            isBulkRunning={isBulkRunning}
          />
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden bg-black/85 backdrop-blur-sm">
            <div className="w-64 h-full bg-[#070908] border-r border-neutral-800 shadow-2xl flex flex-col">
              <Sidebar
                activeTab={activeTab}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  setIsMobileMenuOpen(false);
                }}
                onOpenSettings={() => {
                  setIsSettingsOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                historyCount={history.length}
                geoTaggedCount={
                  history.filter((h) => isValidGeo(h.geo) || isValidGeoExtent(h.geoExtent)).length
                }
                bulkQueueCount={bulkQueue.length}
                isBulkRunning={isBulkRunning}
              />
            </div>
            <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-transparent">
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTab === 'dashboard' && (
              <DashboardOverview
                history={history}
                onOpenAnalysis={handleOpenAnalysis}
                onNavigateToAnalysis={() => {
                  setCurrentAnalysis(null);
                  setActiveTab('analysis');
                }}
                onNavigateToBulk={() => setActiveTab('bulk')}
                onLoadSample={handleLoadSampleDirect}
              />
            )}

            {activeTab === 'analysis' && (
              <SonarImageAnalysis
                currentAnalysis={currentAnalysis}
                onAnalysisComplete={handleAnalysisComplete}
                onUpdateAnalysis={handleUpdateAnalysis}
                settings={settings}
                pendingSampleId={pendingSampleId}
                onClearPendingSample={() => setPendingSampleId(null)}
                onBackToBulk={() => setActiveTab('bulk')}
                onOpenBulk={() => setActiveTab('bulk')}
              />
            )}

            {activeTab === 'bulk' && (
              <BulkFolderAnalysis
                queue={bulkQueue}
                folderName={bulkFolderName}
                skippedCount={bulkSkippedCount}
                isRunning={isBulkRunning}
                isPaused={isBulkPaused}
                concurrency={bulkConcurrency}
                priorityThreshold={bulkPriorityThreshold}
                settings={settings}
                onAddFiles={handleAddBulkFiles}
                onLoadDemoFolder={handleLoadDemoFolder}
                onStart={handleStartBulk}
                onPauseToggle={handlePauseToggleBulk}
                onStop={handleStopBulk}
                onRetryFailed={handleRetryFailedBulk}
                onClearQueue={handleClearBulkQueue}
                onRemoveItem={handleRemoveBulkItem}
                onChangeConcurrency={setBulkConcurrency}
                onChangePriorityThreshold={setBulkPriorityThreshold}
                onInspectResult={handleInspectBulkResult}
                defaultGeo={bulkDefaultGeo}
                onChangeDefaultGeo={setBulkDefaultGeo}
                onApplyGeoCsvMap={handleApplyBulkGeoCsv}
              />
            )}

            {activeTab === 'map' && (
              <MapView
                history={history}
                coordinateFormat={settings.coordinateFormat || 'dd'}
                onOpenAnalysis={handleOpenAnalysis}
                onGoToAnalysis={() => {
                  setCurrentAnalysis(null);
                  setActiveTab('analysis');
                }}
                onGoToBulk={() => setActiveTab('bulk')}
              />
            )}

            {activeTab === 'history' && (
              <DetectionHistory
                history={history}
                coordinateFormat={settings.coordinateFormat || 'dd'}
                onOpenAnalysis={handleOpenAnalysis}
                onDeleteAnalysis={handleDeleteAnalysis}
                onClearHistory={handleClearHistory}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                history={history}
                coordinateFormat={settings.coordinateFormat || 'dd'}
                onOpenAnalysis={handleOpenAnalysis}
              />
            )}

            {activeTab === 'about' && <AboutProject />}
          </div>
        </main>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(next) => {
          setSettings(next);
          setBulkPriorityThreshold(next.highConfidenceThreshold);
        }}
        onResetHistory={handleClearHistory}
      />
    </div>
  );
}
