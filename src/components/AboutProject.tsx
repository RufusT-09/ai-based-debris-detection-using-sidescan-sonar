import React from 'react';
import {
  Waves,
  ShieldAlert,
  Info,
  CheckCircle,
  Cpu,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import { SCIENTIFIC_DISCLAIMER } from '../utils/exportReport';

export const AboutProject: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title & Tagline Banner */}
      <div className="tactical-hero relative p-8 rounded-2xl overflow-hidden">
        <div className="tactical-rule absolute inset-x-0 top-0" />
        <div className="radar-rings pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono font-bold uppercase tracking-wider mb-2">
            <Waves className="w-4 h-4" />
            <span>Oceanographic Research & Technology</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            SONAR <span className="text-red-500">AI</span>
          </h1>
          <p className="text-emerald-300 font-medium text-base mt-1">
            Intelligent Underwater Marine Debris Detection and Classification System
          </p>
          <p className="text-neutral-300 text-sm mt-3 leading-relaxed">
            &ldquo;Turning Sonar Images into Intelligent Marine Insights&rdquo;
          </p>
        </div>
      </div>

      {/* Core Objective Card */}
      <div className="tactical-card p-6 rounded-2xl space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Info className="w-5 h-5 text-emerald-400" />
          <span>Project Objective</span>
        </h2>
        <p className="text-xs text-neutral-300 leading-relaxed">
          Marine researchers and underwater survey teams manually inspect thousands of gigabytes of acoustic sonar records to locate hazardous submerged debris—such as lost ghost fishing nets, abandoned industrial pipelines, toxic metal containers, and ship wreckage.
        </p>
        <p className="text-xs text-neutral-300 leading-relaxed">
          Manual acoustic inspection is labor-intensive, fatigue-prone, and slow. SONAR AI demonstrates a production-grade multimodal vision framework that analyzes acoustic reflectivity, texture, and shadow geometry to highlight candidates and accelerate expert triage.
        </p>
      </div>

      {/* Acoustic Principles: How Side-Scan Sonar Works */}
      <div className="tactical-card p-6 rounded-2xl space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Cpu className="w-5 h-5 text-emerald-400" />
          <span>Side-Scan Sonar (SSS) Acoustic Principles</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#040605] border border-neutral-800/90 space-y-2">
            <h3 className="font-bold text-red-400">
              Specular Reflection (Highlight)
            </h3>
            <p className="text-neutral-400 leading-relaxed">
              When high-frequency acoustic pulses strike a dense, hard object (e.g. steel pipe, stone, or engine block), sound waves reflect intensely back to the sonar towfish, creating a bright highlight on the echogram.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#040605] border border-neutral-800/90 space-y-2">
            <h3 className="font-bold text-emerald-400">
              Acoustic Shadow
            </h3>
            <p className="text-neutral-400 leading-relaxed">
              The area directly behind a protruding object is shielded from acoustic pings, producing a distinct dark shadow. The length and shape of this shadow reveal the object&apos;s physical height and 3D silhouette.
            </p>
          </div>
        </div>
      </div>

      {/* Debris vs Natural Formations */}
      <div className="tactical-card p-6 rounded-2xl space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Eye className="w-5 h-5 text-emerald-400" />
          <span>Feature Classification Criteria</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-red-950/20 border border-red-900/40 space-y-2">
            <div className="flex items-center gap-2 text-red-400 font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>Man-Made Debris Signatures</span>
            </div>
            <ul className="text-neutral-300 space-y-1 list-disc list-inside">
              <li>Linear or continuous cylindrical geometries (pipes, cables)</li>
              <li>Right-angled corners and regular boxes (containers, crates)</li>
              <li>Concentrated tangled netting with intense specular floats</li>
              <li>Perpendicular acoustic shadows unnatural in marine sediment</li>
              <li>Repetitive structural ribs (shipwreck framework)</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-900/40 space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle className="w-4 h-4" />
              <span>Natural Seabed Signatures</span>
            </div>
            <ul className="text-neutral-300 space-y-1 list-disc list-inside">
              <li>Periodic wave-like sand ripple fields aligned with bottom currents</li>
              <li>Fractured, irregular granite boulders and bedrock outcrops</li>
              <li>Diffuse acoustic shadows blending naturally into sediment</li>
              <li>Gradual biological reefs and macroalgae patches</li>
              <li>Non-geometric geological depressions and channels</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Scientific Responsibility & Disclaimer */}
      <div className="p-6 rounded-2xl bg-amber-950/25 border border-amber-900/45 space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
          <AlertTriangle className="w-4 h-4" />
          <span>Scientific Disclaimer & Ethical Guidelines</span>
        </div>
        <p className="text-xs text-amber-200 leading-relaxed">
          {SCIENTIFIC_DISCLAIMER}
        </p>
        <div className="text-[11px] text-amber-300/85 space-y-1 pt-2 border-t border-amber-900/40">
          <p>• The system does not claim 100% accuracy or replace certified hydrographic survey protocols.</p>
          <p>• No physical hardware, ROV, or autonomous recovery vehicle is connected or controlled by this software.</p>
          <p>• Confidence scores are visual model heuristics, not calibrated statistical ground truth.</p>
        </div>
      </div>
    </div>
  );
};
