'use client';
import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useSidebar } from '../../context/SidebarContext';
import { Camera, Building, LogOut, Bell, Menu } from 'lucide-react';
import { Badge } from '../common/Badge';
import { ThemeToggle } from '../common/ThemeToggle';

export const Navbar = () => {
    const { user, activeStudio, studios, activeRole, switchStudio, logout } = useAuth();
    const { toggleDrawer, unreadCount } = useNotifications();
    const { isCollapsed, toggleCollapse, toggleMobile } = useSidebar();

    const getRoleVariant = (role) => {
        switch (role) {
            case 'owner':
                return 'purple';
            case 'admin':
            case 'saas_admin':
                return 'purple';
            case 'manager':
                return 'info';
            case 'photographer':
                return 'success';
            case 'editor':
                return 'neutral';
            default:
                return 'neutral';
        }
    };

    const handleMenuClick = () => {
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
            toggleMobile();
        } else {
            toggleCollapse();
        }
    };

    return (
        <header className="sticky top-0 z-40 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between">
            {/* Brand, Sidebar Toggle & Studio Selector */}
            <div className="flex items-center gap-3 sm:gap-6">
                {/* Collapsible Sidebar Toggle Button */}
                <button
                    type="button"
                    onClick={handleMenuClick}
                    title={isCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
                    className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-600/25">
                        <Camera className="w-5 h-5 text-white" />
                    </div>
                    <div className="hidden sm:block">
                        <span className="font-bold text-lg text-slate-900 dark:text-white tracking-tight">PhotoStudio OS</span>
                        <span className="text-[10px] uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-semibold block -mt-1">
                            Photography Cloud OS
                        </span>
                    </div>
                </div>

                {/* Studio Selector (Tenant Switcher) or SaaS Super Admin indicator */}
                {studios.length > 0 ? (
                    <div className="hidden md:flex items-center gap-2 pl-4 border-l border-slate-200 dark:border-slate-800">
                        <Building className="w-4 h-4 text-slate-400" />
                        <select
                            value={activeStudio?.studioId || ''}
                            onChange={(e) => switchStudio(e.target.value)}
                            className="bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer font-medium"
                        >
                            {studios.map((s) => (
                                <option key={s.studioId} value={s.studioId}>
                                    {s.studioName} ({s.role})
                                </option>
                            ))}
                        </select>
                    </div>
                ) : user?.systemRole === 'saas_admin' ? (
                    <div className="hidden md:flex items-center gap-2 pl-4 border-l border-slate-200 dark:border-slate-800 text-xs font-semibold text-purple-600 dark:text-purple-400">
                        <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
                        <span>Platform Super Admin</span>
                    </div>
                ) : null}
            </div>

            {/* User profile & actions */}
            <div className="flex items-center gap-2 sm:gap-3.5">
                {/* Dark / Light Mode Toggle */}
                <ThemeToggle />

                {/* Notifications & Reminders Drawer Button */}
                <button
                    onClick={toggleDrawer}
                    type="button"
                    aria-label="Open notifications & reminder automation"
                    title="Notifications & Reminder Automation"
                    className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
                >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white font-bold text-[10px] flex items-center justify-center ring-2 ring-white dark:ring-slate-900 animate-pulse">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>

                {/* Role Pill */}
                <div className="hidden sm:block">
                    <Badge variant={getRoleVariant(activeRole || user?.systemRole)} size="sm" dot>
                        {(activeRole || user?.systemRole || 'user').replace('_', ' ')}
                    </Badge>
                </div>

                {/* User Card */}
                <div className="flex items-center gap-3 pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-300 text-xs font-semibold">
                        {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div className="hidden lg:block text-left">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-200 leading-none">{user?.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{user?.email}</p>
                    </div>
                </div>

                {/* Logout Button */}
                <button
                    onClick={logout}
                    title="Sign out"
                    className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800/80 rounded-lg transition-colors cursor-pointer"
                >
                    <LogOut className="w-4 h-4" />
                </button>
            </div>
        </header>
    );
};
