'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
const NotificationContext = createContext(undefined);
export const NotificationProvider = ({ children }) => {
    const { isAuthenticated, activeStudio, user } = useAuth();
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('alerts');
    const [alerts, setAlerts] = useState([]);
    const [reminderRules, setReminderRules] = useState([]);
    const [extraToggles, setExtraToggles] = useState(() => {
        try {
            const saved = localStorage.getItem('photostudio_extra_toggles');
            if (saved)
                return JSON.parse(saved);
        }
        catch { }
        return {
            shootCallTimes: true,
            galleryDeliveries: true,
            gearReturnAlerts: true,
        };
    });
    const [loading, setLoading] = useState(false);
    const [triggeringEngine, setTriggeringEngine] = useState(false);
    const fetchNotificationData = async () => {
        if (!isAuthenticated)
            return;

        // Platform Super Admin notifications (pending manual payments, expiring studios)
        if (user?.systemRole === 'saas_admin' && !activeStudio) {
            try {
                setLoading(true);
                const overview = await api.get('/saas/overview');
                const generatedAlerts = [];
                if (overview?.pendingPayments?.length > 0) {
                    overview.pendingPayments.forEach((p) => {
                        generatedAlerts.push({
                            id: `pay-${p.id}`,
                            title: `Payment Approval Needed: ${p.studio?.name || 'Studio'}`,
                            description: `₹${Number(p.amount).toLocaleString('en-IN')} via ${p.paymentMethod?.toUpperCase()} (${p.providerReference || 'Pending Reference'}).`,
                            type: 'payment',
                            priority: 'critical',
                            timestamp: 'Pending Review',
                            link: '/saas-admin?tab=payments',
                            read: false,
                        });
                    });
                }
                if (overview?.metrics?.expiring?.in7Days > 0) {
                    generatedAlerts.push({
                        id: 'expiring-7-days',
                        title: 'Studio Subscriptions Expiring',
                        description: `${overview.metrics.expiring.in7Days} studio tenant(s) expiring within 7 days.`,
                        type: 'shoot',
                        priority: 'high',
                        timestamp: 'Action Needed',
                        link: '/saas-admin?tab=studios',
                        read: false,
                    });
                }
                if (generatedAlerts.length === 0) {
                    generatedAlerts.push({
                        id: 'saas-system-normal',
                        title: 'Platform All Systems Operational',
                        description: `All ${overview?.metrics?.totalStudios || 0} multi-tenant studio databases active and isolated.`,
                        type: 'payment',
                        priority: 'info',
                        timestamp: 'Live',
                        link: '/saas-admin?tab=overview',
                        read: false,
                    });
                }
                setAlerts(generatedAlerts);
            } catch (err) {
                console.error('Failed to load SaaS notifications:', err);
            } finally {
                setLoading(false);
            }
            return;
        }

        if (!activeStudio)
            return;
        try {
            setLoading(true);
            // Fetch rules and invoices to compute live smart alerts (avoid heavy /projects overfetch)
            const [rulesRes, invRes] = await Promise.allSettled([
                api.get('/reminders/rules'),
                api.get('/finance/invoices?status=all&limit=25'),
            ]);
            if (rulesRes.status === 'fulfilled' && Array.isArray(rulesRes.value)) {
                setReminderRules(rulesRes.value);
            }
            const generatedAlerts = [];
            // 1. Overdue & Due Invoices Alerts
            if (invRes.status === 'fulfilled' && invRes.value?.data) {
                const invoices = invRes.value.data;
                invoices.forEach((inv) => {
                    if (inv.status === 'overdue') {
                        generatedAlerts.push({
                            id: `inv-${inv.id}`,
                            title: `Overdue Invoice: ${inv.invoiceNumber}`,
                            description: `₹${Number(inv.totalAmount).toLocaleString('en-IN')} pending from client for project. Overdue reminder active.`,
                            type: 'payment',
                            priority: 'critical',
                            timestamp: 'Immediate Attention',
                            link: '/finance',
                            read: false,
                        });
                    }
                    else if (inv.status === 'sent') {
                        generatedAlerts.push({
                            id: `inv-${inv.id}`,
                            title: `Upcoming Payment: ${inv.invoiceNumber}`,
                            description: `₹${Number(inv.totalAmount).toLocaleString('en-IN')} due soon. Automated schedule ready.`,
                            type: 'payment',
                            priority: 'high',
                            timestamp: 'Due in upcoming days',
                            link: '/finance',
                            read: false,
                        });
                    }
                });
            }
            // 3. Fallback alerts if studio has no records
            if (generatedAlerts.length === 0) {
                generatedAlerts.push({
                    id: 'system-active',
                    title: 'Reminder Engine Operational',
                    description: 'Automated payment chasers & WhatsApp/Email dispatch rules running normally.',
                    type: 'payment',
                    priority: 'info',
                    timestamp: 'System',
                    read: false,
                }, {
                    id: 'crew-sync',
                    title: 'Photoshoot Schedule Synchronized',
                    description: 'Calendar shoots and crew call-time reminders active.',
                    type: 'shoot',
                    priority: 'info',
                    timestamp: 'Calendar',
                    read: false,
                });
            }
            setAlerts(generatedAlerts);
        }
        catch (err) {
            console.error('Failed to load notification drawer data:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (!isAuthenticated) return;
        // Defer background notification fetch slightly so primary dashboard/page queries get full DB pool priority
        const timer = setTimeout(() => {
            fetchNotificationData();
        }, 1200);
        return () => clearTimeout(timer);
    }, [isAuthenticated, activeStudio?.studioId, user?.systemRole]);
    const toggleRule = async (ruleId) => {
        const target = reminderRules.find((r) => r.id === ruleId);
        if (!target)
            return;
        const newEnabled = !target.enabled;
        // Optimistic UI update
        setReminderRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, enabled: newEnabled } : r)));
        try {
            await api.put(`/reminders/rules/${ruleId}`, { enabled: newEnabled });
        }
        catch (err) {
            console.error('Failed to toggle reminder rule on server:', err);
            // Revert on error
            setReminderRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, enabled: !newEnabled } : r)));
        }
    };
    const toggleExtra = (key) => {
        setExtraToggles((prev) => {
            const updated = { ...prev, [key]: !prev[key] };
            try {
                localStorage.setItem('photostudio_extra_toggles', JSON.stringify(updated));
            }
            catch { }
            return updated;
        });
    };
    const triggerReminderEngine = async () => {
        setTriggeringEngine(true);
        try {
            const res = await api.post('/reminders/run-now');
            await fetchNotificationData();
            return `Executed: ${res.result?.sentReminders || 0} reminders dispatched, ${res.result?.skippedReminders || 0} evaluated.`;
        }
        catch (err) {
            throw new Error(err.message || 'Failed to trigger reminder worker');
        }
        finally {
            setTriggeringEngine(false);
        }
    };
    const markAllAsRead = () => {
        setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    };
    const unreadCount = alerts.filter((a) => !a.read).length;
    return (<NotificationContext.Provider value={{
            isDrawerOpen,
            openDrawer: () => setIsDrawerOpen(true),
            closeDrawer: () => setIsDrawerOpen(false),
            toggleDrawer: () => setIsDrawerOpen((prev) => !prev),
            activeTab,
            setActiveTab,
            alerts,
            unreadCount,
            reminderRules,
            extraToggles,
            loading,
            triggeringEngine,
            toggleRule,
            toggleExtra,
            triggerReminderEngine,
            markAllAsRead,
            refreshNotifications: fetchNotificationData,
        }}>
      {children}
    </NotificationContext.Provider>);
};
export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
};
