'use client';
import React from 'react';
export const Badge = ({ children, variant = 'neutral', size = 'sm', dot = false, }) => {
    const variantStyles = {
        success: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
        warning: 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
        danger: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
        info: 'bg-sky-500/15 text-sky-400 border border-sky-500/30',
        purple: 'bg-purple-500/15 text-purple-400 border border-purple-500/30',
        indigo: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30',
        neutral: 'bg-slate-800 text-slate-300 border border-slate-700',
    };
    const dotStyles = {
        success: 'bg-emerald-400',
        warning: 'bg-orange-400',
        danger: 'bg-rose-400',
        info: 'bg-sky-400',
        purple: 'bg-purple-400',
        indigo: 'bg-indigo-400',
        neutral: 'bg-slate-400',
    };
    const sizeStyles = {
        sm: 'text-xs px-2.5 py-0.5 font-medium',
        md: 'text-sm px-3 py-1 font-medium',
    };
    return (<span className={`inline-flex items-center gap-1.5 rounded-full capitalize ${variantStyles[variant]} ${sizeStyles[size]}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotStyles[variant]}`}/>}
      {children}
    </span>);
};
