'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    FolderKanban,
    Plus,
    Search,
    Calendar,
    ExternalLink,
    Lock,
    ChevronDown,
    ChevronRight,
    MapPin,
    Users,
    Camera,
    Receipt,
    ChevronsUpDown,
    RotateCcw,
    Phone,
    Mail,
    Package,
    Edit,
    Trash2,
    AlertTriangle,
    AlertCircle,
    Download,
    Wallet,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { safeFormatDate, safeGetTime } from '../utils/date';
import { PROJECT_TYPE_LABELS } from './Packages';
import { ExportModal } from '../components/common/ExportModal';

export const Projects = () => {
    const { activeRole } = useAuth();
    const [projects, setProjects] = useState([]);
    const [clients, setClients] = useState([]);
    const [packages, setPackages] = useState([]);
    const [addons, setAddons] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('wedding');
    const [selectedAddonIds, setSelectedAddonIds] = useState(new Set());
    const [showAddonsSelector, setShowAddonsSelector] = useState(false);
    const searchParams = useSearchParams();
    const [loading, setLoading] = useState(true);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [sortBy, setSortBy] = useState('newest');

    // Collapsible Rows State
    const [expandedRows, setExpandedRows] = useState(new Set());

    const canManageProjects = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const isFinancialRole = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);

    // Create Project Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        clientId: '',
        name: '',
        projectType: 'wedding',
        packageId: '',
        packageName: '',
        quotedAmount: 150000,
        status: 'confirmed',
        bookingDate: safeFormatDate(new Date(), 'yyyy-MM-dd'),
        notes: '',
        events: [
            {
                eventType: 'Wedding Ceremony & Reception',
                eventDate: safeFormatDate(new Date(), 'yyyy-MM-dd'),
                startTime: '09:00 AM',
                endTime: '09:00 PM',
                venueName: '',
                venueAddress: '',
                contactName: '',
                contactPhone: '',
            },
        ],
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    // Edit Project State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [editFormData, setEditFormData] = useState({
        name: '',
        projectType: 'wedding',
        quotedAmount: '',
        status: 'enquiry',
        bookingDate: '',
        notes: '',
    });
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState(null);

    // Delete Confirmation Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [projectToDelete, setProjectToDelete] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const fetchProjects = async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await api.get(`/projects?search=${encodeURIComponent(search)}&status=${statusFilter}`);
            setProjects(res.data || []);
        } catch (err) {
            console.error('Failed to load projects:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    const fetchClients = async () => {
        try {
            const res = await api.get('/clients?status=active');
            setClients(res.data || []);
            if (res.data && res.data.length > 0 && !formData.clientId) {
                setFormData((prev) => ({ ...prev, clientId: res.data[0].id }));
            }
        } catch (err) {
            console.error('Failed to load clients for select:', err);
        }
    };

    const fetchAddons = async () => {
        try {
            const res = await api.get('/packages/addons');
            setAddons(res?.filter((a) => a.isActive) || []);
        } catch (err) {
            console.error('Failed to load studio add-ons:', err);
        }
    };

    const fetchPackages = async () => {
        try {
            const res = await api.get('/packages?isActive=true');
            setPackages(res || []);
            const preselectedPkgId = searchParams?.get('packageId');

            if (preselectedPkgId && res && res.length > 0) {
                const matched = res.find((p) => p.id === preselectedPkgId);
                if (matched) {
                    setFormData((prev) => ({
                        ...prev,
                        packageId: matched.id,
                        packageName: matched.name,
                        projectType: matched.projectType || prev.projectType,
                        quotedAmount: matched.price || prev.quotedAmount,
                    }));
                    setIsModalOpen(true);
                }
            }
        } catch (err) {
            console.error('Failed to load studio packages:', err);
        }
    };

    useEffect(() => {
        if (canManageProjects) {
            fetchClients();
            fetchPackages();
        }
    }, [canManageProjects]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchProjects();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter]);

    // Client-side filtering and sorting for rich UX
    const filteredProjects = useMemo(() => {
        let list = [...projects];

        if (typeFilter !== 'all') {
            list = list.filter((p) => p.projectType === typeFilter);
        }

        if (categoryFilter === 'shared') {
            list = list.filter((p) => p.isShared || p.client?.clientType === 'shared_resource');
        } else if (categoryFilter === 'direct') {
            list = list.filter((p) => !p.isShared && p.client?.clientType !== 'shared_resource');
        }

        list.sort((a, b) => {
            if (sortBy === 'newest') return safeGetTime(b.createdAt) - safeGetTime(a.createdAt);
            if (sortBy === 'oldest') return safeGetTime(a.createdAt) - safeGetTime(b.createdAt);
            if (sortBy === 'amount_high') return Number(b.quotedAmount) - Number(a.quotedAmount);
            if (sortBy === 'amount_low') return Number(a.quotedAmount) - Number(b.quotedAmount);
            if (sortBy === 'events_count') return (b.projectEvents?.length || 0) - (a.projectEvents?.length || 0);
            return 0;
        });

        return list;
    }, [projects, typeFilter, sortBy]);

    // Expand / Collapse Handlers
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
        setExpandedRows(new Set(filteredProjects.map((p) => p.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setTypeFilter('all');
        setCategoryFilter('all');
        setSortBy('newest');
    };

    const handleAddEventField = () => {
        setFormData({
            ...formData,
            events: [
                ...formData.events,
                {
                    eventType: 'Sangeet / Pre-Wedding',
                    eventDate: safeFormatDate(new Date(), 'yyyy-MM-dd'),
                    startTime: '05:00 PM',
                    endTime: '11:00 PM',
                    venueName: '',
                    venueAddress: '',
                    contactName: '',
                    contactPhone: '',
                },
            ],
        });
    };

    const recalculateQuote = (basePrice, addonIds) => {
        const addonsSum = Array.from(addonIds || []).reduce((sum, id) => {
            const item = addons.find((a) => a.id === id);
            return sum + (item && !item.isCustomQuote ? Number(item.price || 0) : 0);
        }, 0);
        return Number(basePrice || 0) + addonsSum;
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const payload = {
                ...formData,
                packageId: formData.packageId || undefined,
                notes: (() => {
                    let enrichedNotes = formData.notes || '';
                    if (selectedAddonIds && selectedAddonIds.size > 0) {
                        const selectedList = Array.from(selectedAddonIds)
                            .map((id) => {
                                const a = addons.find((x) => x.id === id);
                                if (!a) return null;
                                return a.isCustomQuote
                                    ? `${a.name} (Custom Quote)`
                                    : `${a.name} (+₹${Number(a.price).toLocaleString('en-IN')}${a.unit ? ' ' + a.unit : ''})`;
                            })
                            .filter(Boolean);
                        const addonsNote = `\n\n[Selected Add-on Services]:\n` + selectedList.map((item) => `• ${item}`).join('\n');
                        enrichedNotes = enrichedNotes ? `${enrichedNotes}\n${addonsNote}` : addonsNote.trim();
                    }
                    return enrichedNotes;
                })(),
            };
            await api.post('/projects', payload);
            setIsModalOpen(false);
            fetchProjects();
        } catch (err) {
            setError(err.message || 'Failed to create project');
        } finally {
            setSubmitting(false);
        }
    };

    const handleOpenEdit = (project) => {
        setEditingProject(project);
        setEditFormData({
            name: project.name || '',
            projectType: project.projectType || 'wedding',
            quotedAmount: project.quotedAmount ? String(project.quotedAmount) : '',
            status: project.status || 'enquiry',
            bookingDate: project.bookingDate ? safeFormatDate(project.bookingDate, 'yyyy-MM-dd', '') : '',
            notes: project.notes || '',
        });
        setEditError(null);
        setIsEditModalOpen(true);
    };

    const handleUpdateProject = async (e) => {
        e.preventDefault();
        if (!editingProject) return;

        const updatedFields = {
            name: editFormData.name,
            projectType: editFormData.projectType,
            quotedAmount: editFormData.quotedAmount ? Number(editFormData.quotedAmount) : 0,
            status: editFormData.status,
            bookingDate: editFormData.bookingDate || null,
            notes: editFormData.notes || null,
        };

        const targetId = editingProject.id;
        const backupProject = editingProject;

        // 1. Instant Optimistic UI update: update state and close modal in 0ms
        setProjects((prev) =>
            prev.map((p) => (p.id === targetId ? { ...p, ...updatedFields } : p))
        );
        setIsEditModalOpen(false);
        setEditingProject(null);

        // 2. Persist to MySQL database immediately in background
        try {
            const serverProject = await api.put(`/projects/${targetId}`, updatedFields);
            if (serverProject?.id) {
                setProjects((prev) =>
                    prev.map((p) => (p.id === targetId ? { ...p, ...serverProject } : p))
                );
            }
            // Silent sync in background without showing full-page spinner
            fetchProjects(true);
        } catch (err) {
            console.error('Failed to update project:', err);
            // Revert state if error occurred
            setProjects((prev) =>
                prev.map((p) => (p.id === targetId ? backupProject : p))
            );
            alert(err.message || 'Failed to update project in database');
        }
    };

    const handleOpenDelete = (project) => {
        setProjectToDelete(project);
        setDeleteError(null);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!projectToDelete) return;
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/projects/${projectToDelete.id}`);
            // Optimistically remove project from UI state immediately
            setProjects((prev) => prev.filter((p) => p.id !== projectToDelete.id));
            setIsDeleteModalOpen(false);
            setProjectToDelete(null);
            fetchProjects();
        } catch (err) {
            setDeleteError(err.message || 'Failed to delete project');
        } finally {
            setDeleteSubmitting(false);
        }
    };

    const getStatusVariant = (status) => {
        switch (status) {
            case 'completed':
            case 'final_delivered':
                return 'success';
            case 'in_progress':
            case 'scheduled':
                return 'warning';
            case 'editing':
            case 'selection_pending':
                return 'purple';
            case 'cancelled':
                return 'danger';
            case 'confirmed':
                return 'indigo';
            default:
                return 'neutral';
        }
    };

    return (
        <div className="space-y-6">
            {/* Title & Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Projects & Shoots</h1>
                    <p className="text-sm text-slate-400">
                        {canManageProjects
                            ? 'Lifecycle tracking from booking quotation to multi-event shoot days and delivery.'
                            : 'View your photoshoot assignments, venue schedules, and delivery links.'}
                    </p>
                </div>

                {canManageProjects ? (
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setIsExportModalOpen(true)}
                            className="px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                        >
                            <Download className="w-4 h-4 text-indigo-400" />
                            <span>Export Shoots (CSV)</span>
                        </button>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="px-4 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            Create New Project
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                        <Lock className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Photographer View (Photoshoots & Delivery)</span>
                    </div>
                )}
            </div>

            {/* Filter & Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search projects by name, code, or client..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Statuses</option>
                        <option value="enquiry">Enquiry</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="in_progress">In Progress</option>
                        <option value="editing">Editing</option>
                        <option value="selection_pending">Selection Pending</option>
                        <option value="final_delivered">Final Delivered</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>

                    {/* Category Filter: Direct vs Shared */}
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer font-medium"
                    >
                        <option value="all">All Projects</option>
                        <option value="direct">Direct Studio Projects</option>
                        <option value="shared">Shared Resource Projects</option>
                    </select>

                    {/* Project Type Filter */}
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Shoot Types</option>
                        <option value="wedding">Wedding</option>
                        <option value="engagement">Engagement</option>
                        <option value="pre_wedding">Pre-Wedding</option>
                        <option value="portrait">Portrait</option>
                        <option value="corporate">Corporate</option>
                        <option value="maternity">Maternity</option>
                        <option value="other">Other</option>
                    </select>

                    {/* Sort By */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="newest">Sort: Newest First</option>
                        <option value="oldest">Sort: Oldest First</option>
                        <option value="amount_high">Sort: Quoted (High → Low)</option>
                        <option value="amount_low">Sort: Quoted (Low → High)</option>
                        <option value="events_count">Sort: Most Shoot Events</option>
                    </select>
                </div>

                {/* Sub-toolbar: Active Count & Expand/Collapse All */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredProjects.length}</strong> project{filteredProjects.length === 1 ? '' : 's'}
                        </span>
                        {(search || statusFilter !== 'all' || typeFilter !== 'all' || categoryFilter !== 'all' || sortBy !== 'newest') && (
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

            {/* Projects Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredProjects.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <FolderKanban className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No projects found matching criteria.</p>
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
                                    <th className="px-4 py-3.5">Code</th>
                                    <th className="px-4 py-3.5">Project & Client</th>
                                    <th className="px-4 py-3.5">Type & Package</th>
                                    <th className="px-4 py-3.5 text-center">Shoot Events</th>
                                    {isFinancialRole && <th className="px-4 py-3.5">Quoted Amount</th>}
                                    <th className="px-4 py-3.5">Status</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredProjects.map((proj) => {
                                    const isExpanded = expandedRows.has(proj.id);
                                    const eventsCount = proj.projectEvents?.length || 0;

                                    return (
                                        <React.Fragment key={proj.id}>
                                            <tr
                                                onClick={() => toggleRow(proj.id)}
                                                className={`transition-colors cursor-pointer group ${
                                                    isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                }`}
                                            >
                                                {/* Chevron expand */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand row"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Project Code */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-500/20">
                                                        {proj.projectCode}
                                                    </span>
                                                </td>

                                                {/* Project Name & Client */}
                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors flex items-center gap-2 flex-wrap">
                                                        <span>{proj.name}</span>
                                                        {(proj.isShared || proj.client?.clientType === 'shared_resource') && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                                                                Shared Project
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-1.5 flex-wrap">
                                                        <span>Client: <span className="text-slate-700 dark:text-slate-300 font-medium">{proj.client?.name}</span></span>
                                                        {proj.client?.clientType === 'shared_resource' ? (
                                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                                                                Shared Resource Client
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                                                                Direct Client
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Type & Package */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <div className="capitalize text-slate-700 dark:text-slate-200 font-medium">
                                                        {PROJECT_TYPE_LABELS[proj.projectType] || proj.projectType?.replace('_', ' ')}
                                                    </div>
                                                    <div className="text-[11px] text-indigo-600 dark:text-indigo-400/90 truncate max-w-[180px]">
                                                        <span className="flex items-center gap-1">
                                                            <Package className="w-3 h-3 text-indigo-500 shrink-0" />
                                                            <span className="truncate">{proj.packageName || 'Custom Package'}</span>
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Shoot Events Count */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                                                        <Calendar className="w-3 h-3 text-indigo-400" />
                                                        {eventsCount} Event{eventsCount === 1 ? '' : 's'}
                                                    </span>
                                                </td>

                                                {/* Quoted Amount */}
                                                {isFinancialRole && (
                                                    <td className="px-4 py-4 whitespace-nowrap font-bold text-slate-900 dark:text-white">
                                                        ₹{Number(proj.quotedAmount).toLocaleString('en-IN')}
                                                    </td>
                                                )}

                                                {/* Status Badge */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <Badge variant={getStatusVariant(proj.status)} size="sm">
                                                        {proj.status.replace('_', ' ')}
                                                    </Badge>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            title="Edit Project"
                                                            onClick={() => handleOpenEdit(proj)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition cursor-pointer"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Delete Project"
                                                            onClick={() => handleOpenDelete(proj)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 transition cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        <Link
                                                            href={`/projects/${proj.id}/financials`}
                                                            title="Event Expenses & Financial Summary"
                                                            className="p-1.5 rounded-lg text-emerald-500 hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800 transition"
                                                        >
                                                            <Wallet className="w-3.5 h-3.5" />
                                                        </Link>
                                                        <Link
                                                            href={`/projects/${proj.id}`}
                                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 transition-all inline-flex items-center gap-1 shadow-sm"
                                                        >
                                                            <span>Manage</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={isFinancialRole ? 8 : 7} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Top Sub-Header */}
                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                                                                <div className="flex flex-wrap items-center gap-3 text-xs">
                                                                    <span className="font-semibold text-slate-900 dark:text-white">
                                                                        Project Details & Event Roster
                                                                    </span>
                                                                    {proj.bookingDate && (
                                                                        <span className="text-slate-500 dark:text-slate-400">
                                                                            Booked On:{' '}
                                                                            <strong className="text-slate-700 dark:text-slate-300">
                                                                                {safeFormatDate(proj.bookingDate, 'dd MMM yyyy')}
                                                                            </strong>
                                                                        </span>
                                                                    )}
                                                                    {proj.client?.phone && (
                                                                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                                                                            <Phone className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                                                                            {proj.client.phone}
                                                                        </span>
                                                                    )}
                                                                    {proj.client?.email && (
                                                                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                                                                            <Mail className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                                                                            {proj.client.email}
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenEdit(proj)}
                                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all inline-flex items-center gap-1 cursor-pointer"
                                                                    >
                                                                        <Edit className="w-3 h-3 text-indigo-400" />
                                                                        <span>Edit Project</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenDelete(proj)}
                                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 transition-all inline-flex items-center gap-1 cursor-pointer"
                                                                    >
                                                                        <Trash2 className="w-3 h-3" />
                                                                        <span>Delete</span>
                                                                    </button>
                                                                    <Link
                                                                        href={`/projects/${proj.id}/financials`}
                                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-all inline-flex items-center gap-1"
                                                                    >
                                                                        <Wallet className="w-3 h-3" />
                                                                        <span>Expenses & Profit</span>
                                                                    </Link>
                                                                    <Link
                                                                        href={`/projects/${proj.id}`}
                                                                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1"
                                                                    >
                                                                        Open Full Workspace →
                                                                    </Link>
                                                                </div>
                                                            </div>

                                                            {/* Shoot Events Table */}
                                                            <div>
                                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 flex items-center gap-1.5">
                                                                    <Calendar className="w-3.5 h-3.5" />
                                                                    Scheduled Shoot Days ({eventsCount})
                                                                </h4>

                                                                {eventsCount === 0 ? (
                                                                    <p className="text-xs text-slate-500 italic py-2">
                                                                        No shoot events scheduled yet. Click "Manage" to configure dates.
                                                                    </p>
                                                                ) : (
                                                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Event Type</th>
                                                                                    <th className="px-3.5 py-2">Date & Timing</th>
                                                                                    <th className="px-3.5 py-2">Venue & Address</th>
                                                                                    <th className="px-3.5 py-2 text-center">Crew Assigned</th>
                                                                                    <th className="px-3.5 py-2 text-center">Galleries</th>
                                                                                    <th className="px-3.5 py-2 text-right">Status</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                                {proj.projectEvents.map((evt) => (
                                                                                    <tr key={evt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                                                            {evt.eventType}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                                                                                            <span className="text-indigo-600 dark:text-indigo-300 font-medium">
                                                                                                {safeFormatDate(evt.eventDate, 'dd MMM yyyy')}
                                                                                            </span>
                                                                                            {evt.startTime && (
                                                                                                <span className="text-slate-500 dark:text-slate-400 text-[11px] ml-1">
                                                                                                    • {evt.startTime}
                                                                                                </span>
                                                                                            )}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 max-w-[200px] truncate">
                                                                                            {evt.venueName ? (
                                                                                                <div className="flex items-center gap-1">
                                                                                                    <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                                                                                                    <span className="truncate">{evt.venueName}</span>
                                                                                                </div>
                                                                                            ) : (
                                                                                                <span className="text-slate-500 italic">Venue TBD</span>
                                                                                            )}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-center">
                                                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                                                                                                <Users className="w-3 h-3 text-slate-400" />
                                                                                                {evt.projectTeam?.length || 0}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-center">
                                                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-400">
                                                                                                <Camera className="w-3 h-3 text-purple-400" />
                                                                                                {evt.projectLinks?.length || 0}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right">
                                                                                            <Badge
                                                                                                variant={
                                                                                                    evt.status === 'completed'
                                                                                                        ? 'success'
                                                                                                        : evt.status === 'in_progress'
                                                                                                        ? 'warning'
                                                                                                        : 'info'
                                                                                                }
                                                                                                size="sm"
                                                                                            >
                                                                                                {evt.status}
                                                                                            </Badge>
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Project Notes & Deliverables Footer */}
                                                            {(proj.notes || proj.package?.deliverables) && (
                                                                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 shadow-sm space-y-1.5">
                                                                    {proj.package?.deliverables && (
                                                                        <div className="flex items-start gap-1.5">
                                                                            <Package className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                                                                            <div>
                                                                                <strong className="text-indigo-700 dark:text-indigo-300 font-semibold">
                                                                                    Package Deliverables ({proj.packageName}):{' '}
                                                                                </strong>
                                                                                <span>{proj.package.deliverables}</span>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    {proj.notes && (
                                                                        <div>
                                                                            <strong className="text-slate-900 dark:text-slate-200">Production Notes: </strong>
                                                                            {proj.notes}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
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

            {/* Create Project Modal (Owner / Admin / Manager only) */}
            {canManageProjects && (
                <Modal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    title="Create New Shoot Project"
                    subtitle="Configure package details, quoted pricing, and multi-event shoot schedule."
                    maxWidth="xl"
                >
                    <form onSubmit={handleCreate} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                                {error}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Client *</label>
                                <select
                                    required
                                    value={formData.clientId}
                                    onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    {clients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} ({c.clientCode}) {c.clientType === 'shared_resource' ? '• [Shared Resource Client]' : '• [Direct Client]'}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Project / Wedding Title *</label>
                                <input
                                    required
                                    placeholder="e.g. Ananya & Rahul Heritage Wedding"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                                                {/* Studio Photography Package & Add-ons Selector */}
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <Package className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                    Photography Package & Pricing (20 Categories)
                                </label>
                                <Link
                                    href="/packages"
                                    target="_blank"
                                    className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium"
                                >
                                    <Plus className="w-3 h-3" /> Manage Studio Packages & Add-ons
                                </Link>
                            </div>

                            {/* Category filter & Tier selector */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Photography Category (20 Types)
                                    </label>
                                    <select
                                        value={selectedCategory}
                                        onChange={(e) => {
                                            const cat = e.target.value;
                                            setSelectedCategory(cat);
                                            const matching = packages.filter((p) => p.projectType === cat);
                                            if (matching.length > 0) {
                                                const first = matching[0];
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    packageId: first.id,
                                                    packageName: first.name,
                                                    projectType: first.projectType,
                                                    quotedAmount: recalculateQuote(first.price, selectedAddonIds),
                                                }));
                                            }
                                        }}
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="all">-- All Categories --</option>
                                        {Object.entries(PROJECT_TYPE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Select Package Tier *
                                    </label>
                                    <select
                                        value={formData.packageId || ''}
                                        onChange={(e) => {
                                            const selectedId = e.target.value;
                                            if (!selectedId) {
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    packageId: '',
                                                    packageName: '',
                                                }));
                                                return;
                                            }
                                            const pkg = packages.find((p) => p.id === selectedId);
                                            if (pkg) {
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    packageId: pkg.id,
                                                    packageName: pkg.name,
                                                    projectType: pkg.projectType || prev.projectType,
                                                    quotedAmount: recalculateQuote(pkg.price, selectedAddonIds),
                                                }));
                                                if (pkg.projectType) {
                                                    setSelectedCategory(pkg.projectType);
                                                }
                                            }
                                        }}
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- No Studio Package (Custom Quote / Manual Entry) --</option>
                                        {(selectedCategory === 'all'
                                            ? packages
                                            : packages.filter((p) => p.projectType === selectedCategory)
                                        ).map((pkg) => (
                                            <option key={pkg.id} value={pkg.id}>
                                                {pkg.name} — ₹{Number(pkg.price).toLocaleString('en-IN')} ({pkg.durationDays} Day{pkg.durationDays > 1 ? 's' : ''})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Package Inclusions card */}
                            {formData.packageId && (() => {
                                const sel = packages.find((p) => p.id === formData.packageId);
                                if (!sel) return null;
                                return (
                                    <div className="p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/40 text-xs space-y-1">
                                        <div className="flex items-center justify-between font-bold text-indigo-900 dark:text-indigo-300">
                                            <span className="flex items-center gap-1">
                                                <Package className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                                {sel.name}
                                            </span>
                                            <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/50 px-2 py-0.5 rounded-md">
                                                Base: ₹{Number(sel.price).toLocaleString('en-IN')} • {sel.durationDays} Day{sel.durationDays > 1 ? 's' : ''}
                                            </span>
                                        </div>
                                        {sel.deliverables && (
                                            <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed">
                                                <strong>Included Services: </strong>{sel.deliverables}
                                            </p>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Additional Services & Add-Ons Selector */}
                            {addons.length > 0 && (
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                            Additional Services & Add-Ons ({addons.length} Available)
                                        </span>
                                        <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                            {selectedAddonIds.size} Selected
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
                                        {addons.map((addon) => {
                                            const isSelected = selectedAddonIds.has(addon.id);
                                            return (
                                                <label
                                                    key={addon.id}
                                                    className={`flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                                                        isSelected
                                                            ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-600 text-indigo-900 dark:text-indigo-100'
                                                            : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={(e) => {
                                                            const next = new Set(selectedAddonIds);
                                                            if (e.target.checked) {
                                                                next.add(addon.id);
                                                            } else {
                                                                next.delete(addon.id);
                                                            }
                                                            setSelectedAddonIds(next);
                                                            const selPkg = packages.find((p) => p.id === formData.packageId);
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                quotedAmount: recalculateQuote(selPkg ? selPkg.price : 0, next),
                                                            }));
                                                        }}
                                                        className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 mt-0.5"
                                                    />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-1">
                                                            <span className="font-semibold truncate">{addon.name}</span>
                                                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                                                                {addon.isCustomQuote ? 'Custom' : `+₹${Number(addon.price).toLocaleString('en-IN')}`}
                                                            </span>
                                                        </div>
                                                        <span className="text-[10px] text-slate-400 line-clamp-1">{addon.category} {addon.unit && `• ${addon.unit}`}</span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Project Type</label>
                                <select
                                    value={formData.projectType}
                                    onChange={(e) => setFormData({ ...formData, projectType: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="wedding">Wedding</option>
                                    <option value="engagement">Engagement</option>
                                    <option value="pre_wedding">Pre-Wedding Session</option>
                                    <option value="portrait">Editorial Portrait</option>
                                    <option value="corporate">Corporate Event</option>
                                    <option value="maternity">Maternity & Baby</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Package Name</label>
                                <input
                                    placeholder="e.g. Royal Gold 3-Day"
                                    value={formData.packageName}
                                    onChange={(e) => setFormData({ ...formData, packageName: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Quoted Price (₹) *</label>
                                <input
                                    type="number"
                                    required
                                    min={0}
                                    value={formData.quotedAmount}
                                    onChange={(e) =>
                                        setFormData({ ...formData, quotedAmount: parseFloat(e.target.value) || 0 })
                                    }
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        {/* Events Schedule Builder */}
                        <div className="pt-2 border-t border-slate-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                                    Scheduled Shoot Events
                                </span>
                                <button
                                    type="button"
                                    onClick={handleAddEventField}
                                    className="text-xs text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Another Event
                                </button>
                            </div>

                            {formData.events.map((evt, idx) => (
                                <div key={idx} className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3">
                                    <div className="grid grid-cols-3 gap-2">
                                        <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">Event Type *</label>
                                            <input
                                                required
                                                placeholder="e.g. Sangeet / Muhurtham"
                                                value={evt.eventType}
                                                onChange={(e) => {
                                                    const updated = [...formData.events];
                                                    updated[idx].eventType = e.target.value;
                                                    setFormData({ ...formData, events: updated });
                                                }}
                                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">Date *</label>
                                            <input
                                                type="date"
                                                required
                                                value={evt.eventDate}
                                                onChange={(e) => {
                                                    const updated = [...formData.events];
                                                    updated[idx].eventDate = e.target.value;
                                                    setFormData({ ...formData, events: updated });
                                                }}
                                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">Venue Name</label>
                                            <input
                                                placeholder="e.g. The Leela Palace"
                                                value={evt.venueName}
                                                onChange={(e) => {
                                                    const updated = [...formData.events];
                                                    updated[idx].venueName = e.target.value;
                                                    setFormData({ ...formData, events: updated });
                                                }}
                                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20"
                            >
                                {submitting ? 'Creating...' : 'Save & Schedule Project'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* EDIT PROJECT MODAL */}
            {isEditModalOpen && (
                <Modal
                    isOpen={isEditModalOpen}
                    onClose={() => {
                        setIsEditModalOpen(false);
                        setEditingProject(null);
                    }}
                    title="Edit Shoot Project"
                    subtitle={`Update details and commercial parameters for "${editingProject?.name || 'Project'}".`}
                >
                    <form onSubmit={handleUpdateProject} className="space-y-4">
                        {editError && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                                {editError}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Project / Shoot Title *
                            </label>
                            <input
                                required
                                value={editFormData.name}
                                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Genre / Project Type
                                </label>
                                <select
                                    value={editFormData.projectType}
                                    onChange={(e) => setEditFormData({ ...editFormData, projectType: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="wedding">Wedding</option>
                                    <option value="engagement">Pre-Wedding / Engagement</option>
                                    <option value="portrait">Editorial Portrait</option>
                                    <option value="corporate">Corporate / Commercial</option>
                                    <option value="fashion">Fashion & Lookbook</option>
                                    <option value="maternity">Maternity & Newborn</option>
                                    <option value="other">Other Production</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Project Lifecycle Status
                                </label>
                                <select
                                    value={editFormData.status}
                                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="enquiry">Enquiry / Lead</option>
                                    <option value="quoted">Proposal Quoted</option>
                                    <option value="confirmed">Booking Confirmed</option>
                                    <option value="scheduled">Shoots Scheduled</option>
                                    <option value="in_progress">In Production</option>
                                    <option value="editing">Post-Production / Editing</option>
                                    <option value="selection_pending">Client Selection Pending</option>
                                    <option value="final_delivered">Final Assets Delivered</option>
                                    <option value="completed">Completed & Settled</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Quoted Package Amount (₹)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={editFormData.quotedAmount}
                                    onChange={(e) => setEditFormData({ ...editFormData, quotedAmount: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Primary Booking Date
                                </label>
                                <input
                                    type="date"
                                    value={editFormData.bookingDate}
                                    onChange={(e) => setEditFormData({ ...editFormData, bookingDate: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Production Notes & Special Instructions
                            </label>
                            <textarea
                                rows={3}
                                value={editFormData.notes}
                                onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setEditingProject(null);
                                }}
                                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={editSubmitting}
                                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20 cursor-pointer"
                            >
                                {editSubmitting ? 'Saving Changes...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Custom In-App Delete Confirmation Modal Popup */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => {
                    if (!deleteSubmitting) {
                        setIsDeleteModalOpen(false);
                        setProjectToDelete(null);
                        setDeleteError(null);
                    }
                }}
                title="Delete Shoot Project"
                subtitle="Permanent Database Removal"
                maxWidth="sm"
            >
                <div className="space-y-4">
                    <div className="flex items-start gap-3.5">
                        <div className="p-2.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 shrink-0 mt-0.5">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-white">
                                Permanently delete project{' '}
                                <span className="text-rose-400 font-bold">"{projectToDelete?.name}"</span>?
                            </p>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                This will physically delete the project, associated shoot events, crew assignments, equipment allocations, and invoices directly from the database.
                            </p>
                        </div>
                    </div>

                    {deleteError && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{deleteError}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                        <button
                            type="button"
                            disabled={deleteSubmitting}
                            onClick={() => {
                                setIsDeleteModalOpen(false);
                                setProjectToDelete(null);
                                setDeleteError(null);
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deleteSubmitting}
                            onClick={handleConfirmDelete}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-all flex items-center gap-2 shadow-lg shadow-rose-600/25 cursor-pointer disabled:opacity-50"
                        >
                            {deleteSubmitting ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>Deleting...</span>
                                </>
                            ) : (
                                <>
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete Permanently</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Studio Export Modal */}
            <ExportModal
                isOpen={isExportModalOpen}
                onClose={() => setIsExportModalOpen(false)}
                defaultType="shoots"
            />
        </div>
    );
};
