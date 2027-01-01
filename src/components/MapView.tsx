import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  Map as MapIcon,
  Filter,
  Globe,
  ExternalLink,
  Compass,
  Info,
  RotateCcw,
} from 'lucide-react';
import { CoordinateFormat, SonarAnalysisResult } from '../types/sonar';
import {
  APPROXIMATE_GEO_LIMITATION,
  exportAnalysesToGeoJSON,
  exportAnalysesToKML,
  formatGeoSource,
  formatLatLon,
  interpolateDetectionCoordinate,
  isValidGeo,
  isValidGeoExtent,
} from '../utils/geo';

interface MapViewProps {
  history: SonarAnalysisResult[];
  coordinateFormat: CoordinateFormat;
  onOpenAnalysis: (id: string) => void;
  onGoToAnalysis: () => void;
  onGoToBulk: () => void;
}

type ClassificationFilter = 'all' | 'man-made' | 'natural' | 'unknown';

function colorForClassification(classification: string): {
  stroke: string;
  fill: string;
  labelClass: string;
} {
  const lower = classification.toLowerCase();
  if (lower.includes('man-made')) {
    return { stroke: '#f87171', fill: '#ef4444', labelClass: 'text-red-400' };
  }
  if (lower.includes('natural')) {
    return { stroke: '#4ade80', fill: '#22c55e', labelClass: 'text-emerald-400' };
  }
  return { stroke: '#fbbf24', fill: '#f59e0b', labelClass: 'text-amber-400' };
}

const FitBoundsHelper: React.FC<{ points: Array<[number, number]> }> = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 13, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: false });
  }, [map, points.length, points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|')]);

  return null;
};

export const MapView: React.FC<MapViewProps> = ({
  history,
  coordinateFormat,
  onOpenAnalysis,
  onGoToAnalysis,
  onGoToBulk,
}) => {
  const [classFilter, setClassFilter] = useState<ClassificationFilter>('all');
  const [minConfidence, setMinConfidence] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [showApproxDetections, setShowApproxDetections] = useState<boolean>(false);

  const geoTaggedAnalyses = useMemo(
    () => history.filter((item) => isValidGeo(item.geo) || isValidGeoExtent(item.geoExtent)),
    [history]
  );

  const filteredAnalyses = useMemo(() => {
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return geoTaggedAnalyses.filter((item) => {
      const lower = item.overall_classification.toLowerCase();
      if (classFilter === 'man-made' && !lower.includes('man-made')) return false;
      if (classFilter === 'natural' && !lower.includes('natural')) return false;
      if (classFilter === 'unknown' && (lower.includes('man-made') || lower.includes('natural'))) {
        return false;
      }

      if (item.overall_man_made_confidence < minConfidence) return false;

      const recorded = item.geo?.recordedAt || item.timestamp;
      const itemTime = new Date(recorded).getTime();
      if (!Number.isNaN(itemTime)) {
        if (fromTime !== null && itemTime < fromTime) return false;
        if (toTime !== null && itemTime > toTime) return false;
      }

      return true;
    });
  }, [geoTaggedAnalyses, classFilter, minConfidence, dateFrom, dateTo]);

  const approxDetectionMarkers = useMemo(() => {
    if (!showApproxDetections) return [];
    const items: Array<{
      key: string;
      analysis: SonarAnalysisResult;
      objectId: number;
      category: string;
      classification: string;
      confidence: number;
      lat: number;
      lon: number;
    }> = [];

    for (const a of filteredAnalyses) {
      if (!isValidGeoExtent(a.geoExtent)) continue;
      for (const det of a.detections) {
        if (!det.bounding_box) continue;
        const pos = interpolateDetectionCoordinate(det.bounding_box, a.geoExtent);
        items.push({
          key: `${a.id}-${det.object_id}`,
          analysis: a,
          objectId: det.object_id,
          category: det.object_category,
          classification: det.classification,
          confidence: det.man_made_confidence,
          lat: pos.latitude,
          lon: pos.longitude,
        });
      }
    }
    return items;
  }, [filteredAnalyses, showApproxDetections]);

  const allPoints = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (const a of filteredAnalyses) {
      if (isValidGeo(a.geo)) pts.push([a.geo.latitude, a.geo.longitude]);
    }
    for (const d of approxDetectionMarkers) {
      pts.push([d.lat, d.lon]);
    }
    return pts;
  }, [filteredAnalyses, approxDetectionMarkers]);

  const hasAnyExtent = useMemo(
    () => geoTaggedAnalyses.some((a) => isValidGeoExtent(a.geoExtent)),
    [geoTaggedAnalyses]
  );

  const handleResetFilters = () => {
    setClassFilter('all');
    setMinConfidence(0);
    setDateFrom('');
    setDateTo('');
  };

  if (geoTaggedAnalyses.length === 0) {
    return (
      <div className="space-y-6">
        <div className="tactical-card relative rounded-2xl p-6 overflow-hidden">
          <div className="tactical-rule absolute inset-x-0 top-0" />
          <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
            <MapIcon className="w-5 h-5 text-emerald-400" />
            <span>Survey Location Map</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Visualize geo-referenced Side-Scan Sonar scans and export coordinates for GIS tools or Google Earth.
          </p>
        </div>

        <div className="tactical-card rounded-2xl p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-950/50 border border-emerald-800/60 flex items-center justify-center text-emerald-400">
            <Globe className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h3 className="text-base font-bold text-white">No Geo-Tagged Analyses Yet</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Add coordinates to any scan using the <strong className="text-neutral-200">Location</strong> panel in Single Image Analysis (manual entry, EXIF GPS if present, or browser location), or set a default location / import a filename-to-lat/lon CSV in Bulk Folder Analysis.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              onClick={onGoToAnalysis}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors"
            >
              Open Single Scan
            </button>
            <button
              onClick={onGoToBulk}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs transition-all"
            >
              Open Bulk Folder
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Exports */}
      <div className="tactical-card relative rounded-2xl p-6 overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="tactical-rule absolute inset-x-0 top-0" />
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2 tracking-tight">
            <MapIcon className="w-5 h-5 text-emerald-400" />
            <span>Geo-Referenced Sonar Map</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1 font-mono tabular-nums">
            Showing {filteredAnalyses.length} of {geoTaggedAnalyses.length} geo-tagged scans
            {showApproxDetections && approxDetectionMarkers.length > 0
              ? ` · ${approxDetectionMarkers.length} approximate target markers`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportAnalysesToGeoJSON(filteredAnalyses, 'SONAR_AI_Map_Export', {
                includeApproximateDetections: showApproxDetections,
              })
            }
            disabled={filteredAnalyses.length === 0}
            className="px-3.5 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 border border-emerald-900/70 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export GeoJSON</span>
          </button>

          <button
            onClick={() =>
              exportAnalysesToKML(filteredAnalyses, 'SONAR_AI_Map_Export', {
                includeApproximateDetections: showApproxDetections,
              })
            }
            disabled={filteredAnalyses.length === 0}
            className="px-3.5 py-2 rounded-lg bg-[#040605] hover:bg-neutral-900 text-emerald-300 border border-emerald-900/70 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>Export KML</span>
          </button>
        </div>
      </div>

      {/* Filters & Approximate Toggle */}
      <div className="tactical-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-neutral-200">
            <Filter className="w-3.5 h-3.5 text-emerald-400" />
            <span>Map Filters</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label
              className={`flex items-center gap-2 text-xs font-medium select-none ${
                hasAnyExtent ? 'text-amber-300 cursor-pointer' : 'text-neutral-500 cursor-not-allowed'
              }`}
              title={
                hasAnyExtent
                  ? 'Show approximate detection points computed from image bounds'
                  : 'Add image coverage bounds (geoExtent) to an analysis to enable approximate detection pins'
              }
            >
              <input
                type="checkbox"
                checked={showApproxDetections}
                disabled={!hasAnyExtent}
                onChange={(e) => setShowApproxDetections(e.target.checked)}
                className="accent-amber-500"
              />
              <Compass className="w-3.5 h-3.5" />
              <span>Approximate detections</span>
            </label>

            <button
              onClick={handleResetFilters}
              className="px-2.5 py-1 rounded-lg bg-[#040605] hover:bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Classification */}
          <div>
            <label className="block text-[11px] text-neutral-400 mb-1">Classification</label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as ClassificationFilter)}
              className="w-full bg-[#040605] border border-neutral-800 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="all" className="bg-[#090d0b]">All Classifications</option>
              <option value="man-made" className="bg-[#090d0b]">Man-Made Debris</option>
              <option value="natural" className="bg-[#090d0b]">Natural Features</option>
              <option value="unknown" className="bg-[#090d0b]">Unknown / Uncertain</option>
            </select>
          </div>

          {/* Minimum Confidence */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
              <span>Min Confidence</span>
              <span className="font-mono text-white font-bold tabular-nums">{minConfidence}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
              className="w-full accent-red-500 mt-1.5"
            />
          </div>

          {/* Date From */}
          <div>
            <label className="block text-[11px] text-neutral-400 mb-1">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full bg-[#040605] border border-neutral-800 rounded-lg px-2.5 py-1.5 text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Date To */}
          <div>
            <label className="block text-[11px] text-neutral-400 mb-1">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full bg-[#040605] border border-neutral-800 rounded-lg px-2.5 py-1.5 text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {showApproxDetections && (
          <div className="p-2.5 rounded-lg bg-amber-950/25 border border-amber-900/45 text-[11px] text-amber-200 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Approximate pins enabled (dashed circles):</strong> {APPROXIMATE_GEO_LIMITATION}
            </span>
          </div>
        )}
      </div>

      {/* Map Canvas */}
      <div className="tactical-card rounded-2xl overflow-hidden">
        <div className="h-[520px] w-full relative">
          <MapContainer
            center={allPoints[0] || [20, 0]}
            zoom={allPoints.length > 0 ? 11 : 2}
            scrollWheelZoom
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <FitBoundsHelper points={allPoints} />

            {/* One marker per geo-tagged analysis */}
            {filteredAnalyses.map((item) => {
              if (!isValidGeo(item.geo)) return null;
              const colors = colorForClassification(item.overall_classification);

              return (
                <CircleMarker
                  key={item.id}
                  center={[item.geo.latitude, item.geo.longitude]}
                  radius={10}
                  pathOptions={{
                    color: colors.stroke,
                    fillColor: colors.fill,
                    fillOpacity: 0.78,
                    weight: 2.5,
                  }}
                >
                  <Popup>
                    <div className="space-y-2 min-w-[210px] text-xs">
                      <div className="font-bold text-sm leading-tight">{item.image_name}</div>
                      <div className={`font-semibold ${colors.labelClass}`}>
                        {item.overall_classification} · {item.overall_man_made_confidence}%
                      </div>
                      <div className="font-mono text-[11px] opacity-85 tabular-nums">
                        {formatLatLon(item.geo, coordinateFormat)}
                      </div>
                      <div className="text-[11px] opacity-75">
                        Source: {formatGeoSource(item.geo.source)}
                        {item.geo.depthM !== undefined ? ` · ${item.geo.depthM} m depth` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(item.id)}
                        className="w-full mt-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Analysis</span>
                      </button>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}

            {/* Optional approximate detection markers */}
            {approxDetectionMarkers.map((dm) => {
              const colors = colorForClassification(dm.classification);
              return (
                <CircleMarker
                  key={dm.key}
                  center={[dm.lat, dm.lon]}
                  radius={6}
                  pathOptions={{
                    color: colors.stroke,
                    fillColor: colors.fill,
                    fillOpacity: 0.55,
                    weight: 2,
                    dashArray: '4 3',
                  }}
                >
                  <Popup>
                    <div className="space-y-1.5 min-w-[210px] text-xs">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                        Approximate Detection
                      </div>
                      <div className="font-bold">
                        #{dm.objectId} {dm.category}
                      </div>
                      <div className="opacity-80">{dm.analysis.image_name}</div>
                      <div className={`font-semibold ${colors.labelClass}`}>
                        {dm.classification} · {dm.confidence}%
                      </div>
                      <div className="font-mono text-[11px] opacity-85 tabular-nums">
                        ~ {formatLatLon({ latitude: dm.lat, longitude: dm.lon }, coordinateFormat)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(dm.analysis.id)}
                        className="w-full mt-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Analysis</span>
                      </button>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>

        {/* Legend Footer */}
        <div className="px-5 py-3 bg-[#040605] border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-4 text-neutral-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-red-300 inline-block" />
              <span>Man-Made</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-300 inline-block" />
              <span>Natural</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-amber-300 inline-block" />
              <span>Unknown / Artifact</span>
            </span>
            {showApproxDetections && (
              <span className="text-amber-400 font-mono">
                Dashed ring = Approximate detection
              </span>
            )}
          </div>
          <span className="text-neutral-500">
            Tiles &copy; OpenStreetMap contributors
          </span>
        </div>
      </div>
    </div>
  );
};
