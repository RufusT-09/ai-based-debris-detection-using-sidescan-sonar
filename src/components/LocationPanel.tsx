import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Crosshair,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronUp,
  Compass,
} from 'lucide-react';
import { CoordinateFormat, GeoExtent, GeoLocation } from '../types/sonar';
import {
  APPROXIMATE_GEO_LIMITATION,
  formatGeoSource,
  formatLatLon,
  isoToDateTimeLocal,
  validateGeoExtentInput,
  validateGeoInput,
} from '../utils/geo';

interface LocationPanelProps {
  geo?: GeoLocation;
  geoExtent?: GeoExtent;
  coordinateFormat: CoordinateFormat;
  exifStatus?: 'idle' | 'found' | 'missing' | 'unsupported';
  showExtentEditor?: boolean;
  onChangeGeo: (geo: GeoLocation | undefined) => void;
  onChangeGeoExtent?: (extent: GeoExtent | undefined) => void;
  onApproximateToggle?: (enabled: boolean) => void;
  approximateEnabled?: boolean;
}

export const LocationPanel: React.FC<LocationPanelProps> = ({
  geo,
  geoExtent,
  coordinateFormat,
  exifStatus = 'idle',
  showExtentEditor = false,
  onChangeGeo,
  onChangeGeoExtent,
  onApproximateToggle,
  approximateEnabled = false,
}) => {
  const [latInput, setLatInput] = useState(geo ? String(geo.latitude) : '');
  const [lonInput, setLonInput] = useState(geo ? String(geo.longitude) : '');
  const [depthInput, setDepthInput] = useState(geo?.depthM !== undefined ? String(geo.depthM) : '');
  const [timeInput, setTimeInput] = useState(isoToDateTimeLocal(geo?.recordedAt));
  const [errors, setErrors] = useState<{
    latitude?: string;
    longitude?: string;
    depthM?: string;
    recordedAt?: string;
  }>({});
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [geoLocateLoading, setGeoLocateLoading] = useState(false);
  const [geoLocateError, setGeoLocateError] = useState<string | null>(null);

  // Approximate extent editor state
  const [extentOpen, setExtentOpen] = useState(Boolean(geoExtent) || approximateEnabled);
  const [northInput, setNorthInput] = useState(geoExtent ? String(geoExtent.north) : '');
  const [southInput, setSouthInput] = useState(geoExtent ? String(geoExtent.south) : '');
  const [eastInput, setEastInput] = useState(geoExtent ? String(geoExtent.east) : '');
  const [westInput, setWestInput] = useState(geoExtent ? String(geoExtent.west) : '');
  const [extentError, setExtentError] = useState<string | null>(null);
  const [extentSaved, setExtentSaved] = useState<string | null>(null);

  // Sync external geo updates (e.g., EXIF extracted or switching active analysis)
  useEffect(() => {
    setLatInput(geo ? String(geo.latitude) : '');
    setLonInput(geo ? String(geo.longitude) : '');
    setDepthInput(geo?.depthM !== undefined ? String(geo.depthM) : '');
    setTimeInput(isoToDateTimeLocal(geo?.recordedAt));
    setErrors({});
    setSavedFeedback(null);
  }, [geo?.latitude, geo?.longitude, geo?.depthM, geo?.recordedAt, geo?.source]);

  useEffect(() => {
    setNorthInput(geoExtent ? String(geoExtent.north) : '');
    setSouthInput(geoExtent ? String(geoExtent.south) : '');
    setEastInput(geoExtent ? String(geoExtent.east) : '');
    setWestInput(geoExtent ? String(geoExtent.west) : '');
    setExtentError(null);
    setExtentSaved(null);
  }, [geoExtent?.north, geoExtent?.south, geoExtent?.east, geoExtent?.west]);

  const handleApplyLocation = () => {
    setSavedFeedback(null);
    setGeoLocateError(null);

    const validation = validateGeoInput(latInput, lonInput, {
      depthRaw: depthInput,
      recordedAtRaw: timeInput,
      source: 'manual',
    });

    if (!validation.valid || !validation.geo) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onChangeGeo(validation.geo);
    setSavedFeedback('Location saved locally (not sent to Gemini API).');
  };

  const handleClearLocation = () => {
    setLatInput('');
    setLonInput('');
    setDepthInput('');
    setTimeInput('');
    setErrors({});
    setSavedFeedback(null);
    setGeoLocateError(null);
    onChangeGeo(undefined);
  };

  const handleUseMyLocation = () => {
    setGeoLocateError(null);
    setSavedFeedback(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoLocateError('Geolocation is not supported in this browser.');
      return;
    }

    setGeoLocateLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLocateLoading(false);
        const lat = Number(position.coords.latitude.toFixed(6));
        const lon = Number(position.coords.longitude.toFixed(6));
        const nowIso = new Date().toISOString();

        setLatInput(String(lat));
        setLonInput(String(lon));
        setTimeInput(isoToDateTimeLocal(nowIso));
        setErrors({});

        const nextGeo: GeoLocation = {
          latitude: lat,
          longitude: lon,
          ...(geo?.depthM !== undefined ? { depthM: geo.depthM } : {}),
          ...(position.coords.altitude !== null ? { altitudeM: Number(position.coords.altitude.toFixed(1)) } : {}),
          recordedAt: nowIso,
          source: 'manual',
        };
        onChangeGeo(nextGeo);
        setSavedFeedback('Filled with this computer’s current location.');
      },
      (err) => {
        setGeoLocateLoading(false);
        setGeoLocateError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Enter coordinates manually instead.'
            : 'Unable to determine device location. Enter coordinates manually instead.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleApplyExtent = () => {
    if (!onChangeGeoExtent) return;
    setExtentError(null);
    setExtentSaved(null);

    const res = validateGeoExtentInput(northInput, southInput, eastInput, westInput);
    if (!res.valid || !res.value) {
      setExtentError(res.error || 'Invalid bounding extent.');
      return;
    }

    onChangeGeoExtent(res.value);
    onApproximateToggle?.(true);
    setExtentSaved('Approximate image extent saved.');
  };

  const handleClearExtent = () => {
    setNorthInput('');
    setSouthInput('');
    setEastInput('');
    setWestInput('');
    setExtentError(null);
    setExtentSaved(null);
    onChangeGeoExtent?.(undefined);
    onApproximateToggle?.(false);
  };

  return (
    <div className="tactical-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Location (Optional · Client-Side Only)</h3>
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={geoLocateLoading}
          className="px-2.5 py-1.5 rounded-lg bg-[#040605] hover:bg-emerald-950/50 text-emerald-300 border border-neutral-800 hover:border-emerald-800/70 text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{geoLocateLoading ? 'Locating...' : 'Use my location'}</span>
        </button>
      </div>

      {/* Note about browser location vs sonar survey location */}
      <div className="flex items-start gap-2 text-[11px] text-neutral-400 leading-relaxed">
        <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <span>
          “Use my location” reads <strong className="text-neutral-200">this computer’s position</strong>, not the sonar survey location. Coordinates stay in your browser and are <strong className="text-neutral-200">never sent to Gemini</strong>.
        </span>
      </div>

      {/* EXIF extraction feedback */}
      {exifStatus === 'found' && (
        <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-800/60 text-[11px] text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>EXIF GPS coordinates detected in this image and loaded below.</span>
        </div>
      )}
      {exifStatus === 'missing' && (
        <div className="p-2.5 rounded-lg bg-[#040605] border border-neutral-800 text-[11px] text-neutral-400 flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span>No EXIF GPS metadata found (common for sonar exports). Enter coordinates manually if known.</span>
        </div>
      )}

      {/* Current saved location summary */}
      {geo && (
        <div className="p-3 rounded-lg bg-[#040605] border border-emerald-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono text-emerald-300 tabular-nums">
            {formatLatLon(geo, coordinateFormat)}
            {geo.depthM !== undefined && (
              <span className="text-neutral-400 ml-2">· {geo.depthM} m depth</span>
            )}
            <span className="text-neutral-500 ml-2">· {formatGeoSource(geo.source)}</span>
          </div>
          <button
            type="button"
            onClick={handleClearLocation}
            className="text-neutral-400 hover:text-red-400 flex items-center gap-1 text-[11px] transition-colors"
            title="Clear location"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">
            Latitude (-90 to 90)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={latInput}
            onChange={(e) => {
              setLatInput(e.target.value);
              setSavedFeedback(null);
            }}
            placeholder="e.g. 36.8035"
            className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
              errors.latitude ? 'border-red-500 focus:border-red-400' : 'border-neutral-800 focus:border-emerald-500'
            }`}
          />
          {errors.latitude && (
            <p className="text-[11px] text-red-400 mt-1">{errors.latitude}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">
            Longitude (-180 to 180)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={lonInput}
            onChange={(e) => {
              setLonInput(e.target.value);
              setSavedFeedback(null);
            }}
            placeholder="e.g. -121.9012"
            className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
              errors.longitude ? 'border-red-500 focus:border-red-400' : 'border-neutral-800 focus:border-emerald-500'
            }`}
          />
          {errors.longitude && (
            <p className="text-[11px] text-red-400 mt-1">{errors.longitude}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">
            Depth (m, optional)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={depthInput}
            onChange={(e) => {
              setDepthInput(e.target.value);
              setSavedFeedback(null);
            }}
            placeholder="e.g. 42.5"
            className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none ${
              errors.depthM ? 'border-red-500 focus:border-red-400' : 'border-neutral-800 focus:border-emerald-500'
            }`}
          />
          {errors.depthM && (
            <p className="text-[11px] text-red-400 mt-1">{errors.depthM}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">
            Timestamp (optional)
          </label>
          <input
            type="datetime-local"
            value={timeInput}
            onChange={(e) => {
              setTimeInput(e.target.value);
              setSavedFeedback(null);
            }}
            className={`w-full bg-[#040605] border rounded-lg px-3 py-1.5 font-mono text-white focus:outline-none ${
              errors.recordedAt ? 'border-red-500 focus:border-red-400' : 'border-neutral-800 focus:border-emerald-500'
            }`}
          />
          {errors.recordedAt && (
            <p className="text-[11px] text-red-400 mt-1">{errors.recordedAt}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px]">
          {geoLocateError && (
            <span className="text-red-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {geoLocateError}
            </span>
          )}
          {savedFeedback && !geoLocateError && (
            <span className="text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {savedFeedback}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleApplyLocation}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors whitespace-nowrap shrink-0"
        >
          Save Location
        </button>
      </div>

      {/* Optional Approximate Detection Placement (geoExtent) */}
      {showExtentEditor && onChangeGeoExtent && (
        <div className="pt-3 border-t border-neutral-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setExtentOpen((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              <span>Image Coverage Bounds (Approximate Detection Placement)</span>
              {extentOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {onApproximateToggle && (
              <label className="flex items-center gap-2 text-[11px] font-medium text-amber-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={approximateEnabled}
                  disabled={!geoExtent}
                  onChange={(e) => onApproximateToggle(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Approximate placement</span>
              </label>
            )}
          </div>

          {extentOpen && (
            <div className="p-3.5 rounded-lg bg-[#040605] border border-amber-900/40 space-y-3">
              <p className="text-[11px] text-amber-200/90 leading-relaxed">
                <strong>Approximate only:</strong> {APPROXIMATE_GEO_LIMITATION}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] text-neutral-400 mb-1">North Lat</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={northInput}
                    onChange={(e) => setNorthInput(e.target.value)}
                    placeholder="36.8050"
                    className="w-full bg-[#090d0b] border border-neutral-800 rounded px-2.5 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-400 mb-1">South Lat</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={southInput}
                    onChange={(e) => setSouthInput(e.target.value)}
                    placeholder="36.8020"
                    className="w-full bg-[#090d0b] border border-neutral-800 rounded px-2.5 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-400 mb-1">East Lon</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={eastInput}
                    onChange={(e) => setEastInput(e.target.value)}
                    placeholder="-121.8990"
                    className="w-full bg-[#090d0b] border border-neutral-800 rounded px-2.5 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-400 mb-1">West Lon</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={westInput}
                    onChange={(e) => setWestInput(e.target.value)}
                    placeholder="-121.9030"
                    className="w-full bg-[#090d0b] border border-neutral-800 rounded px-2.5 py-1.5 font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div>
                  {extentError && <span className="text-red-400">{extentError}</span>}
                  {extentSaved && !extentError && <span className="text-emerald-400">{extentSaved}</span>}
                </div>
                <div className="flex items-center gap-2">
                  {geoExtent && (
                    <button
                      type="button"
                      onClick={handleClearExtent}
                      className="px-2.5 py-1 rounded bg-[#090d0b] border border-neutral-800 text-neutral-400 hover:text-red-400 transition-colors"
                    >
                      Clear Bounds
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleApplyExtent}
                    className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold transition-colors"
                  >
                    Save Approx Bounds
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
