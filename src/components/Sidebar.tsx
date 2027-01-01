import React from 'react';
import {
  LayoutDashboard,
  Scan,
  History,
  FileText,
  Info,
  Settings,
  Radar,
  FolderOpen,
  Map as MapIcon,
} from 'lucide-react';

export type NavTab = 'dashboard' | 'analysis' | 'bulk' | 'map' | 'history' | 'reports' | 'about';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
  historyCount: number;
  geoTaggedCount?: number;
  bulkQueueCount?: number;
  isBulkRunning?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  historyCount,
  geoTaggedCount = 0,
  bulkQueueCount = 0,
  isBulkRunning = false,
}) => {
  const navItems = [
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard',
      icon: LayoutDashboard,
      count: null as string | null,
      tone: 'emerald' as const,
    },
    {
      id: 'analysis' as NavTab,
      label: 'Sonar Image Analysis',
      icon: Scan,
      count: null,
      tone: 'emerald' as const,
    },
    {
      id: 'bulk' as NavTab,
      label: 'Bulk Folder Analysis',
      icon: FolderOpen,
      count: isBulkRunning ? 'Active' : bulkQueueCount > 0 ? `${bulkQueueCount}` : null,
      tone: 'red' as const,
    },
    {
      id: 'map' as NavTab,
      label: 'Map',
      icon: MapIcon,
      count: geoTaggedCount > 0 ? `${geoTaggedCount}` : null,
      tone: 'emerald' as const,
    },
    {
      id: 'history' as NavTab,
      label: 'Detection History',
      icon: History,
      count: historyCount > 0 ? `${historyCount}` : null,
      tone: 'emerald' as const,
    },
    {
      id: 'reports' as NavTab,
      label: 'Reports',
      icon: FileText,
      count: null,
      tone: 'emerald' as const,
    },
    {
      id: 'about' as NavTab,
      label: 'About the Project',
      icon: Info,
      count: null,
      tone: 'emerald' as const,
    },
  ];

  return (
    <aside className="w-64 bg-[#070908] border-r border-neutral-800/90 flex flex-col justify-between shrink-0 select-none">
      <div>
        {/* Brand Lockup */}
        <div className="p-5 border-b border-neutral-800/80 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 via-black to-red-600/25 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shadow-lg shadow-black/70">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">
              <span>SONAR</span>
              <span className="text-red-500 ml-1">AI</span>
            </div>
            <div className="text-[11px] text-neutral-400 font-mono tracking-tight">
              Marine Debris Detection
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="p-3 space-y-1">
          <div className="px-3 py-2 text-[11px] font-medium text-neutral-500">
            Inspection Workflows
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isRedActive = isActive && item.tone === 'red';

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all border ${
                  isRedActive
                    ? 'bg-gradient-to-r from-red-600/25 to-red-950/30 text-red-300 border-red-500/50 shadow-lg shadow-red-950/40'
                    : isActive
                    ? 'bg-gradient-to-r from-emerald-600/25 to-emerald-950/30 text-emerald-300 border-emerald-500/50 shadow-lg shadow-emerald-950/40'
                    : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-900/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isRedActive
                        ? 'text-red-400'
                        : isActive
                        ? 'text-emerald-400'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </div>

                {item.count && (
                  <span
                    className={`text-[11px] font-mono tabular-nums shrink-0 ${
                      isRedActive
                        ? 'text-red-300 font-bold'
                        : isActive
                        ? 'text-emerald-300 font-bold'
                        : 'text-neutral-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Settings & Legend Summary */}
      <div className="p-3 border-t border-neutral-800/80 space-y-2.5">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white hover:bg-neutral-900/80 border border-transparent hover:border-neutral-800 transition-colors"
        >
          <Settings className="w-4 h-4 text-neutral-400" />
          <span>System Settings</span>
        </button>

        <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-950/35 via-neutral-950 to-red-950/25 border border-neutral-800/90 text-[11px] space-y-2">
          <div className="text-neutral-300 font-semibold">Signal Color Key</div>
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-red-400 font-medium">Red: Man-Made</span>
            <span aria-hidden="true" className="text-neutral-700">·</span>
            <span className="text-emerald-400 font-medium">Green: Natural</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
