import React from 'react';
import {
  Sun,
  Moon,
  UploadCloud,
  Menu,
  X,
  Radar,
} from 'lucide-react';
import { NavTab } from './Sidebar';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onQuickUpload: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isMobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onQuickUpload,
  theme,
  onToggleTheme,
  isMobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const links: { id: NavTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'analysis', label: 'Single Scan' },
    { id: 'bulk', label: 'Bulk Folder' },
    { id: 'map', label: 'Map' },
    { id: 'history', label: 'History' },
    { id: 'reports', label: 'Reports' },
  ];

  return (
    <header className="relative h-16 bg-[#070908]/95 border-b border-neutral-800/90 px-4 sm:px-6 flex items-center justify-between gap-6 sm:gap-8 shrink-0 backdrop-blur-xl sticky top-0 z-40">
      {/* Subtle dual green-to-red bottom accent line */}
      <div className="tactical-rule absolute inset-x-0 bottom-0 opacity-75 pointer-events-none" />

      {/* Zone 1: Brand mark */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={onToggleMobileMenu}
          className="p-2 rounded-lg text-neutral-400 hover:text-emerald-400 md:hidden hover:bg-neutral-900 transition-colors"
          aria-label="Toggle Navigation Menu"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('dashboard');
          }}
          className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5 group"
        >
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500/20 via-black to-red-500/25 border border-emerald-500/35 flex items-center justify-center shadow-lg shadow-emerald-950/50 group-hover:border-red-500/50 transition-colors">
            <Radar className="w-4 h-4 text-emerald-400 group-hover:text-red-400 transition-colors" />
          </span>
          <span className="flex items-center">
            <span className="text-white">SONAR</span>
            <span className="text-red-500 ml-1">AI</span>
          </span>
        </a>
      </div>

      {/* Zone 2: Concise single-line navigation links */}
      <nav className="hidden md:flex items-center gap-7 text-xs font-semibold">
        {links.map((link) => {
          const isActive = activeTab === link.id;
          return (
            <button
              key={link.id}
              onClick={() => onSelectTab(link.id)}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-emerald-400 font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {link.label}
              {isActive && (
                <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-gradient-to-r from-emerald-500 to-red-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Theme toggle + Primary upload action */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          className="p-2 rounded-lg text-neutral-400 hover:text-white bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-emerald-400" />
          ) : (
            <Moon className="w-4 h-4 text-red-400" />
          )}
        </button>

        <button
          onClick={onQuickUpload}
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-red-950/60 border border-red-400/30 whitespace-nowrap shrink-0"
        >
          <UploadCloud className="w-4 h-4" />
          <span>Upload Sonar</span>
        </button>
      </div>
    </header>
  );
};
