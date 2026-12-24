'use client';
import React, { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import { Bell, X, CreditCard, Calendar, Image as ImageIcon, PackageCheck, Check, Play, ExternalLink, Sliders, CheckCircle2, ChevronRight, RefreshCw, } from 'lucide-react';
import Link from 'next/link';
export const NotificationDrawer = () => {
    const { isDrawerOpen, closeDrawer, activeTab, setActiveTab, alerts, unreadCount, reminderRules, extraToggles, toggleRule, toggleExtra, triggerReminderEngine, markAllAsRead, refreshNotifications, triggeringEngine, loading, } = useNotifications();
    const [filterType, setFilterType] = useState('all');
    const [engineMessage, setEngineMessage] = useState(null);
    if (!isDrawerOpen)
        return null;
    const handleRunEngine = async () => {
        try {
            setEngineMessage(null);
            const res = await triggerReminderEngine();
            setEngineMessage(res);
            setTimeout(() => setEngineMessage(null), 5000);
        }
        catch (err) {
            alert(err.message || 'Error running reminders');
        }
    };
    const filteredAlerts = alerts.filter((a) => {
        if (filterType === 'all')
            return true;
        return a.type === filterType;
    });
    return (<div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity animate-fadeIn" onClick={closeDrawer} aria-hidden="true"/>

      {/* Right Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside className="w-screen max-w-md bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col justify-between text-slate-100 animate-slideInRight">
          {/* Drawer Header */}
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Bell className="w-4 h-4"/>
              </div>
              <div>
                <h2 className="text-base font-bold text-white leading-tight">
                  Studio Notifications
                </h2>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"/>
                  <span className="text-[11px] text-emerald-400 font-semibold tracking-wide">
                    Live Engine Active
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button onClick={refreshNotifications} title="Refresh feed" className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}/>
              </button>
              <button onClick={closeDrawer} title="Close drawer" className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
                <X className="w-4 h-4"/>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="px-5 pt-3 border-b border-slate-800/80 flex items-center gap-2">
            <button onClick={() => setActiveTab('alerts')} className={`pb-3 px-3 text-xs font-semibold tracking-wider uppercase transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${activeTab === 'alerts'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
              <Bell className="w-3.5 h-3.5"/>
              Live Alerts ({unreadCount})
            </button>

            <button onClick={() => setActiveTab('toggles')} className={`pb-3 px-3 text-xs font-semibold tracking-wider uppercase transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${activeTab === 'toggles'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
              <Sliders className="w-3.5 h-3.5"/>
              Reminders & Toggles
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* TAB 1: LIVE ALERTS FEED */}
            {activeTab === 'alerts' && (<div className="space-y-4">
                {/* Filter chips & Mark All as Read */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {['all', 'payment', 'shoot', 'gallery'].map((t) => (<button key={t} onClick={() => setFilterType(t)} className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors cursor-pointer ${filterType === t
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800'}`}>
                        {t}
                      </button>))}
                  </div>

                  {unreadCount > 0 && (<button onClick={markAllAsRead} className="text-[11px] font-semibold text-indigo-400 hover:underline cursor-pointer shrink-0">
                      Mark all read
                    </button>)}
                </div>

                {/* Alerts List */}
                {filteredAlerts.length === 0 ? (<div className="text-center py-12 space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto opacity-70"/>
                    <p className="text-sm font-semibold text-white">All Caught Up!</p>
                    <p className="text-xs text-slate-400">
                      No pending alerts in this category right now.
                    </p>
                  </div>) : (<div className="space-y-3">
                    {filteredAlerts.map((alert) => {
                    const isCritical = alert.priority === 'critical';
                    const isHigh = alert.priority === 'high';
                    return (<div key={alert.id} className={`p-3.5 rounded-xl border transition-all space-y-2 ${isCritical
                            ? 'bg-rose-500/10 border-rose-500/30'
                            : isHigh
                                ? 'bg-indigo-500/10 border-indigo-500/30'
                                : 'bg-slate-800/50 border-slate-800'}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {alert.type === 'payment' && (<CreditCard className="w-4 h-4 text-orange-400 shrink-0"/>)}
                              {alert.type === 'shoot' && (<Calendar className="w-4 h-4 text-indigo-400 shrink-0"/>)}
                              {alert.type === 'gallery' && (<ImageIcon className="w-4 h-4 text-purple-400 shrink-0"/>)}
                              {alert.type === 'gear' && (<PackageCheck className="w-4 h-4 text-sky-400 shrink-0"/>)}
                              <h4 className="text-xs font-bold text-white leading-tight">
                                {alert.title}
                              </h4>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                              {alert.timestamp}
                            </span>
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed pl-6">
                            {alert.description}
                          </p>

                          {alert.link && (<div className="pl-6 pt-1">
                              <Link href={alert.link} onClick={closeDrawer} className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 transition-colors">
                                View Details <ChevronRight className="w-3.5 h-3.5"/>
                              </Link>
                            </div>)}
                        </div>);
                })}
                  </div>)}
              </div>)}

            {/* TAB 2: REMINDER & NOTIFICATION TOGGLES */}
            {activeTab === 'toggles' && (<div className="space-y-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Automated Payment Reminders
                  </h3>
                  <p className="text-xs text-slate-400 mb-3">
                    Toggle automatic invoice reminder schedules sent to clients via Email / WhatsApp.
                  </p>

                  <div className="space-y-2.5">
                    {reminderRules.length === 0 ? (<p className="text-xs text-slate-500 italic">No payment rules found.</p>) : (reminderRules.map((rule) => (<div key={rule.id} className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                          <div className="space-y-0.5 pr-2">
                            <span className="text-xs font-bold text-white block">
                              {rule.name}
                            </span>
                            <span className="text-[11px] text-slate-400 block">
                              {rule.triggerType === 'before_due'
                    ? `${rule.offsetDays} days before due date`
                    : rule.triggerType === 'on_due'
                        ? 'On invoice due date'
                        : `${rule.offsetDays} days after due date (Overdue)`}
                            </span>
                          </div>

                          {/* Toggle Switch */}
                          <button type="button" role="switch" aria-checked={rule.enabled} onClick={() => toggleRule(rule.id)} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${rule.enabled ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${rule.enabled ? 'translate-x-5' : 'translate-x-0'}`}/>
                          </button>
                        </div>)))}
                  </div>
                </div>

                {/* Additional Studio Operational Toggles */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Operational & Shoot Alerts
                  </h3>
                  <p className="text-xs text-slate-400 mb-3">
                    Instant alerts for shoot readiness, crew schedules, and client gallery delivery.
                  </p>

                  <div className="space-y-2.5">
                    {/* Shoot Call-time alert */}
                    <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          Shoot Call-Time Reminders
                        </span>
                        <span className="text-[11px] text-slate-400 block">
                          24h pre-shoot alert to assigned crew & clients
                        </span>
                      </div>
                      <button type="button" role="switch" aria-checked={extraToggles.shootCallTimes} onClick={() => toggleExtra('shootCallTimes')} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${extraToggles.shootCallTimes ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${extraToggles.shootCallTimes ? 'translate-x-5' : 'translate-x-0'}`}/>
                      </button>
                    </div>

                    {/* Gallery Delivery alert */}
                    <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          Gallery Delivery Reminders
                        </span>
                        <span className="text-[11px] text-slate-400 block">
                          Notify clients when photos & reels are ready for selection
                        </span>
                      </div>
                      <button type="button" role="switch" aria-checked={extraToggles.galleryDeliveries} onClick={() => toggleExtra('galleryDeliveries')} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${extraToggles.galleryDeliveries ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${extraToggles.galleryDeliveries ? 'translate-x-5' : 'translate-x-0'}`}/>
                      </button>
                    </div>

                    {/* Gear return reminder */}
                    <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          Gear Locker Return Notices
                        </span>
                        <span className="text-[11px] text-slate-400 block">
                          Check-in alert when equipment returns from shoot
                        </span>
                      </div>
                      <button type="button" role="switch" aria-checked={extraToggles.gearReturnAlerts} onClick={() => toggleExtra('gearReturnAlerts')} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${extraToggles.gearReturnAlerts ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${extraToggles.gearReturnAlerts ? 'translate-x-5' : 'translate-x-0'}`}/>
                      </button>
                    </div>
                  </div>
                </div>
              </div>)}
          </div>

          {/* Drawer Footer & Quick Engine Trigger */}
          <div className="p-5 border-t border-slate-800/80 bg-slate-900/90 space-y-3">
            {engineMessage && (<div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0"/>
                <span>{engineMessage}</span>
              </div>)}

            <button onClick={handleRunEngine} disabled={triggeringEngine} className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer disabled:opacity-50">
              <Play className="w-3.5 h-3.5"/>
              {triggeringEngine ? 'Evaluating & Sending...' : 'Trigger Reminder Engine Now'}
            </button>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Managed by PhotoStudio OS Engine</span>
              <Link href="/reminders" onClick={closeDrawer} className="text-indigo-400 hover:underline flex items-center gap-1 font-medium">
                Advanced Settings <ExternalLink className="w-3 h-3"/>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>);
};
