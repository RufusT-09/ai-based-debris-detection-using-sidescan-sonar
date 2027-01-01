import React, { useState, useRef, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  EyeOff,
  Crosshair,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { SonarDetection } from '../types/sonar';

interface DetectionVisualizationProps {
  imageUrl: string;
  detections: SonarDetection[];
  selectedObjectId: number | null;
  onSelectObject: (id: number | null) => void;
  showOverlay: boolean;
  onToggleOverlay: () => void;
  palette?: 'default' | 'grayscale' | 'cyan' | 'inverted';
}

export const DetectionVisualization: React.FC<DetectionVisualizationProps> = ({
  imageUrl,
  detections,
  selectedObjectId,
  onSelectObject,
  showOverlay,
  onToggleOverlay,
  palette = 'default',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cursorCoords, setCursorCoords] = useState<{ xNorm: number; yNorm: number } | null>(null);
  const [activePalette, setActivePalette] = useState<'default' | 'grayscale' | 'cyan' | 'inverted'>(palette);

  // Reset zoom & pan when image changes
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [imageUrl]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.3, 4));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.3, 0.7));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // only left click
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }

    if (imageRef.current) {
      const rect = imageRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      setCursorCoords({ xNorm: x, yNorm: y });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setCursorCoords(null);
  };

  // Color mappings per classification
  const getClassificationColor = (classification: string, isSelected: boolean) => {
    switch (classification) {
      case 'Man-Made':
        return {
          border: isSelected ? 'border-red-400 border-[3px]' : 'border-red-500 border-2',
          bg: isSelected ? 'bg-red-500/25' : 'bg-red-500/10',
          badge: 'bg-red-600 text-white',
          text: 'text-red-400',
        };
      case 'Natural':
        return {
          border: isSelected ? 'border-emerald-400 border-[3px]' : 'border-emerald-500 border-2',
          bg: isSelected ? 'bg-emerald-500/25' : 'bg-emerald-500/10',
          badge: 'bg-emerald-600 text-white',
          text: 'text-emerald-400',
        };
      case 'Acoustic Artifact':
        return {
          border: isSelected ? 'border-neutral-300 border-[3px]' : 'border-neutral-400 border-2',
          bg: isSelected ? 'bg-neutral-500/25' : 'bg-neutral-500/10',
          badge: 'bg-neutral-700 text-white',
          text: 'text-neutral-300',
        };
      case 'Unknown':
      default:
        return {
          border: isSelected ? 'border-amber-300 border-[3px]' : 'border-amber-400 border-2',
          bg: isSelected ? 'bg-amber-400/25' : 'bg-amber-400/10',
          badge: 'bg-amber-500 text-black font-semibold',
          text: 'text-amber-400',
        };
    }
  };

  // Filter styles for palette
  const getPaletteFilterClass = () => {
    switch (activePalette) {
      case 'grayscale':
        return 'grayscale contrast-125';
      case 'cyan':
        return 'sonar-phosphor-green';
      case 'inverted':
        return 'invert contrast-125';
      case 'default':
      default:
        return 'contrast-110';
    }
  };

  const localizedDetections = detections.filter(
    (d) => d.bounding_box && typeof d.bounding_box.x_min === 'number'
  );

  const selectedDet = detections.find((d) => d.object_id === selectedObjectId);

  const navigateSelected = (direction: 'next' | 'prev') => {
    if (detections.length === 0) return;
    const currentIdx = detections.findIndex((d) => d.object_id === selectedObjectId);
    if (currentIdx === -1) {
      onSelectObject(detections[0].object_id);
      return;
    }
    const nextIdx =
      direction === 'next'
        ? (currentIdx + 1) % detections.length
        : (currentIdx - 1 + detections.length) % detections.length;
    onSelectObject(detections[nextIdx].object_id);
  };

  return (
    <div className="flex flex-col bg-[#040605] rounded-xl border border-neutral-800/90 overflow-hidden shadow-2xl shadow-black/80">
      {/* Viewport Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#0a0e0c] border-b border-neutral-800 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
            <Crosshair className="w-3.5 h-3.5" />
            <span>Side-Scan Sonar Echogram</span>
          </div>

          <div className="h-4 w-px bg-neutral-800 hidden sm:block" />

          {/* Coordinate Readout */}
          <div className="font-mono text-neutral-400 hidden sm:flex items-center gap-2.5 tabular-nums">
            <span>
              X: {cursorCoords ? cursorCoords.xNorm.toFixed(3) : '---'}
            </span>
            <span>
              Y: {cursorCoords ? cursorCoords.yNorm.toFixed(3) : '---'}
            </span>
            <span className="text-emerald-400">
              {Math.round(zoom * 100)}%
            </span>
          </div>
        </div>

        {/* Viewport Controls */}
        <div className="flex items-center gap-2">
          {/* Palette selector */}
          <div className="flex items-center gap-0.5 bg-black p-0.5 rounded-lg border border-neutral-800">
            <button
              onClick={() => setActivePalette('default')}
              title="Default Acoustic Sepia"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                activePalette === 'default'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Sonar
            </button>
            <button
              onClick={() => setActivePalette('grayscale')}
              title="Acoustic Grayscale"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                activePalette === 'grayscale'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Mono
            </button>
            <button
              onClick={() => setActivePalette('cyan')}
              title="Emerald Phosphor Radar"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                activePalette === 'cyan'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Phosphor
            </button>
            <button
              onClick={() => setActivePalette('inverted')}
              title="Inverted Shadows"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                activePalette === 'inverted'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Invert
            </button>
          </div>

          <div className="h-4 w-px bg-neutral-800" />

          {/* Overlay Toggle */}
          <button
            onClick={onToggleOverlay}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
              showOverlay
                ? 'bg-red-950/60 text-red-300 border-red-700/70 hover:bg-red-900/60'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
            title="Toggle Bounding Box Overlays"
          >
            {showOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{showOverlay ? 'Overlay On' : 'Overlay Off'}</span>
          </button>

          {/* Zoom buttons */}
          <div className="flex items-center gap-0.5 bg-black p-0.5 rounded-lg border border-neutral-800">
            <button
              onClick={handleZoomIn}
              className="p-1 hover:bg-neutral-800 text-neutral-300 hover:text-emerald-400 rounded transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1 hover:bg-neutral-800 text-neutral-300 hover:text-emerald-400 rounded transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleResetZoom}
              className="p-1 hover:bg-neutral-800 text-neutral-300 hover:text-emerald-400 rounded transition-colors"
              title="Reset Zoom & Pan"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Canvas Stage */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        className={`relative w-full h-[460px] md:h-[540px] bg-[#040605] overflow-hidden cursor-crosshair select-none flex items-center justify-center sonar-grid-pattern ${
          isDragging ? 'cursor-grabbing' : ''
        }`}
      >
        {/* Acoustic scale grid and range marks */}
        <div className="absolute left-2.5 top-2.5 z-20 pointer-events-none flex flex-col gap-0.5 text-[10px] font-mono text-emerald-400/80 bg-black/75 px-2.5 py-1.5 rounded border border-emerald-900/50 backdrop-blur-sm">
          <span>Swath Range: 100 m</span>
          <span>Acoustic Freq: 400 kHz</span>
        </div>

        {/* Legend Overlay at bottom-left */}
        <div className="absolute left-2.5 bottom-2.5 z-20 pointer-events-none hidden sm:flex items-center gap-3 text-[10px] font-medium bg-black/85 px-2.5 py-1.5 rounded-md border border-neutral-800 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />
            <span className="text-neutral-200">Man-Made</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            <span className="text-neutral-200">Natural</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
            <span className="text-neutral-200">Unknown</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-neutral-400 inline-block" />
            <span className="text-neutral-200">Artifact</span>
          </div>
        </div>

        {/* Sonar Scanline visual texture */}
        <div className="absolute inset-0 pointer-events-none sonar-scanline z-10" />

        {/* Scalable Container holding Image and Bounding Boxes */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
          }}
          className="relative max-w-full max-h-full flex items-center justify-center"
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt="Side-Scan Sonar Echogram"
            className={`max-h-[440px] md:max-h-[500px] w-auto object-contain rounded shadow-2xl ${getPaletteFilterClass()}`}
            draggable={false}
          />

          {/* Detection Bounding Boxes Overlay */}
          {showOverlay &&
            localizedDetections.map((det) => {
              const bbox = det.bounding_box!;
              const isSelected = det.object_id === selectedObjectId;
              const style = getClassificationColor(det.classification, isSelected);

              const left = `${bbox.x_min * 100}%`;
              const top = `${bbox.y_min * 100}%`;
              const width = `${Math.max(2, (bbox.x_max - bbox.x_min) * 100)}%`;
              const height = `${Math.max(2, (bbox.y_max - bbox.y_min) * 100)}%`;

              return (
                <div
                  key={det.object_id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectObject(isSelected ? null : det.object_id);
                  }}
                  style={{ left, top, width, height }}
                  className={`absolute transition-all duration-150 cursor-pointer group ${style.border} ${style.bg} ${
                    isSelected ? 'ring-2 ring-white/80 ring-offset-1 ring-offset-black z-30' : 'z-20 hover:border-white'
                  }`}
                >
                  {/* Target Label Badge */}
                  <div
                    className={`absolute -top-6 left-0 flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] tracking-tight whitespace-nowrap shadow-md transition-transform group-hover:scale-105 ${style.badge}`}
                  >
                    <span>#{det.object_id}</span>
                    <span className="max-w-[120px] truncate">{det.object_category}</span>
                    <span>{det.man_made_confidence}%</span>
                  </div>

                  {/* Corner brackets */}
                  <div className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-white" />
                  <div className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-white" />
                  <div className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-white" />
                  <div className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-white" />
                </div>
              );
            })}
        </div>
      </div>

      {/* Selected Target Micro-Inspector Ribbon */}
      {selectedDet && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#0a0e0c] border-t border-neutral-800 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold text-emerald-400">
              Target #{selectedDet.object_id}
            </span>
            <span className="text-neutral-200 font-medium">
              {selectedDet.object_category}
            </span>
            <span
              className={`font-semibold ${
                selectedDet.classification === 'Man-Made'
                  ? 'text-red-400'
                  : selectedDet.classification === 'Natural'
                  ? 'text-emerald-400'
                  : 'text-amber-400'
              }`}
            >
              {selectedDet.classification} ({selectedDet.man_made_confidence}% confidence)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateSelected('prev')}
              className="p-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 rounded transition-colors"
              title="Previous Target"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] text-neutral-400 font-mono tabular-nums">
              {detections.findIndex((d) => d.object_id === selectedObjectId) + 1} / {detections.length}
            </span>
            <button
              onClick={() => navigateSelected('next')}
              className="p-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 rounded transition-colors"
              title="Next Target"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onSelectObject(null)}
              className="ml-2 text-[11px] text-neutral-400 hover:text-white underline underline-offset-2"
            >
              Clear Focus
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
