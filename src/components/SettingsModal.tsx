import React from 'react';
import { X, Settings, Sliders, Cpu, Palette, MapPin } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-[#090d0b] border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="tactical-rule absolute inset-x-0 top-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Settings className="w-5 h-5 text-emerald-400" />
            <span>Inspection Engine Settings</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-neutral-300">
          {/* AI Model Selection */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>Vision Inference Model</span>
            </div>
            <p className="text-neutral-400">
              Select the Gemini multimodal vision model used for Side-Scan Sonar echogram analysis.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => onUpdateSettings({ ...settings, model: 'gemini-3.8-flash' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  settings.model === 'gemini-3.8-flash'
                    ? 'bg-emerald-950/50 border-emerald-500 text-white ring-1 ring-emerald-500/40'
                    : 'bg-[#040605] border-neutral-800 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="font-bold text-neutral-100">Gemini 3.8 Flash</div>
                <div className="text-[11px] text-emerald-400 mt-0.5">Recommended · Multimodal</div>
                <div className="text-[10px] text-neutral-500 mt-1">
                  High acoustic sensitivity & shadow discrimination
                </div>
              </button>

              <button
                onClick={() => onUpdateSettings({ ...settings, model: 'gemini-3.1-flash-lite' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  settings.model === 'gemini-3.1-flash-lite'
                    ? 'bg-red-950/45 border-red-500 text-white ring-1 ring-red-500/40'
                    : 'bg-[#040605] border-neutral-800 text-neutral-400 hover:border-neutral-700'
                }`}
              >
                <div className="font-bold text-neutral-100">Gemini 3.1 Flash Lite</div>
                <div className="text-[11px] text-red-400 mt-0.5">High Speed · Low Latency</div>
                <div className="text-[10px] text-neutral-500 mt-1">
                  Rapid preliminary swath sweep
                </div>
              </button>
            </div>
          </div>

          {/* Confidence Thresholds */}
          <div className="space-y-3 pt-3 border-t border-neutral-800">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Sliders className="w-4 h-4 text-red-400" />
              <span>Confidence Classification Thresholds</span>
            </div>
            <p className="text-neutral-400">
              Define the percentage bounds for labeling detection likelihood.
            </p>

            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-red-400 font-medium">High Confidence Threshold</span>
                  <span className="font-mono font-bold text-white tabular-nums">{settings.highConfidenceThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="70"
                  max="95"
                  value={settings.highConfidenceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, highConfidenceThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-red-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-amber-400 font-medium">Moderate Confidence Threshold</span>
                  <span className="font-mono font-bold text-white tabular-nums">{settings.moderateConfidenceThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="79"
                  value={settings.moderateConfidenceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, moderateConfidenceThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-emerald-400 font-medium">Uncertain Floor Threshold</span>
                  <span className="font-mono font-bold text-white tabular-nums">{settings.uncertainThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="49"
                  value={settings.uncertainThreshold}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, uncertainThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Palette preference */}
          <div className="space-y-2 pt-3 border-t border-neutral-800">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <Palette className="w-4 h-4 text-emerald-400" />
              <span>Default Sonar Palette</span>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {(['default', 'grayscale', 'cyan', 'inverted'] as const).map((pal) => (
                <button
                  key={pal}
                  onClick={() => onUpdateSettings({ ...settings, colorPalette: pal })}
                  className={`py-2 px-2 rounded-lg border text-center uppercase font-mono font-semibold transition-all ${
                    settings.colorPalette === pal
                      ? 'bg-emerald-500 text-black border-emerald-400 font-bold'
                      : 'bg-[#040605] border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  {pal === 'default' ? 'Sepia' : pal === 'cyan' ? 'Phosphor' : pal}
                </button>
              ))}
            </div>
          </div>

          {/* Coordinate display format */}
          <div className="space-y-2 pt-3 border-t border-neutral-800">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>Coordinate Display Format</span>
            </div>
            <p className="text-neutral-400">
              Choose how latitude and longitude are shown across panels, map popups, and PDF reports.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => onUpdateSettings({ ...settings, coordinateFormat: 'dd' })}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  (settings.coordinateFormat || 'dd') === 'dd'
                    ? 'bg-emerald-950/50 border-emerald-500 text-white ring-1 ring-emerald-500/40'
                    : 'bg-[#040605] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-xs">Decimal Degrees</div>
                <div className="font-mono text-[10px] text-emerald-400 mt-0.5">36.80350, -121.90120</div>
              </button>
              <button
                onClick={() => onUpdateSettings({ ...settings, coordinateFormat: 'dms' })}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  settings.coordinateFormat === 'dms'
                    ? 'bg-emerald-950/50 border-emerald-500 text-white ring-1 ring-emerald-500/40'
                    : 'bg-[#040605] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-xs">Degrees-Minutes-Seconds</div>
                <div className="font-mono text-[10px] text-emerald-400 mt-0.5">36° 48&apos; 12.60&quot; N</div>
              </button>
            </div>
          </div>

          {/* Data Reset */}
          <div className="pt-3 border-t border-neutral-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-neutral-200">Local Inspection Cache</div>
              <div className="text-[11px] text-neutral-500">Clear stored session scans and reviews</div>
            </div>
            <button
              onClick={() => {
                onResetHistory();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/80 text-xs font-medium transition-colors"
            >
              Reset Data
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#040605] border-t border-neutral-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs transition-all shadow-md shadow-red-950/50"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
