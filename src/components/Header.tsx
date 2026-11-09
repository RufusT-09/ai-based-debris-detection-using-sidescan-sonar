import React from 'react';
import {
  Sun,
  Moon,
  UploadCloud,
  Menu,
  X,
  Waves,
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
  return (
    <header className="h-16 bg-slate-950/90 border-b border-slate-800/80 px-6 flex items-center justify-between gap-8 shrink-0 backdrop-blur-md sticky top-0 z-40">
      {/* Zone 1: Single text element wordmark */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileMenu}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white md:hidden hover:bg-slate-900 transition-colors"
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
          className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <Waves className="w-5 h-5 text-cyan-400" />
          <span>SONAR AI</span>
        </a>
      </div>

      {/* Zone 2: Concise single-line navigation links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-400">
        <button
          onClick={() => onSelectTab('dashboard')}
          className={`hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'dashboard' ? 'text-cyan-400 font-bold' : ''
          }`}
        >
          Dashboard
        </button>
        <button
          onClick={() => onSelectTab('analysis')}
          className={`hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'analysis' ? 'text-cyan-400 font-bold' : ''
          }`}
        >
          Sonar Analysis
        </button>
        <button
          onClick={() => onSelectTab('history')}
          className={`hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'history' ? 'text-cyan-400 font-bold' : ''
          }`}
        >
          Detection Records
        </button>
        <button
          onClick={() => onSelectTab('reports')}
          className={`hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'reports' ? 'text-cyan-400 font-bold' : ''
          }`}
        >
          Reports & Export
        </button>
        <button
          onClick={() => onSelectTab('about')}
          className={`hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'about' ? 'text-cyan-400 font-bold' : ''
          }`}
        >
          Acoustic Guide
        </button>
      </nav>

      {/* Zone 3: 1 primary action + theme toggle */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
        </button>

        <button
          onClick={onQuickUpload}
          className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-cyan-500/20 whitespace-nowrap shrink-0"
        >
          <UploadCloud className="w-4 h-4" />
          <span>Upload Sonar Image</span>
        </button>
      </div>
    </header>
  );
};
