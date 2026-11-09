import React from 'react';
import {
  ShieldAlert,
  CheckCircle,
  HelpCircle,
  Info,
  UserCheck,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { SonarDetection, HumanReviewStatus } from '../types/sonar';

interface DetectionCardsProps {
  detections: SonarDetection[];
  selectedObjectId: number | null;
  onSelectObject: (id: number | null) => void;
  onUpdateHumanReview: (objectId: number, reviewStatus: HumanReviewStatus) => void;
}

export const DetectionCards: React.FC<DetectionCardsProps> = ({
  detections,
  selectedObjectId,
  onSelectObject,
  onUpdateHumanReview,
}) => {
  if (detections.length === 0) {
    return (
      <div className="p-8 text-center bg-slate-900/50 rounded-xl border border-slate-800 text-slate-400">
        <Info className="w-8 h-8 text-slate-500 mx-auto mb-2" />
        <h4 className="text-sm font-semibold text-slate-200">No Target Objects Detected</h4>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          The AI did not identify localized high-contrast anomalies in this sonar scan. The seafloor appears uniform.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Human in the loop advisory note */}
      <div className="flex items-start gap-2.5 p-3 rounded-lg bg-cyan-950/30 border border-cyan-800/40 text-cyan-200 text-xs leading-relaxed">
        <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-cyan-300">Human-in-the-Loop Protocol: </span>
          AI detections are preliminary findings. Hydrographers and researchers should inspect acoustic shadows and specular returns to confirm classifications.
        </div>
      </div>

      {/* Grid of detected feature cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {detections.map((det) => {
          const isSelected = det.object_id === selectedObjectId;

          // Badges and styling based on AI classification
          let aiBadgeColor = 'text-amber-400 border-amber-500/30 bg-amber-500/10';
          let aiIcon = HelpCircle;
          if (det.classification === 'Man-Made') {
            aiBadgeColor = 'text-rose-400 border-rose-500/30 bg-rose-500/10';
            aiIcon = ShieldAlert;
          } else if (det.classification === 'Natural') {
            aiBadgeColor = 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
            aiIcon = CheckCircle;
          }

          const AiIconComp = aiIcon;

          return (
            <div
              key={det.object_id}
              onClick={() => onSelectObject(isSelected ? null : det.object_id)}
              className={`p-4 rounded-xl border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-slate-900 border-cyan-500 ring-1 ring-cyan-500/50 shadow-lg shadow-cyan-950/40'
                  : 'bg-slate-900/60 hover:bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                      #{det.object_id}
                    </span>
                    <h4 className="text-sm font-bold text-slate-100 leading-snug">
                      {det.object_category}
                    </h4>
                  </div>

                  <div className={`flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${aiBadgeColor}`}>
                    <AiIconComp className="w-3 h-3" />
                    <span>{det.classification}</span>
                  </div>
                </div>

                {/* Score bar */}
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-400">Man-Made Confidence:</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {det.man_made_confidence}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        det.man_made_confidence >= 80
                          ? 'bg-rose-500'
                          : det.man_made_confidence >= 60
                          ? 'bg-amber-500'
                          : det.man_made_confidence >= 40
                          ? 'bg-yellow-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${det.man_made_confidence}%` }}
                    />
                  </div>
                </div>

                {/* Description and Acoustic Reasoning */}
                <div className="space-y-1.5 text-xs text-slate-300 mb-3">
                  <p className="leading-relaxed">
                    <span className="text-slate-400 font-medium">Signature: </span>
                    {det.description}
                  </p>
                  <p className="leading-relaxed text-slate-400">
                    <span className="text-slate-400 font-medium">Acoustic Reasoning: </span>
                    {det.reasoning}
                  </p>
                </div>
              </div>

              {/* Human Review Section */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="pt-3 border-t border-slate-800/80 mt-2"
              >
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="font-medium">Human Verification:</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      det.human_review === 'Confirmed Man-Made'
                        ? 'text-rose-400'
                        : det.human_review === 'Confirmed Natural'
                        ? 'text-emerald-400'
                        : det.human_review === 'Uncertain'
                        ? 'text-yellow-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {det.human_review || 'Pending Review'}
                  </span>
                </div>

                {/* Review Action Buttons */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Confirmed Man-Made')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Confirmed Man-Made'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/60 font-semibold'
                        : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    Man-Made
                  </button>
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Confirmed Natural')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Confirmed Natural'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 font-semibold'
                        : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    Natural
                  </button>
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Uncertain')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Uncertain'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-semibold'
                        : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    Uncertain
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
