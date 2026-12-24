'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import {
    LayoutDashboard,
    Package,
    Users,
    FolderKanban,
    Calendar,
    Image as ImageIcon,
    Receipt,
    BellRing,
    UserCheck,
    PackageCheck,
    BarChart3,
    Settings,
    Crown,
    Building,
    DollarSign,
    Sliders,
    ArrowUpRight,
    Sparkles,
    Handshake,
    PanelLeftClose,
    PanelLeftOpen,
    X,
    Wallet,
    QrCode,
} from 'lucide-react';

export const Sidebar = () => {
    const { user, activeRole, activeStudio, isFreelancer } = useAuth();
    const { isCollapsed, toggleCollapse, isMobileOpen, closeMobile } = useSidebar();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isSaasAdmin = user?.systemRole === 'saas_admin' && !activeStudio;
    const isFinancialRole = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const isManagerOrAbove = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);

    // SaaS Platform Admin specific items
    const saasNavItems = [
        { label: 'Platform Overview', tab: 'overview', icon: Crown },
        { label: 'Studio Tenants', tab: 'studios', icon: Building },
        { label: 'Subscription Plans', tab: 'plans', icon: DollarSign },
        { label: 'Payment Approvals', tab: 'payments', icon: Receipt },
        { label: 'Platform Settings', tab: 'settings', icon: Sliders },
    ];

    // Studio / Freelancer Operations specific items
    const studioNavItems = isFreelancer
        ? [
              { label: 'Freelancer Dashboard', path: '/', icon: LayoutDashboard },
              { label: 'Clients', path: '/clients', icon: Users },
              { label: 'Projects & Events', path: '/projects', icon: FolderKanban },
              { label: 'Event Expenses', path: '/expenses', icon: Wallet },
              { label: 'Payment Requests', path: '/payment-requests', icon: QrCode },
              { label: 'Calendar', path: '/calendar', icon: Calendar },
              { label: 'Photo Delivery', path: '/galleries', icon: ImageIcon },
              ...(isFinancialRole ? [{ label: 'Invoices & Payments', path: '/finance', icon: Receipt }] : []),
              { label: 'Client Packages', path: '/packages', icon: Package },
              { label: 'Reports', path: '/reports', icon: BarChart3 },
              ...(isManagerOrAbove ? [{ label: 'Profile & UPI Settings', path: '/settings', icon: Settings }] : []),
          ]
        : [
              { label: 'Studio Dashboard', path: '/', icon: LayoutDashboard },
              { label: 'Clients', path: '/clients', icon: Users },
              { label: 'Projects & Shoots', path: '/projects', icon: FolderKanban },
              { label: 'Event Expenses', path: '/expenses', icon: Wallet },
              { label: 'Payment Requests', path: '/payment-requests', icon: QrCode },
              { label: 'Client Packages', path: '/packages', icon: Package },
              { label: 'Calendar', path: '/calendar', icon: Calendar },
              { label: 'Photo Delivery', path: '/galleries', icon: ImageIcon },
              ...(isFinancialRole
                  ? [
                        { label: 'Invoices & Payments', path: '/finance', icon: Receipt },
                        { label: 'Payment Reminders', path: '/reminders', icon: BellRing },
                    ]
                  : []),
              { label: isManagerOrAbove ? 'Staff & Team' : 'Crew Directory', path: '/staff', icon: UserCheck },
              { label: 'Gear & Assets', path: '/assets', icon: PackageCheck },
              { label: 'Resource Sharing', path: '/shared-resources', icon: Handshake },
              { label: 'Reports', path: '/reports', icon: BarChart3 },
              ...(isManagerOrAbove ? [{ label: 'Studio Settings', path: '/settings', icon: Settings }] : []),
          ];

    const currentTab = searchParams?.get('tab') || 'overview';

    // Renders list of navigation items
    const renderNavContent = (collapsed = false, isMobile = false) => {
        return (
            <div className="flex flex-col justify-between h-full py-5">
                <div className={collapsed ? 'px-2 space-y-4' : 'px-4 space-y-4'}>
                    {/* Header bar / Section label */}
                    {collapsed ? (
                        <div className="flex justify-center mb-3">
                            <button
                                type="button"
                                onClick={toggleCollapse}
                                title="Expand sidebar (Ctrl+B)"
                                className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                <PanelLeftOpen className="w-4 h-4" />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between px-3 mb-2">
                            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                                {isSaasAdmin
                                    ? 'Platform Management'
                                    : isFreelancer
                                    ? 'Freelancer Workspace'
                                    : isManagerOrAbove
                                    ? 'Studio Operations'
                                    : 'Photoshoot Workspace'}
                            </p>
                            {!isMobile && (
                                <button
                                    type="button"
                                    onClick={toggleCollapse}
                                    title="Collapse sidebar (Ctrl+B)"
                                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    <PanelLeftClose className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    )}

                    {isSaasAdmin ? (
                        <>
                            <div className="space-y-1">
                                {saasNavItems.map((item) => {
                                    const Icon = item.icon;
                                    const isActive =
                                        pathname === '/saas-admin' && currentTab === item.tab;
                                    return (
                                        <div key={item.tab} className="relative group">
                                            <Link
                                                href={`/saas-admin?tab=${item.tab}`}
                                                onClick={isMobile ? closeMobile : undefined}
                                                className={`flex items-center ${
                                                    collapsed ? 'justify-center p-3' : 'gap-3 px-3.5 py-2.5'
                                                } rounded-xl text-sm font-semibold transition-all ${
                                                    isActive
                                                        ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                                                        : 'text-slate-600 dark:text-slate-400 hover:text-purple-700 dark:hover:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40'
                                                }`}
                                            >
                                                <Icon className="w-4 h-4 shrink-0" />
                                                {!collapsed && <span>{item.label}</span>}
                                            </Link>
                                            {collapsed && (
                                                <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 border border-slate-700 text-white text-xs font-semibold rounded-lg shadow-2xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                                                    {item.label}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Public Platform Shortcuts */}
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80">
                                {!collapsed && (
                                    <p className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        Public SaaS Links
                                    </p>
                                )}
                                <div className="space-y-1">
                                    <div className="relative group">
                                        <Link
                                            href="/pricing"
                                            onClick={isMobile ? closeMobile : undefined}
                                            className={`flex items-center ${
                                                collapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2'
                                            } rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/80 dark:hover:bg-slate-800/40 transition-colors`}
                                        >
                                            <span className="flex items-center gap-2">
                                                <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                                {!collapsed && <span>Live Pricing Page</span>}
                                            </span>
                                            {!collapsed && <ArrowUpRight className="w-3 h-3 text-slate-500" />}
                                        </Link>
                                        {collapsed && (
                                            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 border border-slate-700 text-white text-xs font-semibold rounded-lg shadow-2xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                                                Live Pricing Page
                                            </div>
                                        )}
                                    </div>
                                    <div className="relative group">
                                        <Link
                                            href="/register"
                                            onClick={isMobile ? closeMobile : undefined}
                                            className={`flex items-center ${
                                                collapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2'
                                            } rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50/80 dark:hover:bg-slate-800/40 transition-colors`}
                                        >
                                            <span className="flex items-center gap-2">
                                                <Building className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                                {!collapsed && <span>Studio Onboarding</span>}
                                            </span>
                                            {!collapsed && <ArrowUpRight className="w-3 h-3 text-slate-500" />}
                                        </Link>
                                        {collapsed && (
                                            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 border border-slate-700 text-white text-xs font-semibold rounded-lg shadow-2xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                                                Studio Onboarding
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-1">
                            {studioNavItems.map((item) => {
                                const Icon = item.icon;
                                const isActive =
                                    item.path === '/'
                                        ? pathname === '/'
                                        : pathname === item.path || pathname?.startsWith(`${item.path}/`);
                                return (
                                    <div key={item.path} className="relative group">
                                        <Link
                                            href={item.path}
                                            onClick={isMobile ? closeMobile : undefined}
                                            className={`flex items-center ${
                                                collapsed ? 'justify-center p-3' : 'gap-3 px-3.5 py-2.5'
                                            } rounded-xl text-sm font-medium transition-all ${
                                                isActive
                                                    ? 'bg-indigo-600 text-white font-semibold shadow-lg shadow-indigo-600/30'
                                                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                                            }`}
                                        >
                                            <Icon className="w-4 h-4 shrink-0" />
                                            {!collapsed && <span>{item.label}</span>}
                                        </Link>
                                        {collapsed && (
                                            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 border border-slate-700 text-white text-xs font-semibold rounded-lg shadow-2xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                                                {item.label}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Bottom Status / Scope Card */}
                {collapsed ? (
                    <div className="flex justify-center px-2 relative group">
                        <div
                            title={`${activeStudio?.studioName || 'PhotoStudio OS'} • ${(activeRole || 'user').replace('_', ' ')}`}
                            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center cursor-pointer"
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        </div>
                        <div className="absolute left-full ml-3 bottom-0 px-3 py-2 bg-slate-900 border border-slate-700 text-white text-xs rounded-xl shadow-2xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                            <p className="font-bold text-white">{activeStudio?.studioName || 'PhotoStudio OS'}</p>
                            <p className="text-[10px] text-indigo-400 uppercase font-semibold">
                                {(activeRole || 'user').replace('_', ' ')}
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="px-5 text-xs text-slate-500 space-y-1">
                        {isSaasAdmin ? (
                            <>
                                <p className="font-bold text-purple-600 dark:text-purple-400">PhotoStudio OS Platform</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Scope: <span className="text-slate-900 dark:text-white font-semibold">Multi-Tenant Admin</span>
                                </p>
                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pt-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Tenant Isolation Enforced
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="font-semibold text-slate-700 dark:text-slate-400 truncate">
                                    {activeStudio?.studioName || 'PhotoStudio OS'}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Role:{' '}
                                    <span className="text-indigo-600 dark:text-indigo-400 uppercase font-semibold text-[10px]">
                                        {(activeRole || 'user').replace('_', ' ')}
                                    </span>
                                </p>
                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pt-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    {isFreelancer ? 'Freelancer Workspace Active' : 'Studio Workspace Active'}
                                </p>
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <>
            {/* Desktop Collapsible Sidebar */}
            <aside
                className={`border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 backdrop-blur-md flex-col justify-between shrink-0 hidden md:flex font-sans transition-all duration-300 ease-in-out ${
                    isCollapsed ? 'w-20' : 'w-64'
                }`}
            >
                {renderNavContent(isCollapsed, false)}
            </aside>

            {/* Mobile Drawer Backdrop */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-40 md:hidden animate-fadeIn"
                    onClick={closeMobile}
                />
            )}

            {/* Mobile Slide-out Drawer */}
            <aside
                className={`fixed inset-y-0 left-0 w-72 z-50 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between py-2 transition-transform duration-300 md:hidden font-sans ${
                    isMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="flex items-center justify-between px-5 pt-4 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">Navigation Menu</span>
                    <button
                        type="button"
                        onClick={closeMobile}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto">
                    {renderNavContent(false, true)}
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
