/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardOverview } from './components/DashboardOverview';
import { SonarImageAnalysis } from './components/SonarImageAnalysis';
import { DetectionHistory } from './components/DetectionHistory';
import { ReportsView } from './components/ReportsView';
import { AboutProject } from './components/AboutProject';
import { SettingsModal } from './components/SettingsModal';
import { SonarAnalysisResult, SonarSettings } from './types/sonar';
import { SAMPLE_SONAR_IMAGES, loadImageAsBase64 } from './utils/samples';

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

  // History State
  const [history, setHistory] = useState<SonarAnalysisResult[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HISTORY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Active analysis item being inspected in SonarImageAnalysis view
  const [currentAnalysis, setCurrentAnalysis] = useState<SonarAnalysisResult | null>(null);
  const [pendingSampleId, setPendingSampleId] = useState<string | null>(null);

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

  // Synchronize History to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history));
    } catch (e) {
      console.warn('LocalStorage save history failed:', e);
    }
  }, [history]);

  // Handle new analysis completion
  const handleAnalysisComplete = (newResult: SonarAnalysisResult) => {
    setCurrentAnalysis(newResult);
    setHistory((prev) => [newResult, ...prev]);
    setActiveTab('analysis');
  };

  // Handle updating an existing analysis (e.g. human verification)
  const handleUpdateAnalysis = (updatedResult: SonarAnalysisResult) => {
    setCurrentAnalysis(updatedResult);
    setHistory((prev) =>
      prev.map((item) => (item.id === updatedResult.id ? updatedResult : item))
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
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
          />
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden bg-black/80 backdrop-blur-sm">
            <div className="w-64 h-full bg-slate-950 border-r border-slate-800 shadow-2xl flex flex-col">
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
              />
            </div>
            <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-slate-950">
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTab === 'dashboard' && (
              <DashboardOverview
                history={history}
                onOpenAnalysis={handleOpenAnalysis}
                onNavigateToAnalysis={() => {
                  setCurrentAnalysis(null);
                  setActiveTab('analysis');
                }}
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
              />
            )}

            {activeTab === 'history' && (
              <DetectionHistory
                history={history}
                onOpenAnalysis={handleOpenAnalysis}
                onDeleteAnalysis={handleDeleteAnalysis}
                onClearHistory={handleClearHistory}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                history={history}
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
        onUpdateSettings={setSettings}
        onResetHistory={handleClearHistory}
      />
    </div>
  );
}
