'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import {
    Plus,
    Search,
    Camera,
    ChevronDown,
    ChevronRight,
    RotateCcw,
    CheckCircle2,
    AlertTriangle,
    Calendar,
    Users,
    MapPin,
    Tag,
    Edit,
    Trash2,
    AlertCircle,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import Link from 'next/link';
import { format } from 'date-fns';
import { safeFormatDate } from '../utils/date';

export const Assets = () => {
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [conditionFilter, setConditionFilter] = useState('all');
    const [sortBy, setSortBy] = useState('code_asc');

    // Collapsible Rows State
    const [expandedRows, setExpandedRows] = useState(new Set());

    // Register Asset Modal
    const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
    const [assetForm, setAssetForm] = useState({
        assetCode: '',
        category: 'camera',
        make: '',
        model: '',
        serialNumber: '',
        purchaseCost: 200000,
        condition: 'excellent',
        location: 'Studio Locker A1',
        notes: '',
    });

    // Return Gear Modal
    const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
    const [returnAllocationId, setReturnAllocationId] = useState('');
    const [returnCondition, setReturnCondition] = useState('good');
    const [returnNotes, setReturnNotes] = useState('');

    // Edit Gear Modal
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingAsset, setEditingAsset] = useState(null);
    const [editFormData, setEditFormData] = useState({
        make: '',
        model: '',
        serialNumber: '',
        category: 'camera',
        condition: 'good',
        status: 'available',
        purchaseCost: '',
        location: '',
        notes: '',
    });
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState(null);

    // Delete Confirmation Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [assetToDelete, setAssetToDelete] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const fetchAssets = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/assets?search=${encodeURIComponent(search)}&category=${categoryFilter}`);
            setAssets(res || []);
        } catch (err) {
            console.error('Failed to load assets:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchAssets();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, categoryFilter]);

    // Client-side filtering & sorting
    const filteredAssets = useMemo(() => {
        let list = [...assets];

        if (statusFilter !== 'all') {
            list = list.filter((a) => a.status === statusFilter);
        }

        if (conditionFilter !== 'all') {
            list = list.filter((a) => a.condition === conditionFilter);
        }

        list.sort((a, b) => {
            if (sortBy === 'code_asc') return (a.assetCode || '').localeCompare(b.assetCode || '');
            if (sortBy === 'make_asc') return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
            if (sortBy === 'category') return (a.category || '').localeCompare(b.category || '');
            if (sortBy === 'status') return (a.status || '').localeCompare(b.status || '');
            return 0;
        });

        return list;
    }, [assets, statusFilter, conditionFilter, sortBy]);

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
        setExpandedRows(new Set(filteredAssets.map((a) => a.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setCategoryFilter('all');
        setStatusFilter('all');
        setConditionFilter('all');
        setSortBy('code_asc');
    };

    const handleCreateAsset = async (e) => {
        e.preventDefault();
        try {
            await api.post('/assets', assetForm);
            setIsAssetModalOpen(false);
            fetchAssets();
        } catch (err) {
            alert(err.message || 'Failed to register gear');
        }
    };

    const handleReturnGear = async (e) => {
        e.preventDefault();
        try {
            await api.post('/assets/return', {
                allocationId: returnAllocationId,
                conditionIn: returnCondition,
                notes: returnNotes,
            });
            setIsReturnModalOpen(false);
            setReturnAllocationId('');
            setReturnNotes('');
            fetchAssets();
        } catch (err) {
            alert(err.message || 'Failed to check in equipment');
        }
    };

    const handleOpenEdit = (asset) => {
        setEditingAsset(asset);
        setEditFormData({
            make: asset.make || '',
            model: asset.model || '',
            serialNumber: asset.serialNumber || '',
            category: asset.category || 'camera',
            condition: asset.condition || 'good',
            status: asset.status || 'available',
            purchaseCost: asset.purchaseCost ? String(asset.purchaseCost) : '',
            location: asset.location || '',
            notes: asset.notes || '',
        });
        setEditError(null);
        setIsEditModalOpen(true);
    };

    const handleUpdateAsset = async (e) => {
        e.preventDefault();
        if (!editingAsset) return;
        setEditError(null);
        setEditSubmitting(true);
        try {
            await api.put(`/assets/${editingAsset.id}`, {
                make: editFormData.make,
                model: editFormData.model,
                serialNumber: editFormData.serialNumber || null,
                category: editFormData.category,
                condition: editFormData.condition,
                status: editFormData.status,
                purchaseCost: editFormData.purchaseCost ? Number(editFormData.purchaseCost) : null,
                location: editFormData.location || null,
                notes: editFormData.notes || null,
            });
            setIsEditModalOpen(false);
            setEditingAsset(null);
            fetchAssets();
        } catch (err) {
            setEditError(err.message || 'Failed to update asset');
        } finally {
            setEditSubmitting(false);
        }
    };

    const handleOpenDelete = (asset) => {
        setAssetToDelete(asset);
        setDeleteError(null);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!assetToDelete) return;
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/assets/${assetToDelete.id}`);
            // Optimistically remove asset from UI state immediately
            setAssets((prev) => prev.filter((a) => a.id !== assetToDelete.id));
            setIsDeleteModalOpen(false);
            setAssetToDelete(null);
            fetchAssets();
        } catch (err) {
            setDeleteError(err.message || 'Failed to delete asset');
        } finally {
            setDeleteSubmitting(false);
        }
    };

    const getStatusVariant = (status) => {
        switch (status) {
            case 'available':
                return 'success';
            case 'reserved':
            case 'checked_out':
                return 'warning';
            case 'maintenance':
            case 'damaged':
            case 'retired':
                return 'danger';
            default:
                return 'neutral';
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Studio Equipment & Asset Register</h1>
                    <p className="text-sm text-slate-400">
                        Serialized inventory, shoot allocations, condition tracking, and maintenance logs.
                    </p>
                </div>

                <button
                    onClick={() => setIsAssetModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                >
                    <Plus className="w-4 h-4" />
                    Register New Gear
                </button>
            </div>

            {/* Filters Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search by asset code, make, model, or serial #..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Category Filter */}
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Categories</option>
                        <option value="camera">Cameras</option>
                        <option value="lens">Lenses</option>
                        <option value="lighting">Lighting & Strobes</option>
                        <option value="drone">Drones</option>
                        <option value="audio">Audio Equipment</option>
                        <option value="tripod">Tripods & Gimbals</option>
                        <option value="computer">Computers & Storage</option>
                    </select>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Statuses</option>
                        <option value="available">Available in Storage</option>
                        <option value="reserved">Reserved for Shoot</option>
                        <option value="checked_out">Checked Out on Field</option>
                        <option value="maintenance">In Maintenance</option>
                        <option value="damaged">Damaged</option>
                    </select>

                    {/* Condition Filter */}
                    <select
                        value={conditionFilter}
                        onChange={(e) => setConditionFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Conditions</option>
                        <option value="new">New</option>
                        <option value="excellent">Excellent</option>
                        <option value="good">Good</option>
                        <option value="fair">Fair</option>
                        <option value="damaged">Damaged</option>
                    </select>
                </div>

                {/* Sub-toolbar: Active Count & Expand / Collapse */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredAssets.length}</strong> equipment item{filteredAssets.length === 1 ? '' : 's'}
                        </span>
                        {(search || categoryFilter !== 'all' || statusFilter !== 'all' || conditionFilter !== 'all') && (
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

            {/* Assets Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredAssets.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <Camera className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No equipment items found matching criteria.</p>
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
                                    <th className="px-4 py-3.5">Equipment / Make & Model</th>
                                    <th className="px-4 py-3.5">Category</th>
                                    <th className="px-4 py-3.5">Serial #</th>
                                    <th className="px-4 py-3.5">Condition</th>
                                    <th className="px-4 py-3.5">Locker / Storage</th>
                                    <th className="px-4 py-3.5 text-center">Status</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredAssets.map((item) => {
                                    const isExpanded = expandedRows.has(item.id);
                                    const allocations = item.assetAllocations || [];

                                    return (
                                        <React.Fragment key={item.id}>
                                            <tr
                                                onClick={() => toggleRow(item.id)}
                                                className={`transition-colors cursor-pointer group ${
                                                    isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                }`}
                                            >
                                                {/* Chevron */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand gear details"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Asset Code */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-sky-400 bg-sky-400/10 px-2 py-0.5 rounded-md border border-sky-400/20">
                                                        {item.assetCode}
                                                    </span>
                                                </td>

                                                {/* Make & Model */}
                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors">
                                                        {item.make} {item.model}
                                                    </div>
                                                </td>

                                                {/* Category */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="capitalize text-slate-300 font-medium">
                                                        {item.category}
                                                    </span>
                                                </td>

                                                {/* Serial # */}
                                                <td className="px-4 py-4 whitespace-nowrap font-mono text-slate-400 text-[11px]">
                                                    {item.serialNumber || 'N/A'}
                                                </td>

                                                {/* Condition */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="capitalize font-medium text-slate-200">
                                                        {item.condition}
                                                    </span>
                                                </td>

                                                {/* Location */}
                                                <td className="px-4 py-4 whitespace-nowrap text-slate-300">
                                                    {item.location || 'Studio Locker'}
                                                </td>

                                                {/* Status Badge */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <Badge variant={getStatusVariant(item.status)} size="sm">
                                                        {item.status.replace('_', ' ')}
                                                    </Badge>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            title="Edit Gear Details"
                                                            onClick={() => handleOpenEdit(item)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition cursor-pointer"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Delete Gear"
                                                            onClick={() => handleOpenDelete(item)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 transition cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        {allocations.length > 0 ? (
                                                            <button
                                                                onClick={() => {
                                                                    setReturnAllocationId(allocations[0].id);
                                                                    setIsReturnModalOpen(true);
                                                                }}
                                                                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                                                            >
                                                                Check In
                                                            </button>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-500 italic">In Locker</span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={9} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Details Header */}
                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                                                <div className="flex flex-wrap items-center gap-4 text-slate-300">
                                                                    <span>
                                                                        Gear Spec: <strong className="text-white">{item.make} {item.model}</strong>
                                                                    </span>
                                                                    {item.purchaseCost && (
                                                                        <span>
                                                                            Purchase Cost:{' '}
                                                                            <strong className="text-emerald-400">
                                                                                ₹{Number(item.purchaseCost).toLocaleString('en-IN')}
                                                                            </strong>
                                                                        </span>
                                                                    )}
                                                                    {item.serialNumber && (
                                                                        <span>
                                                                            Serial: <strong className="font-mono text-white">{item.serialNumber}</strong>
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="text-slate-400 text-[11px]">
                                                                    Storage Location: <strong className="text-slate-200">{item.location || 'Studio Locker A1'}</strong>
                                                                </div>
                                                            </div>

                                                            {/* Active Shoot Allocations Sub-Table */}
                                                            <div>
                                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-2 flex items-center gap-1.5">
                                                                    <Calendar className="w-3.5 h-3.5" />
                                                                    Current Shoot Allocations ({allocations.length})
                                                                </h4>

                                                                {allocations.length === 0 ? (
                                                                    <p className="text-xs text-slate-500 italic py-2">
                                                                        No active reservations. This equipment item is currently stored and ready for allocation.
                                                                    </p>
                                                                ) : (
                                                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Project</th>
                                                                                    <th className="px-3.5 py-2">Shoot Event</th>
                                                                                    <th className="px-3.5 py-2">Event Date</th>
                                                                                    <th className="px-3.5 py-2">Crew Member Assigned</th>
                                                                                    <th className="px-3.5 py-2">Allocation Status</th>
                                                                                    <th className="px-3.5 py-2 text-right">Action</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                                {allocations.map((alloc) => (
                                                                                    <tr key={alloc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                                                            {alloc.projectEvent?.project?.name}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-300">
                                                                                            {alloc.projectEvent?.eventType}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-indigo-300 whitespace-nowrap">
                                                                                            {safeFormatDate(alloc.projectEvent?.eventDate, 'dd MMM yyyy', 'N/A')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-300">
                                                                                            {alloc.staffProfile?.name || 'Lead Crew'}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5">
                                                                                            <Badge
                                                                                                variant={
                                                                                                    alloc.status === 'checked_out'
                                                                                                        ? 'warning'
                                                                                                        : 'info'
                                                                                                }
                                                                                                size="sm"
                                                                                            >
                                                                                                {alloc.status}
                                                                                            </Badge>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    setReturnAllocationId(alloc.id);
                                                                                                    setIsReturnModalOpen(true);
                                                                                                }}
                                                                                                className="px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 rounded-lg text-xs font-semibold cursor-pointer"
                                                                                            >
                                                                                                Check In Gear
                                                                                            </button>
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Internal Notes */}
                                                            {item.notes && (
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 shadow-sm">
                                                                    <strong className="text-slate-200">Maintenance & Handling Notes: </strong>
                                                                    {item.notes}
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

            {/* Register Gear Modal */}
            <Modal
                isOpen={isAssetModalOpen}
                onClose={() => setIsAssetModalOpen(false)}
                title="Register New Equipment"
                subtitle="Add camera, prime lens, lighting unit, audio gear or drone to the asset register."
            >
                <form onSubmit={handleCreateAsset} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Category *</label>
                            <select
                                value={assetForm.category}
                                onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="camera">Camera Body</option>
                                <option value="lens">Lens</option>
                                <option value="lighting">Lighting & Strobe</option>
                                <option value="drone">Drone</option>
                                <option value="audio">Audio / Mic</option>
                                <option value="tripod">Tripod / Gimbal</option>
                                <option value="computer">Computer / Storage</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Asset Code</label>
                            <input
                                placeholder="CAM-03"
                                value={assetForm.assetCode}
                                onChange={(e) => setAssetForm({ ...assetForm, assetCode: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Make / Brand *</label>
                            <input
                                required
                                placeholder="e.g. Sony, Canon, Godox"
                                value={assetForm.make}
                                onChange={(e) => setAssetForm({ ...assetForm, make: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Model *</label>
                            <input
                                required
                                placeholder="e.g. Alpha A7 IV"
                                value={assetForm.model}
                                onChange={(e) => setAssetForm({ ...assetForm, model: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Serial Number</label>
                            <input
                                placeholder="SN-123456"
                                value={assetForm.serialNumber}
                                onChange={(e) => setAssetForm({ ...assetForm, serialNumber: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Locker Location</label>
                            <input
                                placeholder="Studio Locker B2"
                                value={assetForm.location}
                                onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsAssetModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        >
                            Register Equipment
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Return Equipment Modal */}
            <Modal
                isOpen={isReturnModalOpen}
                onClose={() => setIsReturnModalOpen(false)}
                title="Check In Equipment"
                subtitle="Inspect gear condition upon return from shoot."
            >
                <form onSubmit={handleReturnGear} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Condition In *</label>
                        <select
                            value={returnCondition}
                            onChange={(e) => setReturnCondition(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        >
                            <option value="excellent">Excellent — No scratches / clean</option>
                            <option value="good">Good — Normal operational wear</option>
                            <option value="fair">Fair — Needs cleaning / inspection</option>
                            <option value="damaged">Damaged — Needs repair / servicing</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Inspection Notes</label>
                        <textarea
                            rows={3}
                            placeholder="Any issues noted during shoot..."
                            value={returnNotes}
                            onChange={(e) => setReturnNotes(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsReturnModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        >
                            Confirm Return & Update Status
                        </button>
                    </div>
                </form>
            </Modal>

            {/* EDIT ASSET MODAL */}
            {isEditModalOpen && (
                <Modal
                    isOpen={isEditModalOpen}
                    onClose={() => {
                        setIsEditModalOpen(false);
                        setEditingAsset(null);
                    }}
                    title="Edit Equipment & Asset"
                    subtitle={`Update details and status for "${editingAsset?.make} ${editingAsset?.model}".`}
                    maxWidth="md"
                >
                    <form onSubmit={handleUpdateAsset} className="space-y-4">
                        {editError && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                                {editError}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Make / Brand *</label>
                                <input
                                    required
                                    value={editFormData.make}
                                    onChange={(e) => setEditFormData({ ...editFormData, make: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Model Name *</label>
                                <input
                                    required
                                    value={editFormData.model}
                                    onChange={(e) => setEditFormData({ ...editFormData, model: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                                <select
                                    value={editFormData.category}
                                    onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="camera">Camera Body</option>
                                    <option value="lens">Lens</option>
                                    <option value="lighting">Lighting & Strobe</option>
                                    <option value="drone">Drone & Aerial Kit</option>
                                    <option value="audio">Audio / Mic Gear</option>
                                    <option value="tripod">Tripod / Rig / Gimbal</option>
                                    <option value="memory_card">Storage / Memory Card</option>
                                    <option value="other">Other Studio Gear</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Serial Number</label>
                                <input
                                    value={editFormData.serialNumber}
                                    onChange={(e) => setEditFormData({ ...editFormData, serialNumber: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Condition</label>
                                <select
                                    value={editFormData.condition}
                                    onChange={(e) => setEditFormData({ ...editFormData, condition: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="new">Brand New</option>
                                    <option value="excellent">Excellent</option>
                                    <option value="good">Good</option>
                                    <option value="fair">Fair</option>
                                    <option value="damaged">Damaged / Needs Service</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                                <select
                                    value={editFormData.status}
                                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="available">Available in Locker</option>
                                    <option value="reserved">Reserved</option>
                                    <option value="checked_out">Checked Out</option>
                                    <option value="maintenance">Maintenance</option>
                                    <option value="damaged">Damaged</option>
                                    <option value="retired">Retired / Decommissioned</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Purchase / Valuation Cost (₹)</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={editFormData.purchaseCost}
                                    onChange={(e) => setEditFormData({ ...editFormData, purchaseCost: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Locker / Storage Location</label>
                                <input
                                    value={editFormData.location}
                                    onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Notes</label>
                            <textarea
                                rows={2}
                                value={editFormData.notes}
                                onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setEditingAsset(null);
                                }}
                                className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={editSubmitting}
                                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-600/20"
                            >
                                {editSubmitting ? 'Saving...' : 'Save Changes'}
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
                        setAssetToDelete(null);
                        setDeleteError(null);
                    }
                }}
                title="Delete Equipment & Gear"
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
                                Permanently delete equipment{' '}
                                <span className="text-rose-400 font-bold">"{assetToDelete?.make} {assetToDelete?.model}"</span>?
                            </p>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                This will physically delete this gear asset, unlinking past equipment allocations directly from the database.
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
                                setAssetToDelete(null);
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
        </div>
    );
};
