import React from 'react';
import { X, Settings, Sliders, Cpu, Palette, RotateCcw, Shield } from 'lucide-react';
import { SonarSettings } from '../types/sonar';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SonarSettings;
  onUpdateSettings: (newSettings: SonarSettings) => void;
  onResetHistory: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetHistory,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Settings className="w-5 h-5 text-cyan-400" />
            <span>Inspection Engine Settings</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-300">
          {/* AI Model Selection */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Vision Inference Model</span>
            </div>
            <p className="text-slate-400">
              Select the Gemini multimodal vision model used for Side-Scan Sonar echogram analysis.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => onUpdateSettings({ ...settings, model: 'gemini-3.8-flash' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  settings.model === 'gemini-3.8-flash'
                    ? 'bg-cyan-950/60 border-cyan-500 text-white ring-1 ring-cyan-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-bold text-slate-200">Gemini 3.8 Flash</div>
                <div className="text-[11px] text-cyan-400 mt-0.5">Recommended · Multimodal</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  High acoustic sensitivity & shadow discrimination
                </div>
              </button>

              <button
                onClick={() => onUpdateSettings({ ...settings, model: 'gemini-3.1-flash-lite' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  settings.model === 'gemini-3.1-flash-lite'
                    ? 'bg-cyan-950/60 border-cyan-500 text-white ring-1 ring-cyan-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-bold text-slate-200">Gemini 3.1 Flash Lite</div>
                <div className="text-[11px] text-slate-400 mt-0.5">High Speed · Low Latency</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Rapid preliminary swath sweep
                </div>
              </button>
            </div>
          </div>

          {/* Confidence Thresholds */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Confidence Classification Thresholds</span>
            </div>
            <p className="text-slate-400">
              Define the percentage bounds for labeling detection likelihood.
            </p>

            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-rose-400 font-medium">High Confidence Threshold</span>
                  <span className="font-mono font-bold text-white">{settings.highConfidenceThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="70"
                  max="95"
                  value={settings.highConfidenceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, highConfidenceThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-amber-400 font-medium">Moderate Confidence Threshold</span>
                  <span className="font-mono font-bold text-white">{settings.moderateConfidenceThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="79"
                  value={settings.moderateConfidenceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, moderateConfidenceThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-yellow-400 font-medium">Uncertain Floor Threshold</span>
                  <span className="font-mono font-bold text-white">{settings.uncertainThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="49"
                  value={settings.uncertainThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, uncertainThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Palette preference */}
          <div className="space-y-2 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Palette className="w-4 h-4 text-cyan-400" />
              <span>Default Sonar Palette</span>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {(['default', 'grayscale', 'cyan', 'inverted'] as const).map((pal) => (
                <button
                  key={pal}
                  onClick={() => onUpdateSettings({ ...settings, colorPalette: pal })}
                  className={`py-2 px-2 rounded-lg border text-center uppercase font-mono font-semibold transition-all ${
                    settings.colorPalette === pal
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pal === 'default' ? 'Sepia' : pal}
                </button>
              ))}
            </div>
          </div>

          {/* Data Reset */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-200">Local Inspection Cache</div>
              <div className="text-[11px] text-slate-500">Clear stored session scans and reviews</div>
            </div>
            <button
              onClick={() => {
                onResetHistory();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-900 text-xs font-medium transition-colors"
            >
              Reset Data
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-colors"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
