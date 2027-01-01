import React from 'react';
import {
  ShieldAlert,
  CheckCircle,
  HelpCircle,
  Info,
  UserCheck,
  AlertCircle,
  MapPin,
} from 'lucide-react';
import {
  SonarDetection,
  HumanReviewStatus,
  GeoExtent,
  CoordinateFormat,
} from '../types/sonar';
import { formatLatLon, interpolateDetectionCoordinate } from '../utils/geo';

interface DetectionCardsProps {
  detections: SonarDetection[];
  selectedObjectId: number | null;
  onSelectObject: (id: number | null) => void;
  onUpdateHumanReview: (objectId: number, reviewStatus: HumanReviewStatus) => void;
  geoExtent?: GeoExtent;
  showApproximateCoords?: boolean;
  coordinateFormat?: CoordinateFormat;
}

export const DetectionCards: React.FC<DetectionCardsProps> = ({
  detections,
  selectedObjectId,
  onSelectObject,
  onUpdateHumanReview,
  geoExtent,
  showApproximateCoords = false,
  coordinateFormat = 'dd',
}) => {
  if (detections.length === 0) {
    return (
      <div className="tactical-card p-8 text-center rounded-xl text-neutral-400">
        <Info className="w-8 h-8 text-emerald-500/60 mx-auto mb-2" />
        <h4 className="text-sm font-semibold text-neutral-200">No Target Objects Detected</h4>
        <p className="text-xs text-neutral-400 mt-1 max-w-sm mx-auto">
          The AI did not identify localized high-contrast anomalies in this sonar scan. The seafloor appears uniform.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Human in the loop advisory note */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-100 text-xs leading-relaxed">
        <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-emerald-300">Human-in-the-Loop Protocol: </span>
          AI detections are preliminary findings. Hydrographers and researchers should inspect acoustic shadows and specular returns to confirm classifications.
        </div>
      </div>

      {/* Grid of detected feature cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {detections.map((det) => {
          const isSelected = det.object_id === selectedObjectId;

          let aiColor = 'text-amber-400';
          let aiIcon = HelpCircle;
          if (det.classification === 'Man-Made') {
            aiColor = 'text-red-400';
            aiIcon = ShieldAlert;
          } else if (det.classification === 'Natural') {
            aiColor = 'text-emerald-400';
            aiIcon = CheckCircle;
          }
          const AiIconComp = aiIcon;

          return (
            <div
              key={det.object_id}
              onClick={() => onSelectObject(isSelected ? null : det.object_id)}
              className={`p-4 rounded-xl border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#101713] border-emerald-500 ring-1 ring-emerald-500/40 shadow-lg shadow-emerald-950/50'
                  : 'tactical-card hover:border-emerald-500/35'
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                      #{det.object_id}
                    </span>
                    <h4 className="text-sm font-bold text-white leading-snug truncate">
                      {det.object_category}
                    </h4>
                  </div>

                  <div className={`flex items-center gap-1 text-xs font-semibold shrink-0 ${aiColor}`}>
                    <AiIconComp className="w-3.5 h-3.5" />
                    <span>{det.classification}</span>
                  </div>
                </div>

                {/* Score bar */}
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-neutral-400">Man-Made Confidence</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {det.man_made_confidence}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        det.man_made_confidence >= 80
                          ? 'bg-red-500'
                          : det.man_made_confidence >= 60
                          ? 'bg-orange-500'
                          : det.man_made_confidence >= 40
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${det.man_made_confidence}%` }}
                    />
                  </div>
                </div>

                {/* Description and Acoustic Reasoning */}
                <div className="space-y-1.5 text-xs text-neutral-300 mb-3">
                  <p className="leading-relaxed">
                    <span className="text-neutral-400 font-medium">Signature: </span>
                    {det.description}
                  </p>
                  <p className="leading-relaxed text-neutral-400">
                    <span className="text-neutral-400 font-medium">Acoustic Reasoning: </span>
                    {det.reasoning}
                  </p>
                  {showApproximateCoords && geoExtent && det.bounding_box && (
                    <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono text-amber-300 tabular-nums">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>
                        Approx: {formatLatLon(interpolateDetectionCoordinate(det.bounding_box, geoExtent), coordinateFormat)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Human Review Section */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="pt-3 border-t border-neutral-800/90 mt-2"
              >
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center gap-1.5 text-neutral-400">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="font-medium">Human Verification</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      det.human_review === 'Confirmed Man-Made'
                        ? 'text-red-400'
                        : det.human_review === 'Confirmed Natural'
                        ? 'text-emerald-400'
                        : det.human_review === 'Uncertain'
                        ? 'text-amber-400'
                        : 'text-neutral-500'
                    }`}
                  >
                    {det.human_review || 'Pending Review'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Confirmed Man-Made')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Confirmed Man-Made'
                        ? 'bg-red-600/25 text-red-300 border-red-500/70 font-semibold'
                        : 'bg-black/60 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-700'
                    }`}
                  >
                    Man-Made
                  </button>
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Confirmed Natural')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Confirmed Natural'
                        ? 'bg-emerald-600/25 text-emerald-300 border-emerald-500/70 font-semibold'
                        : 'bg-black/60 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-700'
                    }`}
                  >
                    Natural
                  </button>
                  <button
                    onClick={() => onUpdateHumanReview(det.object_id, 'Uncertain')}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                      det.human_review === 'Uncertain'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-semibold'
                        : 'bg-black/60 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-700'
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
