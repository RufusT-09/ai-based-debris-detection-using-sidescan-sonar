import React from 'react';
import {
  LayoutDashboard,
  Scan,
  History,
  FileText,
  Info,
  Settings,
  Waves,
  Sparkles,
} from 'lucide-react';

export type NavTab = 'dashboard' | 'analysis' | 'history' | 'reports' | 'about';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
  historyCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  historyCount,
}) => {
  const navItems = [
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'analysis' as NavTab,
      label: 'Sonar Image Analysis',
      icon: Scan,
      badge: 'Active',
    },
    {
      id: 'history' as NavTab,
      label: 'Detection History',
      icon: History,
      badge: historyCount > 0 ? `${historyCount}` : null,
    },
    {
      id: 'reports' as NavTab,
      label: 'Reports',
      icon: FileText,
      badge: null,
    },
    {
      id: 'about' as NavTab,
      label: 'About the Project',
      icon: Info,
      badge: null,
    },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800/80 flex flex-col justify-between shrink-0 select-none">
      <div>
        {/* Brand Lockup */}
        <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400 shadow-md shadow-cyan-950/60">
            <Waves className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-white flex items-center gap-1.5">
              <span>SONAR</span>
              <span className="text-cyan-400">AI</span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono tracking-tight">
              Marine Debris Detection
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="p-3 space-y-1">
          <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
            Inspection Workflows
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20 font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-slate-950/20 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Settings & Acoustic Telemetry Indicator */}
      <div className="p-3 border-t border-slate-800/80 space-y-2">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-900 transition-colors"
        >
          <Settings className="w-4 h-4 text-slate-400" />
          <span>System Settings</span>
        </button>

        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-slate-400">VISION ENGINE</span>
            <span className="text-cyan-400 font-bold">READY</span>
          </div>
          <div className="text-slate-400 leading-tight">
            Gemini Multimodal SSS Acoustic Classifier
          </div>
        </div>
      </div>
    </aside>
  );
};
