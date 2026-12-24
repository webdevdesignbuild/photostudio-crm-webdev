'use client';
import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
export const ThemeToggle = ({ className = '', showLabel = false }) => {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';
    return (<button onClick={toggleTheme} type="button" role="switch" aria-checked={isDark} aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`} title={`Switch to ${isDark ? 'light' : 'dark'} mode`} className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer ${isDark
            ? 'bg-slate-800/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-slate-600 hover:text-white'
            : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200 hover:text-slate-900 shadow-sm'} ${className}`}>
      {isDark ? (<>
          <Moon className="w-4 h-4 text-indigo-400 transition-transform duration-300"/>
          {showLabel && <span className="font-medium text-slate-300">Dark</span>}
        </>) : (<>
          <Sun className="w-4 h-4 text-amber-500 transition-transform duration-300"/>
          {showLabel && <span className="font-medium text-slate-700">Light</span>}
        </>)}
    </button>);
};
