'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import {
    Users,
    Plus,
    Search,
    Phone,
    Mail,
    MapPin,
    ExternalLink,
    ChevronDown,
    ChevronRight,
    RotateCcw,
    Receipt,
    FolderKanban,
    MessageCircle,
    Calendar,
    Handshake,
    Edit,
    Trash2,
    AlertTriangle,
    AlertCircle,
    Download,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { PhoneInput } from '../components/common/PhoneInput';
import { validateEmail, validatePhone } from '../utils/validation';
import Link from 'next/link';
import { safeFormatDate, safeGetTime } from '../utils/date';
import { ExportModal } from '../components/common/ExportModal';

export const Clients = () => {
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('active');
    const [clientTypeFilter, setClientTypeFilter] = useState('all');
    const [balanceFilter, setBalanceFilter] = useState('all');
    const [channelFilter, setChannelFilter] = useState('all');
    const [sortBy, setSortBy] = useState('newest');
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);

    // Collapsible Rows State
    const [expandedRows, setExpandedRows] = useState(new Set());

    // Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formData, setFormData] = useState({
        name: '',
        clientCode: '',
        phone: '',
        email: '',
        address: '',
        gstNumber: '',
        preferredContact: 'phone',
        clientType: 'direct',
        notes: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    // Edit Client State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingClient, setEditingClient] = useState(null);
    const [editFormData, setEditFormData] = useState({
        name: '',
        clientCode: '',
        phone: '',
        email: '',
        address: '',
        gstNumber: '',
        preferredContact: 'phone',
        clientType: 'direct',
        notes: '',
        status: 'active',
    });
    const [editFieldErrors, setEditFieldErrors] = useState({});
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState(null);

    // Delete Confirmation Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [clientToDelete, setClientToDelete] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const fetchClients = async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const queryParams = new URLSearchParams({
                search: search || '',
                status: statusFilter,
                ...(clientTypeFilter !== 'all' ? { clientType: clientTypeFilter } : {}),
            });
            const res = await api.get(`/clients?${queryParams.toString()}`);
            setClients(res.data || []);
        } catch (err) {
            console.error('Failed to load clients:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchClients();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter, clientTypeFilter]);

    // Client-side filtering and sorting
    const filteredClients = useMemo(() => {
        let list = [...clients];

        if (clientTypeFilter !== 'all') {
            list = list.filter((c) => (c.clientType || 'direct') === clientTypeFilter);
        }

        if (balanceFilter === 'with_balance') {
            list = list.filter((c) => (c.metrics?.outstandingBalance || 0) > 0);
        } else if (balanceFilter === 'settled') {
            list = list.filter((c) => (c.metrics?.outstandingBalance || 0) <= 0);
        }

        if (channelFilter !== 'all') {
            list = list.filter((c) => c.preferredContact === channelFilter);
        }

        list.sort((a, b) => {
            if (sortBy === 'newest') return safeGetTime(b.createdAt) - safeGetTime(a.createdAt);
            if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
            if (sortBy === 'balance_high') return (b.metrics?.outstandingBalance || 0) - (a.metrics?.outstandingBalance || 0);
            if (sortBy === 'balance_low') return (a.metrics?.outstandingBalance || 0) - (b.metrics?.outstandingBalance || 0);
            if (sortBy === 'projects_count') return (b.metrics?.totalProjects || 0) - (a.metrics?.totalProjects || 0);
            return 0;
        });

        return list;
    }, [clients, clientTypeFilter, balanceFilter, channelFilter, sortBy]);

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
        setExpandedRows(new Set(filteredClients.map((c) => c.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('active');
        setClientTypeFilter('all');
        setBalanceFilter('all');
        setChannelFilter('all');
        setSortBy('newest');
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setError(null);

        const errors = {};
        if (!formData.name || formData.name.trim().length < 2) {
            errors.name = 'Client full name is required (minimum 2 characters).';
        }

        const isPhoneRequired = formData.preferredContact === 'phone' || formData.preferredContact === 'whatsapp';
        const phoneErr = validatePhone(formData.phone, {
            required: isPhoneRequired,
            fieldName: 'Phone number',
        });
        if (phoneErr) errors.phone = phoneErr;

        const isEmailRequired = formData.preferredContact === 'email';
        const emailErr = validateEmail(formData.email, {
            required: isEmailRequired,
            fieldName: 'Email address',
        });
        if (emailErr) errors.email = emailErr;

        if (!formData.phone?.trim() && !formData.email?.trim()) {
            errors.phone = 'Please provide at least a phone number or email address.';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setFieldErrors({});
        setSubmitting(true);
        try {
            await api.post('/clients', formData);
            setIsModalOpen(false);
            setFormData({
                name: '',
                clientCode: '',
                phone: '',
                email: '',
                address: '',
                preferredContact: 'phone',
                notes: '',
            });
            fetchClients();
        } catch (err) {
            setError(err.message || 'Failed to create client');
        } finally {
            setSubmitting(false);
        }
    };

    const handleOpenEdit = (client) => {
        setEditingClient(client);
        setEditFormData({
            name: client.name || '',
            clientCode: client.clientCode || '',
            phone: client.phone || '',
            email: client.email || '',
            address: client.address || '',
            gstNumber: client.gstNumber || '',
            preferredContact: client.preferredContact || 'phone',
            clientType: client.clientType || 'direct',
            notes: client.notes || '',
            status: client.status || 'active',
        });
        setEditFieldErrors({});
        setEditError(null);
        setIsEditModalOpen(true);
    };

    const handleUpdateClient = async (e) => {
        e.preventDefault();
        if (!editingClient) return;

        setEditError(null);
        const errors = {};
        if (!editFormData.name || editFormData.name.trim().length < 2) {
            errors.name = 'Client full name is required (minimum 2 characters).';
        }

        const isPhoneRequired = editFormData.preferredContact === 'phone' || editFormData.preferredContact === 'whatsapp';
        const phoneErr = validatePhone(editFormData.phone, {
            required: isPhoneRequired,
            fieldName: 'Phone number',
        });
        if (phoneErr) errors.phone = phoneErr;

        const isEmailRequired = editFormData.preferredContact === 'email';
        const emailErr = validateEmail(editFormData.email, {
            required: isEmailRequired,
            fieldName: 'Email address',
        });
        if (emailErr) errors.email = emailErr;

        if (!editFormData.phone?.trim() && !editFormData.email?.trim()) {
            errors.phone = 'Please provide at least a phone number or email address.';
        }

        if (Object.keys(errors).length > 0) {
            setEditFieldErrors(errors);
            return;
        }

        setEditFieldErrors({});
        const targetId = editingClient.id;
        const backupClient = editingClient;

        // Instant Optimistic UI update: close modal and update row in 0ms
        setClients((prev) =>
            prev.map((c) => (c.id === targetId ? { ...c, ...editFormData } : c))
        );
        setIsEditModalOpen(false);
        setEditingClient(null);

        // Persist to database immediately in background
        try {
            const serverClient = await api.put(`/clients/${targetId}`, editFormData);
            if (serverClient?.id) {
                setClients((prev) =>
                    prev.map((c) => (c.id === targetId ? { ...c, ...serverClient } : c))
                );
            }
            fetchClients(true);
        } catch (err) {
            console.error('Failed to update client:', err);
            setClients((prev) =>
                prev.map((c) => (c.id === targetId ? backupClient : c))
            );
            alert(err.message || 'Failed to update client profile in database');
        }
    };

    const handleOpenDelete = (client) => {
        setClientToDelete(client);
        setDeleteError(null);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!clientToDelete) return;
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/clients/${clientToDelete.id}`);
            // Optimistically remove client from UI state immediately
            setClients((prev) => prev.filter((c) => c.id !== clientToDelete.id));
            setIsDeleteModalOpen(false);
            setClientToDelete(null);
            fetchClients();
        } catch (err) {
            setDeleteError(err.message || 'Failed to delete client');
        } finally {
            setDeleteSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Page Title & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Clients Register</h1>
                    <p className="text-sm text-slate-400">
                        Manage client profiles, contact channels, shoot packages, and financial history.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setIsExportModalOpen(true)}
                        className="px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                    >
                        <Download className="w-4 h-4 text-indigo-400" />
                        <span>Export Clients (CSV)</span>
                    </button>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="px-4 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Add Client Profile
                    </button>
                </div>
            </div>

            {/* Filters & Search Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search by client name, code, phone, or email..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Client Type Filter */}
                    <select
                        value={clientTypeFilter}
                        onChange={(e) => setClientTypeFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer font-medium"
                    >
                        <option value="all">All Client Types</option>
                        <option value="direct">Direct Studio Clients</option>
                        <option value="shared_resource">Shared Resource Clients</option>
                    </select>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="active">Active Profiles</option>
                        <option value="archived">Archived Profiles</option>
                        <option value="all">All Statuses</option>
                    </select>

                    {/* Balance Filter */}
                    <select
                        value={balanceFilter}
                        onChange={(e) => setBalanceFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Balances</option>
                        <option value="with_balance">Outstanding Due (&gt; ₹0)</option>
                        <option value="settled">Settled / Fully Paid (₹0)</option>
                    </select>

                    {/* Sort By */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="newest">Sort: Newest First</option>
                        <option value="name_asc">Sort: Name (A → Z)</option>
                        <option value="balance_high">Sort: Balance (High → Low)</option>
                        <option value="balance_low">Sort: Balance (Low → High)</option>
                        <option value="projects_count">Sort: Most Projects</option>
                    </select>
                </div>

                {/* Sub-toolbar: Counts & Expand / Collapse */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredClients.length}</strong> client{filteredClients.length === 1 ? '' : 's'}
                        </span>
                        {(search || statusFilter !== 'active' || balanceFilter !== 'all' || sortBy !== 'newest') && (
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

            {/* Clients Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredClients.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <Users className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No client profiles found matching criteria.</p>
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
                                    <th className="px-4 py-3.5">Client Name</th>
                                    <th className="px-4 py-3.5">Contact Channels</th>
                                    <th className="px-4 py-3.5 text-center">Projects</th>
                                    <th className="px-4 py-3.5">Total Billed</th>
                                    <th className="px-4 py-3.5">Outstanding Due</th>
                                    <th className="px-4 py-3.5">Status</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredClients.map((c) => {
                                    const isExpanded = expandedRows.has(c.id);
                                    const projectsList = c.projects || [];
                                    const outstanding = c.metrics?.outstandingBalance || 0;
                                    const billed = c.metrics?.totalBilled || 0;

                                    return (
                                        <React.Fragment key={c.id}>
                                            <tr
                                                onClick={() => toggleRow(c.id)}
                                                className={`transition-colors cursor-pointer group ${isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                    }`}
                                            >
                                                {/* Chevron */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand client details"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Client Code */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-500/20">
                                                        {c.clientCode}
                                                    </span>
                                                </td>

                                                {/* Client Name & Address */}
                                                <td className="px-4 py-4">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                                                            {c.name}
                                                        </span>
                                                        {c.clientType === 'shared_resource' ? (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 whitespace-nowrap">
                                                                Shared Resource Client
                                                            </span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 whitespace-nowrap">
                                                                Direct Client
                                                            </span>
                                                        )}
                                                    </div>
                                                    {c.address && (
                                                        <div className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1 mt-0.5 truncate max-w-[200px]">
                                                            <MapPin className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                                                            <span className="truncate">{c.address}</span>
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Contact Channels */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <div className="space-y-0.5 text-xs">
                                                        {c.phone && (
                                                            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                                                <Phone className="w-3 h-3 text-slate-500" />
                                                                <span>{c.phone}</span>
                                                                <span className="text-[10px] text-slate-500 uppercase font-semibold">
                                                                    ({c.preferredContact})
                                                                </span>
                                                            </div>
                                                        )}
                                                        {c.email && (
                                                            <div className="flex items-center gap-1.5 text-slate-400 text-[11px] truncate max-w-[200px]">
                                                                <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                                                                <span className="truncate">{c.email}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Projects Count */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                                                        <FolderKanban className="w-3 h-3 text-indigo-400" />
                                                        {c.metrics?.totalProjects || projectsList.length}
                                                    </span>
                                                </td>

                                                {/* Total Billed */}
                                                <td className="px-4 py-4 whitespace-nowrap font-semibold text-sky-400">
                                                    ₹{Number(billed).toLocaleString('en-IN')}
                                                </td>

                                                {/* Outstanding Balance */}
                                                <td className="px-4 py-4 whitespace-nowrap font-bold">
                                                    <span className={outstanding > 0 ? 'text-indigo-400' : 'text-emerald-400'}>
                                                        ₹{Number(outstanding).toLocaleString('en-IN')}
                                                    </span>
                                                </td>

                                                {/* Status */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <Badge variant={c.status === 'active' ? 'success' : 'neutral'} size="sm">
                                                        {c.status}
                                                    </Badge>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            title="Edit Client"
                                                            onClick={() => handleOpenEdit(c)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition cursor-pointer"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Delete Client"
                                                            onClick={() => handleOpenDelete(c)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 transition cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        <Link
                                                            href={`/clients/${c.id}`}
                                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 transition-all inline-flex items-center gap-1 shadow-sm"
                                                        >
                                                            <span>Dossier</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={9} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Client Summary Ribbon */}
                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                                                                <div className="flex flex-wrap items-center gap-4 text-xs">
                                                                    <div className="flex items-center gap-1 text-slate-300">
                                                                        <Users className="w-3.5 h-3.5 text-indigo-400" />
                                                                        <span>Client Dossier: <strong className="text-white">{c.name}</strong></span>
                                                                    </div>
                                                                    {c.gstNumber && (
                                                                        <span className="text-slate-300">
                                                                            GSTIN: <strong className="text-indigo-300 font-mono">{c.gstNumber}</strong>
                                                                        </span>
                                                                    )}
                                                                    {c.phone && (
                                                                        <a
                                                                            href={`tel:${c.phone}`}
                                                                            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white inline-flex items-center gap-1 text-[11px]"
                                                                        >
                                                                            <Phone className="w-3 h-3 text-emerald-400" />
                                                                            Call
                                                                        </a>
                                                                    )}
                                                                    {c.phone && (
                                                                        <a
                                                                            href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}`}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 text-[11px]"
                                                                        >
                                                                            <MessageCircle className="w-3 h-3" />
                                                                            WhatsApp
                                                                        </a>
                                                                    )}
                                                                    {c.email && (
                                                                        <a
                                                                            href={`mailto:${c.email}`}
                                                                            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white inline-flex items-center gap-1 text-[11px]"
                                                                        >
                                                                            <Mail className="w-3 h-3 text-sky-400" />
                                                                            Email
                                                                        </a>
                                                                    )}
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenEdit(c)}
                                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all inline-flex items-center gap-1 cursor-pointer"
                                                                    >
                                                                        <Edit className="w-3 h-3 text-indigo-400" />
                                                                        <span>Edit Profile</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenDelete(c)}
                                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 transition-all inline-flex items-center gap-1 cursor-pointer"
                                                                    >
                                                                        <Trash2 className="w-3 h-3" />
                                                                        <span>Delete</span>
                                                                    </button>
                                                                    <Link
                                                                        href={`/clients/${c.id}`}
                                                                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1"
                                                                    >
                                                                        View 360° Financial History →
                                                                    </Link>
                                                                </div>
                                                            </div>

                                                            {/* Projects Portfolio Sub-Table */}
                                                            <div>
                                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 flex items-center gap-1.5">
                                                                    <FolderKanban className="w-3.5 h-3.5" />
                                                                    Associated Shoot Projects ({projectsList.length})
                                                                </h4>

                                                                {projectsList.length === 0 ? (
                                                                    <p className="text-xs text-slate-500 italic py-2">
                                                                        No projects recorded for this client yet.
                                                                    </p>
                                                                ) : (
                                                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Project Code</th>
                                                                                    <th className="px-3.5 py-2">Title</th>
                                                                                    <th className="px-3.5 py-2">Booking Date</th>
                                                                                    <th className="px-3.5 py-2">Quoted Amount</th>
                                                                                    <th className="px-3.5 py-2">Status</th>
                                                                                    <th className="px-3.5 py-2 text-right">Action</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                                {projectsList.map((p) => (
                                                                                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                                                                            {p.projectCode}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                                                            {p.name}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                                            {safeFormatDate(p.bookingDate, 'dd MMM yyyy', 'N/A')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                                                                            ₹{Number(p.quotedAmount).toLocaleString('en-IN')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5">
                                                                                            <Badge
                                                                                                variant={
                                                                                                    p.status === 'completed'
                                                                                                        ? 'success'
                                                                                                        : p.status === 'in_progress'
                                                                                                            ? 'warning'
                                                                                                            : 'info'
                                                                                                }
                                                                                                size="sm"
                                                                                            >
                                                                                                {p.status.replace('_', ' ')}
                                                                                            </Badge>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                                                            <Link
                                                                                                href={`/projects/${p.id}`}
                                                                                                className="text-xs text-indigo-400 hover:underline flex items-center justify-end gap-1"
                                                                                            >
                                                                                                <span>Manage</span>
                                                                                                <ExternalLink className="w-3 h-3" />
                                                                                            </Link>
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Shared Resource Projects Sub-Table */}
                                                            {c.sharedResourceRequests?.length > 0 && (
                                                                <div className="pt-2">
                                                                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                                                                        <Handshake className="w-3.5 h-3.5" />
                                                                        Shared Resource Shoots / Outsourced Crew ({c.sharedResourceRequests.length})
                                                                    </h4>
                                                                    <div className="rounded-xl border border-purple-200 dark:border-purple-900/50 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-purple-50/70 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 uppercase text-[9px] tracking-wider border-b border-purple-200 dark:border-purple-900/50">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Shoot Title</th>
                                                                                    <th className="px-3.5 py-2">Partner Studio</th>
                                                                                    <th className="px-3.5 py-2">Dates</th>
                                                                                    <th className="px-3.5 py-2">Shared Items</th>
                                                                                    <th className="px-3.5 py-2">Status</th>
                                                                                    <th className="px-3.5 py-2 text-right">Agreed Budget</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-purple-100 dark:divide-purple-950/40 text-slate-700 dark:text-slate-300">
                                                                                {c.sharedResourceRequests.map((sr) => (
                                                                                    <tr key={sr.id} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 font-bold text-slate-900 dark:text-white">
                                                                                            {sr.title}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                                                                                            {sr.partner?.name || 'Partner Studio'}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                                                                                            {safeFormatDate(sr.startDate, 'dd MMM yyyy')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">
                                                                                            {sr.items?.map((it) => `${it.itemName} (x${it.quantity})`).join(', ') || 'Crew/Gear'}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5">
                                                                                            <Badge variant={sr.status === 'accepted' ? 'success' : 'info'} size="sm">
                                                                                                {sr.status === 'accepted' ? 'Confirmed' : sr.status}
                                                                                            </Badge>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                                                                            ₹{Number(sr.totalAmount).toLocaleString('en-IN')}
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {/* Notes */}
                                                            {c.notes && (
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 shadow-sm">
                                                                    <strong className="text-slate-900 dark:text-slate-200">Client Preferences / Notes: </strong>
                                                                    {c.notes}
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

            {/* Create Client Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="Add New Client Profile"
                subtitle="Record client contact details, preferred communication channel and notes."
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    {error && (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Full Name *</label>
                        <input
                            required
                            placeholder="e.g. Ananya Sen & Rahul Verma"
                            value={formData.name}
                            onChange={(e) => {
                                setFormData({ ...formData, name: e.target.value });
                                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: null }));
                            }}
                            className={`w-full bg-white dark:bg-slate-950 border ${fieldErrors.name ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
                                } rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500`}
                        />
                        {fieldErrors.name && (
                            <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{fieldErrors.name}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Client Type / Origin</label>
                            <select
                                value={formData.clientType}
                                onChange={(e) => setFormData({ ...formData, clientType: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 font-medium"
                            >
                                <option value="direct">Direct Studio Client (Our Own)</option>
                                <option value="shared_resource">Shared Resource Client (Partner / Freelance)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Preferred Channel</label>
                            <select
                                value={formData.preferredContact}
                                onChange={(e) => setFormData({ ...formData, preferredContact: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="phone">Phone Call</option>
                                <option value="whatsapp">WhatsApp</option>
                                <option value="email">Email</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Phone Number</label>
                            <PhoneInput
                                value={formData.phone}
                                onChange={(val) => {
                                    setFormData({ ...formData, phone: val });
                                    if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: null }));
                                }}
                                error={fieldErrors.phone}
                                defaultCountry="+91"
                                placeholder="98765 43210"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                            <input
                                type="email"
                                placeholder="couple@example.com"
                                value={formData.email}
                                onChange={(e) => {
                                    setFormData({ ...formData, email: e.target.value });
                                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: null }));
                                }}
                                className={`w-full bg-white dark:bg-slate-950 border ${fieldErrors.email ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
                                    } rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500`}
                                wh />
                            {fieldErrors.email && (
                                <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{fieldErrors.email}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Address / City</label>
                            <input
                                placeholder="e.g. Indiranagar, Bengaluru"
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">GSTIN / Tax ID (Optional)</label>
                            <input
                                placeholder="e.g. 29ABCDE1234F1Z5"
                                value={formData.gstNumber}
                                onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value.toUpperCase() })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono uppercase focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Internal Notes</label>
                        <textarea
                            rows={2}
                            placeholder="Shoot expectations, special requests, referral source..."
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20"
                        >
                            {submitting ? 'Creating...' : 'Create Profile'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* EDIT CLIENT PROFILE MODAL */}
            <Modal
                isOpen={isEditModalOpen}
                onClose={() => {
                    setIsEditModalOpen(false);
                    setEditingClient(null);
                }}
                title="Edit Client Profile"
                subtitle={`Update details, origin, or contact preferences for ${editingClient?.name || 'Client'}.`}
            >
                <form onSubmit={handleUpdateClient} className="space-y-4">
                    {editError && (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                            {editError}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Full Name *</label>
                        <input
                            required
                            placeholder="e.g. Ananya Sen & Rahul Verma"
                            value={editFormData.name}
                            onChange={(e) => {
                                setEditFormData({ ...editFormData, name: e.target.value });
                                if (editFieldErrors.name) setEditFieldErrors((prev) => ({ ...prev, name: null }));
                            }}
                            className={`w-full bg-white dark:bg-slate-950 border ${editFieldErrors.name ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
                                } rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500`}
                        />
                        {editFieldErrors.name && (
                            <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{editFieldErrors.name}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Type / Origin</label>
                            <select
                                value={editFormData.clientType}
                                onChange={(e) => setEditFormData({ ...editFormData, clientType: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-medium"
                            >
                                <option value="direct">Direct Studio Client (Our Own)</option>
                                <option value="shared_resource">Shared Resource Client (Partner / Freelance)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Account Status</label>
                            <select
                                value={editFormData.status}
                                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-medium"
                            >
                                <option value="active">Active</option>
                                <option value="archived">Archived</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Preferred Channel</label>
                            <select
                                value={editFormData.preferredContact}
                                onChange={(e) => setEditFormData({ ...editFormData, preferredContact: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="phone">Phone Call</option>
                                <option value="whatsapp">WhatsApp</option>
                                <option value="email">Email</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Phone Number {editFormData.preferredContact !== 'email' && '*'}
                            </label>
                            <PhoneInput
                                value={editFormData.phone}
                                onChange={(val) => {
                                    setEditFormData({ ...editFormData, phone: val });
                                    if (editFieldErrors.phone) setEditFieldErrors((prev) => ({ ...prev, phone: null }));
                                }}
                                error={editFieldErrors.phone}
                                placeholder="9876543210"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Email Address {editFormData.preferredContact === 'email' && '*'}
                        </label>
                        <input
                            type="email"
                            placeholder="client@example.com"
                            value={editFormData.email}
                            onChange={(e) => {
                                setEditFormData({ ...editFormData, email: e.target.value });
                                if (editFieldErrors.email) setEditFieldErrors((prev) => ({ ...prev, email: null }));
                            }}
                            className={`w-full bg-white dark:bg-slate-950 border ${editFieldErrors.email ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
                                } rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500`}
                        />
                        {editFieldErrors.email && (
                            <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{editFieldErrors.email}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Address / City</label>
                            <input
                                placeholder="e.g. Indiranagar, Bengaluru"
                                value={editFormData.address}
                                onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">GSTIN / Tax ID (Optional)</label>
                            <input
                                placeholder="e.g. 29ABCDE1234F1Z5"
                                value={editFormData.gstNumber}
                                onChange={(e) => setEditFormData({ ...editFormData, gstNumber: e.target.value.toUpperCase() })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Internal Notes</label>
                        <textarea
                            rows={2}
                            placeholder="Shoot expectations, special requests, referral source..."
                            value={editFormData.notes}
                            onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => {
                                setIsEditModalOpen(false);
                                setEditingClient(null);
                            }}
                            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={editSubmitting}
                            className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20 cursor-pointer"
                        >
                            {editSubmitting ? 'Saving Changes...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Custom In-App Delete Confirmation Modal Popup */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => {
                    if (!deleteSubmitting) {
                        setIsDeleteModalOpen(false);
                        setClientToDelete(null);
                        setDeleteError(null);
                    }
                }}
                title="Delete Client Profile"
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
                                Permanently delete client{' '}
                                <span className="text-rose-400 font-bold">"{clientToDelete?.name}"</span>?
                            </p>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                This will physically remove the client record, along with linked project bookings, events, allocations, and invoices directly from the database.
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
                                setClientToDelete(null);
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
                defaultType="clients"
            />
        </div>
    );
};
