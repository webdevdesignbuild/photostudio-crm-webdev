'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import {
    ExternalLink,
    Send,
    Clock,
    FolderOpen,
    Sparkles,
    Search,
    ChevronDown,
    ChevronRight,
    RotateCcw,
    Copy,
    Check,
    Calendar,
    Mail,
    User,
    Link as LinkIcon,
    Trash2,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { safeFormatDate, safeGetTime } from '../utils/date';
import Link from 'next/link';

export const PhotoDelivery = () => {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [deadlinesOnly, setDeadlinesOnly] = useState('all');
    const [projectFilter, setProjectFilter] = useState('all');
    const [sortBy, setSortBy] = useState('newest');

    // Collapsible Rows State
    const [expandedRows, setExpandedRows] = useState(new Set());
    const [copiedId, setCopiedId] = useState(null);
    const [generatingDemo, setGeneratingDemo] = useState(false);

    // Modal & Toast states
    const [linkToDelete, setLinkToDelete] = useState(null);
    const [emailModalData, setEmailModalData] = useState(null);
    const [emailCustomMessage, setEmailCustomMessage] = useState('');
    const [sendingEmail, setSendingEmail] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    const showToast = (message, type = 'success') => {
        setToastMessage({ message, type });
        setTimeout(() => setToastMessage(null), 4000);
    };

    const fetchGalleries = async () => {
        try {
            setLoading(true);
            const res = await api.get('/projects?limit=50');
            setProjects(res.data || []);
        } catch (err) {
            console.error('Failed to load project galleries:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchGalleries();
    }, []);

    const handleConfirmSendEmail = async (e) => {
        if (e) e.preventDefault();
        if (!emailModalData) return;
        try {
            setSendingEmail(true);
            const res = await api.post('/links/send-email', {
                linkId: emailModalData.id,
                recipientEmail: emailModalData.clientEmail,
                customMessage: emailCustomMessage.trim() || undefined,
            });
            setEmailModalData(null);
            setEmailCustomMessage('');
            showToast(`Gallery email dispatched! (ID: ${res.messageId || 'sent'})`);
        } catch (err) {
            showToast(err.message || 'Failed to dispatch email', 'error');
        } finally {
            setSendingEmail(false);
        }
    };

    const handleDeleteLink = async () => {
        if (!linkToDelete) return;
        const targetId = linkToDelete.id;
        try {
            // Optimistic update
            setProjects((prev) =>
                (prev || []).map((p) => ({
                    ...p,
                    projectEvents: (p.projectEvents || []).map((e) => ({
                        ...e,
                        projectLinks: (e.projectLinks || []).filter((l) => l.id !== targetId),
                    })),
                }))
            );
            setLinkToDelete(null);
            await api.delete(`/links/${targetId}`);
            showToast('Gallery link deleted successfully.');
        } catch (err) {
            console.error('Failed to delete gallery link:', err);
            showToast(err.message || 'Failed to delete gallery link', 'error');
            fetchGalleries();
        }
    };

    const handleAddDemoLinksToAllShoots = async () => {
        try {
            setGeneratingDemo(true);
            let count = 0;
            for (const p of projects || []) {
                for (const e of p.projectEvents || []) {
                    await api.post('/links/demo-links', { projectEventId: e.id });
                    count += 3;
                }
            }
            showToast(`Generated ${count} realistic photoshoot delivery links!`);
            fetchGalleries();
        } catch (err) {
            showToast(err.message || 'Failed to generate demo links', 'error');
        } finally {
            setGeneratingDemo(false);
        }
    };

    const handleCopy = (id, url) => {
        if (!url) return;
        navigator.clipboard.writeText(url);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Collect all links across events
    const allLinks = useMemo(() => {
        return (projects || []).flatMap((p) =>
            (p?.projectEvents || []).flatMap((e) =>
                (e?.projectLinks || []).map((l) => ({
                    ...l,
                    projectName: p?.name,
                    projectId: p?.id,
                    projectCode: p?.projectCode,
                    clientName: p?.client?.name,
                    clientEmail: p?.client?.email,
                    clientPhone: p?.client?.phone,
                    eventType: e?.eventType,
                    eventDate: e?.eventDate,
                    venueName: e?.venueName,
                }))
            )
        );
    }, [projects]);

    // Client-side filtering & sorting
    const filteredLinks = useMemo(() => {
        let list = [...allLinks];

        if (filterType !== 'all') {
            list = list.filter((l) => l.linkType === filterType);
        }

        if (deadlinesOnly === 'with_deadline') {
            list = list.filter((l) => Boolean(l.selectionDeadline));
        }

        if (projectFilter !== 'all') {
            list = list.filter((l) => l.projectId === projectFilter);
        }

        if (search) {
            const q = search.toLowerCase();
            list = list.filter(
                (l) =>
                    l.label?.toLowerCase().includes(q) ||
                    l.projectName?.toLowerCase().includes(q) ||
                    l.eventType?.toLowerCase().includes(q) ||
                    l.clientName?.toLowerCase().includes(q)
            );
        }

        list.sort((a, b) => {
            if (sortBy === 'newest') return safeGetTime(b.createdAt) - safeGetTime(a.createdAt);
            if (sortBy === 'oldest') return safeGetTime(a.createdAt) - safeGetTime(b.createdAt);
            if (sortBy === 'label_asc') return (a.label || '').localeCompare(b.label || '');
            if (sortBy === 'deadline_soon') {
                if (!a.selectionDeadline) return 1;
                if (!b.selectionDeadline) return -1;
                return safeGetTime(a.selectionDeadline) - safeGetTime(b.selectionDeadline);
            }
            return 0;
        });

        return list;
    }, [allLinks, filterType, deadlinesOnly, projectFilter, search, sortBy]);

    // Expand / Collapse
    const toggleRow = (id) => {
        setExpandedRows((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const expandAll = () => {
        setExpandedRows(new Set(filteredLinks.map((l) => l.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setFilterType('all');
        setDeadlinesOnly('all');
        setProjectFilter('all');
        setSortBy('newest');
    };

    const getLinkTypeVariant = (type) => {
        switch (type) {
            case 'final':
                return 'success';
            case 'selection':
                return 'warning';
            case 'raw':
                return 'neutral';
            case 'preview':
                return 'purple';
            default:
                return 'info';
        }
    };

    return (
        <div className="space-y-6">
            {/* Toast notification banner */}
            {toastMessage && (
                <div
                    className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl border text-xs font-semibold transition-all ${
                        toastMessage.type === 'error'
                            ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
                            : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
                    }`}
                >
                    {toastMessage.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-rose-400" />
                    ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    <span>{toastMessage.message}</span>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Photo Delivery & Galleries</h1>
                    <p className="text-sm text-slate-400">
                        Pipeline for raw storage folders, client proof selection galleries, and final high-res delivery links.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={handleAddDemoLinksToAllShoots}
                        disabled={generatingDemo}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-500/15 border border-purple-500/30 text-purple-300 hover:bg-purple-500/25 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                        {generatingDemo ? 'Generating...' : '+ Generate Dummy Links'}
                    </button>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search by gallery label, shoot event, project, or client..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Gallery Type Filter */}
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Gallery Types ({allLinks.length})</option>
                        <option value="raw">RAW Proof Stash</option>
                        <option value="selection">Client Selection Proofs</option>
                        <option value="final">Final Edited Deliveries</option>
                        <option value="preview">Sneak Peeks / Teasers</option>
                    </select>

                    {/* Deadline Filter */}
                    <select
                        value={deadlinesOnly}
                        onChange={(e) => setDeadlinesOnly(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Deadlines</option>
                        <option value="with_deadline">Has Client Selection Deadline</option>
                    </select>

                    {/* Sort By */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="newest">Sort: Newest First</option>
                        <option value="oldest">Sort: Oldest First</option>
                        <option value="deadline_soon">Sort: Urgent Deadline First</option>
                        <option value="label_asc">Sort: Label (A → Z)</option>
                    </select>
                </div>

                {/* Sub-toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredLinks.length}</strong> delivery link{filteredLinks.length === 1 ? '' : 's'}
                        </span>
                        {(search || filterType !== 'all' || deadlinesOnly !== 'all' || sortBy !== 'newest') && (
                            <button
                                onClick={resetFilters}
                                className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-semibold ml-2 cursor-pointer"
                            >
                                <RotateCcw className="w-3 h-3" /> Reset Filters
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={expandAll}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Expand All
                        </button>
                        <button
                            type="button"
                            onClick={collapseAll}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Collapse All
                        </button>
                    </div>
                </div>
            </div>

            {/* Galleries Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredLinks.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <FolderOpen className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No photo delivery links found matching criteria.</p>
                    <button
                        onClick={resetFilters}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                        Clear Filters
                    </button>
                </div>
            ) : (
                <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px] tracking-wider select-none">
                                <tr>
                                    <th className="w-10 px-3 py-3.5 text-center"></th>
                                    <th className="px-4 py-3.5">Type</th>
                                    <th className="px-4 py-3.5">Gallery Label</th>
                                    <th className="px-4 py-3.5">Project & Shoot Event</th>
                                    <th className="px-4 py-3.5">Client</th>
                                    <th className="px-4 py-3.5">Selection Deadline</th>
                                    <th className="px-4 py-3.5">Date Added</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredLinks.map((lk) => {
                                    const isExpanded = expandedRows.has(lk.id);

                                    return (
                                        <React.Fragment key={lk.id}>
                                            <tr
                                                onClick={() => toggleRow(lk.id)}
                                                className={`transition-colors cursor-pointer group ${
                                                    isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                }`}
                                            >
                                                {/* Chevron */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand delivery link details"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Gallery Type */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <Badge variant={getLinkTypeVariant(lk.linkType)} size="sm">
                                                        {lk.linkType || 'gallery'}
                                                    </Badge>
                                                </td>

                                                {/* Label */}
                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                                                        {lk.label || 'Untitled Gallery'}
                                                    </div>
                                                </td>

                                                {/* Project & Event */}
                                                <td className="px-4 py-4">
                                                    <Link
                                                        href={`/projects/${lk.projectId}`}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="font-semibold text-slate-200 hover:text-white hover:underline block truncate max-w-xs"
                                                    >
                                                        {lk.projectName || 'Project'}
                                                    </Link>
                                                    <span className="text-[11px] text-indigo-400">{lk.eventType || 'Shoot'}</span>
                                                </td>

                                                {/* Client */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <div className="font-medium text-slate-300">{lk.clientName || 'N/A'}</div>
                                                    {lk.clientEmail && (
                                                        <div className="text-[11px] text-slate-500 truncate max-w-[150px]">
                                                            {lk.clientEmail}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Selection Deadline */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    {lk.selectionDeadline ? (
                                                        <span className="inline-flex items-center gap-1 text-orange-300 font-medium text-[11px] bg-orange-500/10 px-2 py-0.5 rounded-md border border-orange-500/20">
                                                            <Clock className="w-3 h-3 text-orange-400" />
                                                            {safeFormatDate(lk.selectionDeadline, 'dd MMM yyyy')}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-500 text-[11px]">No deadline set</span>
                                                    )}
                                                </td>

                                                {/* Date Added */}
                                                <td className="px-4 py-4 whitespace-nowrap font-mono text-[11px] text-slate-400">
                                                    {safeFormatDate(lk.createdAt, 'dd MMM yyyy')}
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <a
                                                            href={lk.url || '#'}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors inline-flex items-center gap-1"
                                                        >
                                                            <span>Open</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </a>

                                                        {lk.clientEmail && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setEmailModalData(lk);
                                                                    setEmailCustomMessage('');
                                                                }}
                                                                title={`Send gallery email to ${lk.clientEmail}`}
                                                                className="p-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-400 border border-indigo-500/30 transition-colors cursor-pointer"
                                                            >
                                                                <Send className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => setLinkToDelete(lk)}
                                                            title="Delete gallery link"
                                                            className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={8} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Cloud URL Preview Box */}
                                                            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm">
                                                                <div className="flex items-center justify-between text-xs">
                                                                    <span className="font-semibold text-indigo-400 flex items-center gap-1.5">
                                                                        <LinkIcon className="w-3.5 h-3.5" />
                                                                        Cloud Gallery URL Destination
                                                                    </span>
                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleCopy(lk.id, lk.url)}
                                                                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                                                                        >
                                                                            {copiedId === lk.id ? (
                                                                                <>
                                                                                    <Check className="w-3 h-3 text-emerald-400" />
                                                                                    <span>Copied!</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Copy className="w-3 h-3" />
                                                                                    <span>Copy Link</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                        <a
                                                                            href={lk.url || '#'}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                                                        >
                                                                            <span>Visit URL</span>
                                                                            <ExternalLink className="w-3 h-3" />
                                                                        </a>
                                                                    </div>
                                                                </div>
                                                                <p className="font-mono text-xs text-slate-300 break-all select-all bg-slate-950 p-2 rounded-lg border border-slate-800/80">
                                                                    {lk.url || 'No URL available'}
                                                                </p>
                                                            </div>

                                                            {/* Shoot Event & Client Context */}
                                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                                                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-1">
                                                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold block">
                                                                        Shoot Event Details
                                                                    </span>
                                                                    <p className="font-semibold text-white">{lk.eventType || 'Event'}</p>
                                                                    <p className="text-slate-400">
                                                                        Date: {safeFormatDate(lk.eventDate, 'dd MMM yyyy', 'No date')}
                                                                    </p>
                                                                    {lk.venueName && (
                                                                        <p className="text-slate-400">Venue: {lk.venueName}</p>
                                                                    )}
                                                                </div>

                                                                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-1">
                                                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold block">
                                                                        Client Contact
                                                                    </span>
                                                                    <p className="font-semibold text-white">{lk.clientName || 'N/A'}</p>
                                                                    <p className="text-slate-400">{lk.clientEmail || 'No email'}</p>
                                                                    <p className="text-slate-400">{lk.clientPhone || 'No phone'}</p>
                                                                </div>

                                                                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-1">
                                                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold block">
                                                                        Notification Status
                                                                    </span>
                                                                    <p className="text-slate-300">
                                                                        Added By:{' '}
                                                                        <strong className="text-white">{lk.addedBy || 'Studio Team'}</strong>
                                                                    </p>
                                                                    {lk.clientEmail && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setEmailModalData(lk);
                                                                                setEmailCustomMessage('');
                                                                            }}
                                                                            className="mt-1 w-full py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                                                        >
                                                                            <Send className="w-3.5 h-3.5" />
                                                                            <span>Dispatch Link Email</span>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={Boolean(linkToDelete)}
                onClose={() => setLinkToDelete(null)}
                title="Delete Gallery Link"
                subtitle="Are you sure you want to remove this delivery link? This action is immediate."
            >
                <div className="space-y-4 pt-2">
                    <p className="text-sm text-slate-300">
                        You are about to delete <strong className="text-white">{linkToDelete?.label || 'this gallery link'}</strong>. Clients will no longer be able to access this link from their portal.
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setLinkToDelete(null)}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleDeleteLink}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete Link
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Send Email Modal */}
            <Modal
                isOpen={Boolean(emailModalData)}
                onClose={() => setEmailModalData(null)}
                title="Send Gallery Link to Client"
                subtitle={`Deliver ${emailModalData?.label || 'gallery'} to ${emailModalData?.clientEmail}`}
            >
                <form onSubmit={handleConfirmSendEmail} className="space-y-4 pt-2">
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Email</label>
                        <input
                            type="email"
                            value={emailModalData?.clientEmail || ''}
                            readOnly
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 select-all"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Optional Personal Note</label>
                        <textarea
                            rows={3}
                            placeholder="Add a personalized message or instructions for the client..."
                            value={emailCustomMessage}
                            onChange={(e) => setEmailCustomMessage(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setEmailModalData(null)}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={sendingEmail}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <Send className="w-3.5 h-3.5" />
                            {sendingEmail ? 'Sending...' : 'Dispatch Email'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
