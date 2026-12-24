'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    Package,
    Plus,
    Search,
    Edit2,
    Trash2,
    CheckCircle2,
    XCircle,
    Calendar,
    Sparkles,
    Shield,
    FolderKanban,
    Layers,
    Tag,
    Clock,
    DollarSign,
    AlertCircle,
    RotateCcw,
    SlidersHorizontal,
    PlusCircle,
    Check,
    Save,
    Film,
    Camera,
    Image,
    Video,
    Share2,
    BookOpen,
    Truck,
    MapPin,
    Scissors,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { useRouter } from 'next/navigation';

export const PROJECT_TYPE_LABELS = {
    wedding: 'Wedding Photography',
    pre_wedding: 'Pre-Wedding Photography',
    engagement: 'Engagement Photography',
    birthday: 'Birthday Photography',
    maternity: 'Maternity Photography',
    newborn: 'Newborn Photography',
    baby_kids: 'Baby & Kids Photography',
    haldi: 'Haldi Ceremony Photography',
    mehendi: 'Mehendi Ceremony Photography',
    baby_shower: 'Baby Shower Photography',
    naming_ceremony: 'Naming Ceremony Photography',
    housewarming: 'Housewarming Photography',
    anniversary: 'Anniversary Photography',
    corporate: 'Corporate Photography',
    portrait: 'Personal Portrait Photography',
    fashion: 'Fashion & Model Portfolio',
    product: 'Product Photography',
    family: 'Family Photography',
    couple: 'Couple Photography',
    graduation: 'Graduation Photography',
};

const ADDON_CATEGORY_COLORS = {
    'Crew': 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200 dark:border-blue-900/50',
    'Video & Editing': 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border-purple-200 dark:border-purple-900/50',
    'Gear & Drone': 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200 dark:border-amber-900/50',
    'Social Media': 'bg-pink-50 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300 border-pink-200 dark:border-pink-900/50',
    'Retouching': 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900/50',
    'Albums & Print': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50',
    'Express Delivery': 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300 border-cyan-200 dark:border-cyan-900/50',
    'Crew & Time': 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300 border-orange-200 dark:border-orange-900/50',
    'Logistics': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    'Styling & Beauty': 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border-rose-200 dark:border-rose-900/50',
};

export const Packages = () => {
    const { activeRole, activeStudio } = useAuth();
    const router = useRouter();

    // Active Tab: 'packages' | 'addons'
    const [activeTab, setActiveTab] = useState('packages');

    // Packages State
    const [packages, setPackages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    // Create / Edit Package Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPackage, setEditingPackage] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        projectType: 'wedding',
        price: 45000,
        durationDays: 1,
        description: '',
        deliverables: '',
        features: '',
        isActive: true,
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [seeding, setSeeding] = useState(false);

    // Addons State
    const [addons, setAddons] = useState([]);
    const [addonsLoading, setAddonsLoading] = useState(false);
    const [addonsSaving, setAddonsSaving] = useState(false);
    const [addonsSuccess, setAddonsSuccess] = useState(false);
    const [addonSearch, setAddonSearch] = useState('');
    const [addonCategoryFilter, setAddonCategoryFilter] = useState('all');

    // Addon Edit Modal
    const [isAddonModalOpen, setIsAddonModalOpen] = useState(false);
    const [editingAddon, setEditingAddon] = useState(null);
    const [addonForm, setAddonForm] = useState({
        id: '',
        name: '',
        price: 5000,
        unit: '/day',
        isCustomQuote: false,
        category: 'Crew',
        description: '',
        isActive: true,
    });

    const canManagePackages = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const isOwnerOrAdmin = ['owner', 'admin', 'saas_admin'].includes(activeRole);

    const fetchPackages = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (typeFilter !== 'all') params.append('projectType', typeFilter);
            if (statusFilter !== 'all') params.append('isActive', statusFilter);

            const res = await api.get(`/packages?${params.toString()}`);
            setPackages(res || []);
        } catch (err) {
            console.error('Failed to fetch packages:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchAddons = async () => {
        try {
            setAddonsLoading(true);
            const res = await api.get('/packages/addons');
            setAddons(res || []);
        } catch (err) {
            console.error('Failed to fetch add-ons:', err);
        } finally {
            setAddonsLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchPackages();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, typeFilter, statusFilter]);

    useEffect(() => {
        if (activeTab === 'addons') {
            fetchAddons();
        }
    }, [activeTab]);

    const openCreateModal = () => {
        setEditingPackage(null);
        setFormData({
            name: '',
            projectType: typeFilter !== 'all' ? typeFilter : 'wedding',
            price: 25000,
            durationDays: 1,
            description: '',
            deliverables: '',
            features: '',
            isActive: true,
        });
        setError(null);
        setIsModalOpen(true);
    };

    const openEditModal = (pkg) => {
        setEditingPackage(pkg);
        let parsedFeatures = '';
        if (pkg.features) {
            try {
                const parsed = JSON.parse(pkg.features);
                parsedFeatures = Array.isArray(parsed) ? parsed.join('\n') : pkg.features;
            } catch {
                parsedFeatures = pkg.features;
            }
        }

        setFormData({
            name: pkg.name,
            projectType: pkg.projectType,
            price: pkg.price,
            durationDays: pkg.durationDays || 1,
            description: pkg.description || '',
            deliverables: pkg.deliverables || '',
            features: parsedFeatures,
            isActive: pkg.isActive,
        });
        setError(null);
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const featuresArray = formData.features
                ? formData.features
                      .split('\n')
                      .map((f) => f.trim())
                      .filter(Boolean)
                : [];
            const featuresPayload = featuresArray.length > 0 ? JSON.stringify(featuresArray) : null;

            const payload = {
                name: formData.name,
                projectType: formData.projectType,
                price: parseFloat(formData.price) || 0,
                durationDays: parseInt(formData.durationDays, 10) || 1,
                description: formData.description || null,
                deliverables: formData.deliverables || null,
                features: featuresPayload,
                isActive: formData.isActive,
            };

            if (editingPackage) {
                await api.put(`/packages/${editingPackage.id}`, payload);
            } else {
                await api.post('/packages', payload);
            }

            setIsModalOpen(false);
            await fetchPackages();
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Failed to save package');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (pkg) => {
        const confirmMsg =
            pkg.projectsCount > 0
                ? `This package is used in ${pkg.projectsCount} project(s). Deleting it will mark it as inactive. Continue?`
                : `Are you sure you want to permanently delete package "${pkg.name}"?`;

        if (!window.confirm(confirmMsg)) return;

        try {
            await api.delete(`/packages/${pkg.id}`);
            await fetchPackages();
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to delete package');
        }
    };

    const handleSeedDefaults = async (forceReset = false) => {
        const message = forceReset
            ? 'Reset all photography packages to the complete standard catalog of 20 categories (75+ packages)? Any custom changes not linked to active projects will be updated.'
            : 'Load the complete standard photography catalog (20 categories, 75+ packages)?';

        if (!window.confirm(message)) return;

        try {
            setSeeding(true);
            await api.post('/packages/seed-all', { forceReset });
            await fetchPackages();
            alert('Standard photography packages loaded successfully for your studio!');
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to load packages');
        } finally {
            setSeeding(false);
        }
    };

    // Addons management
    const openAddonModal = (addon = null) => {
        if (addon) {
            setEditingAddon(addon);
            setAddonForm({ ...addon });
        } else {
            setEditingAddon(null);
            setAddonForm({
                id: `addon_custom_${Date.now()}`,
                name: '',
                price: 2000,
                unit: '/session',
                isCustomQuote: false,
                category: 'Crew',
                description: '',
                isActive: true,
            });
        }
        setIsAddonModalOpen(true);
    };

    const handleSaveAddonModal = async (e) => {
        e.preventDefault();
        let updatedList = [];
        if (editingAddon) {
            updatedList = addons.map((a) => (a.id === editingAddon.id ? { ...addonForm } : a));
        } else {
            updatedList = [...addons, { ...addonForm }];
        }
        setAddons(updatedList);
        setIsAddonModalOpen(false);

        // Auto-save to server
        await saveAddonsToServer(updatedList);
    };

    const handleToggleAddonStatus = async (addonId) => {
        const updatedList = addons.map((a) =>
            a.id === addonId ? { ...a, isActive: !a.isActive } : a
        );
        setAddons(updatedList);
        await saveAddonsToServer(updatedList);
    };

    const handleDeleteAddon = async (addonId) => {
        if (!window.confirm('Are you sure you want to remove this add-on from your studio catalog?')) return;
        const updatedList = addons.filter((a) => a.id !== addonId);
        setAddons(updatedList);
        await saveAddonsToServer(updatedList);
    };

    const handleResetAddons = async () => {
        if (!window.confirm('Reset all 18 additional services & add-ons back to standard photography defaults?')) return;
        try {
            setAddonsSaving(true);
            const res = await api.post('/packages/addons/reset', {});
            setAddons(res || []);
            setAddonsSuccess(true);
            setTimeout(() => setAddonsSuccess(false), 3000);
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to reset add-ons');
        } finally {
            setAddonsSaving(false);
        }
    };

    const saveAddonsToServer = async (listToSave = addons) => {
        try {
            setAddonsSaving(true);
            await api.put('/packages/addons', { addons: listToSave });
            setAddonsSuccess(true);
            setTimeout(() => setAddonsSuccess(false), 3000);
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to save add-ons');
        } finally {
            setAddonsSaving(false);
        }
    };

    // Metrics
    const metrics = useMemo(() => {
        const total = packages.length;
        const active = packages.filter((p) => p.isActive).length;
        const avgPrice = total > 0 ? packages.reduce((sum, p) => sum + (p.price || 0), 0) / total : 0;
        return { total, active, avgPrice };
    }, [packages]);

    // Filtered Addons
    const filteredAddons = useMemo(() => {
        return addons.filter((addon) => {
            const matchesSearch =
                !addonSearch ||
                addon.name.toLowerCase().includes(addonSearch.toLowerCase()) ||
                (addon.description && addon.description.toLowerCase().includes(addonSearch.toLowerCase()));
            const matchesCategory =
                addonCategoryFilter === 'all' || addon.category === addonCategoryFilter;
            return matchesSearch && matchesCategory;
        });
    }, [addons, addonSearch, addonCategoryFilter]);

    const addonCategories = useMemo(() => {
        const cats = new Set(addons.map((a) => a.category).filter(Boolean));
        return Array.from(cats);
    }, [addons]);

    return (
        <div className="space-y-6">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                            <Package className="w-5 h-5" />
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                            Studio Packages & Pricing
                        </h1>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            <Shield className="w-3 h-3 text-indigo-500" />
                            Studio Isolated
                        </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        Indicative client packages & add-on services for{' '}
                        <strong className="text-slate-700 dark:text-slate-300">
                            {activeStudio?.name || 'this studio'}
                        </strong>
                        . Fully editable per client and shoot requirement.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    {isOwnerOrAdmin && (
                        <button
                            type="button"
                            onClick={() => handleSeedDefaults(true)}
                            disabled={seeding}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
                            title="Reset all 20 categories to official photography template"
                        >
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                            {seeding ? 'Restoring Catalog...' : 'Reset 20 Categories'}
                        </button>
                    )}

                    {canManagePackages && activeTab === 'packages' && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="px-4 py-2 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            Create Package
                        </button>
                    )}

                    {canManagePackages && activeTab === 'addons' && (
                        <button
                            type="button"
                            onClick={() => openAddonModal()}
                            className="px-4 py-2 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            Add Custom Add-On
                        </button>
                    )}
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                    type="button"
                    onClick={() => setActiveTab('packages')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                        activeTab === 'packages'
                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                    <Layers className="w-4 h-4" />
                    Photography Packages (20 Categories)
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'packages' ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                        {packages.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('addons')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                        activeTab === 'addons'
                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                    <SlidersHorizontal className="w-4 h-4" />
                    Additional Services & Add-Ons (18 Add-ons)
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'addons' ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                        {addons.length}
                    </span>
                </button>
            </div>

            {/* ===================== TAB 1: PHOTOGRAPHY PACKAGES ===================== */}
            {activeTab === 'packages' && (
                <div className="space-y-6">
                    {/* Metrics Overview Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Configured Packages</p>
                                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{metrics.total}</p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                <Layers className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active in Project Selector</p>
                                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{metrics.active}</p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Package Value</p>
                                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                                    ₹{Math.round(metrics.avgPrice).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400">
                                <DollarSign className="w-5 h-5" />
                            </div>
                        </div>
                    </div>

                    {/* Category Quick Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
                        <button
                            type="button"
                            onClick={() => setTypeFilter('all')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                                typeFilter === 'all'
                                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
                            }`}
                        >
                            All Categories ({packages.length})
                        </button>
                        {Object.entries(PROJECT_TYPE_LABELS).map(([k, label]) => {
                            const count = packages.filter((p) => p.projectType === k).length;
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setTypeFilter(k)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                                        typeFilter === k
                                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                    }`}
                                >
                                    <span>{label}</span>
                                    {count > 0 && (
                                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${typeFilter === k ? 'bg-indigo-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                                            {count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Filter and Search Bar */}
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
                        <div className="relative w-full md:w-80">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search package name, deliverables..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">All Statuses</option>
                                <option value="true">Active Only</option>
                                <option value="false">Inactive Only</option>
                            </select>

                            {(search || typeFilter !== 'all' || statusFilter !== 'all') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        setTypeFilter('all');
                                        setStatusFilter('all');
                                    }}
                                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer ml-1"
                                >
                                    <RotateCcw className="w-3 h-3" /> Reset
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Packages Grid */}
                    {loading ? (
                        <div className="py-20 text-center">
                            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-xs text-slate-500">Loading studio packages...</p>
                        </div>
                    ) : packages.length === 0 ? (
                        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                            <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                                <Package className="w-7 h-7" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                                    No packages configured yet
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                                    Click below to load the complete 20 photography categories (Wedding, Pre-Wedding, Haldi, Corporate, etc.).
                                </p>
                            </div>
                            <div className="flex items-center justify-center gap-3 pt-2">
                                {isOwnerOrAdmin && (
                                    <button
                                        type="button"
                                        onClick={() => handleSeedDefaults(true)}
                                        disabled={seeding}
                                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/20"
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        {seeding ? 'Loading Defaults...' : 'Load All 20 Categories (75+ Packages)'}
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                            {packages.map((pkg) => {
                                let parsedFeatures = [];
                                if (pkg.features) {
                                    try {
                                        const parsed = JSON.parse(pkg.features);
                                        parsedFeatures = Array.isArray(parsed) ? parsed : [pkg.features];
                                    } catch {
                                        parsedFeatures = [pkg.features];
                                    }
                                }

                                return (
                                    <div
                                        key={pkg.id}
                                        className={`rounded-2xl border transition-all flex flex-col justify-between overflow-hidden shadow-sm ${
                                            pkg.isActive
                                                ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/40'
                                                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/60 opacity-75'
                                        }`}
                                    >
                                        <div className="p-5 space-y-4">
                                            {/* Header & Badges */}
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40 mb-1.5">
                                                        {PROJECT_TYPE_LABELS[pkg.projectType] || pkg.projectType}
                                                    </span>
                                                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                                                        {pkg.name}
                                                    </h3>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <Badge variant={pkg.isActive ? 'success' : 'default'} size="sm">
                                                        {pkg.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </div>
                                            </div>

                                            {/* Price and Duration */}
                                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                                <div>
                                                    <span className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                                                        Indicative Quote
                                                    </span>
                                                    <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                                                        ₹{Number(pkg.price).toLocaleString('en-IN')}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                                                        Duration
                                                    </span>
                                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-end gap-1 mt-0.5">
                                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                        {pkg.durationDays} Shoot Day{pkg.durationDays > 1 ? 's' : ''}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Description */}
                                            {pkg.description && (
                                                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                                    {pkg.description}
                                                </p>
                                            )}

                                            {/* Deliverables */}
                                            {pkg.deliverables && (
                                                <div className="space-y-1.5">
                                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                                        Included Services & Deliverables
                                                    </span>
                                                    <div className="p-2.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                                        {pkg.deliverables}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Highlights */}
                                            {parsedFeatures.length > 0 && (
                                                <div className="space-y-1.5">
                                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                                        Package Highlights
                                                    </span>
                                                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                                                        {parsedFeatures.slice(0, 4).map((feat, idx) => (
                                                            <li key={idx} className="flex items-start gap-1.5">
                                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                                                <span className="line-clamp-1">{feat}</span>
                                                            </li>
                                                        ))}
                                                        {parsedFeatures.length > 4 && (
                                                            <li className="text-[11px] text-slate-400 italic pl-5">
                                                                + {parsedFeatures.length - 4} more inclusions
                                                            </li>
                                                        )}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>

                                        {/* Footer */}
                                        <div className="p-4 bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-1.5 text-slate-500">
                                                <FolderKanban className="w-3.5 h-3.5 text-slate-400" />
                                                <span>
                                                    {pkg.projectsCount} project{pkg.projectsCount === 1 ? '' : 's'} linked
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => router.push(`/projects?packageId=${pkg.id}`)}
                                                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                                                    title="View or create projects with this package"
                                                >
                                                    Use Package
                                                </button>

                                                {canManagePackages && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(pkg)}
                                                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                                        title="Edit Package"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}

                                                {isOwnerOrAdmin && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(pkg)}
                                                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                                        title={pkg.projectsCount > 0 ? 'Deactivate Package' : 'Delete Package'}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* ===================== TAB 2: ADDITIONAL SERVICES & ADD-ONS ===================== */}
            {activeTab === 'addons' && (
                <div className="space-y-6">
                    {/* Addons Banner & Actions */}
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
                        <div className="relative w-full md:w-80">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search add-ons (drone, extra photographer, reels)..."
                                value={addonSearch}
                                onChange={(e) => setAddonSearch(e.target.value)}
                                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                            <select
                                value={addonCategoryFilter}
                                onChange={(e) => setAddonCategoryFilter(e.target.value)}
                                className="text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">All Add-on Categories</option>
                                {addonCategories.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>

                            {isOwnerOrAdmin && (
                                <button
                                    type="button"
                                    onClick={handleResetAddons}
                                    disabled={addonsSaving}
                                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                    title="Reset add-ons back to official defaults"
                                >
                                    <RotateCcw className="w-3.5 h-3.5 text-indigo-500" />
                                    Reset to Defaults
                                </button>
                            )}

                            {addonsSuccess && (
                                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-fade-in">
                                    <Check className="w-3.5 h-3.5" /> Saved to Studio DB
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Addons Grid / Cards */}
                    {addonsLoading ? (
                        <div className="py-20 text-center">
                            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-xs text-slate-500">Loading add-ons...</p>
                        </div>
                    ) : filteredAddons.length === 0 ? (
                        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                            <SlidersHorizontal className="w-8 h-8 text-slate-400 mx-auto" />
                            <p className="text-xs text-slate-500">No add-ons match your criteria.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredAddons.map((addon) => {
                                const categoryStyle =
                                    ADDON_CATEGORY_COLORS[addon.category] ||
                                    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';

                                return (
                                    <div
                                        key={addon.id}
                                        className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${
                                            addon.isActive
                                                ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/40 shadow-sm'
                                                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/60 opacity-60'
                                        }`}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <span
                                                    className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md border ${categoryStyle}`}
                                                >
                                                    {addon.category || 'General'}
                                                </span>
                                                <Badge variant={addon.isActive ? 'success' : 'default'} size="sm">
                                                    {addon.isActive ? 'Active' : 'Disabled'}
                                                </Badge>
                                            </div>

                                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                                {addon.name}
                                            </h4>

                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                                {addon.description || 'Custom add-on option for shoot packages.'}
                                            </p>
                                        </div>

                                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                            <div>
                                                <span className="text-[10px] uppercase font-semibold text-slate-400">Rate</span>
                                                <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                                                    {addon.isCustomQuote ? (
                                                        <span className="text-purple-600 dark:text-purple-400">
                                                            Custom Quote
                                                        </span>
                                                    ) : (
                                                        <>
                                                            ₹{Number(addon.price).toLocaleString('en-IN')}{' '}
                                                            <span className="text-xs font-normal text-slate-400">
                                                                {addon.unit}
                                                            </span>
                                                        </>
                                                    )}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                {canManagePackages && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => openAddonModal(addon)}
                                                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                                            title="Edit Add-on Rate & Details"
                                                        >
                                                            <Edit2 className="w-3.5 h-3.5" />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleAddonStatus(addon.id)}
                                                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-xs font-semibold"
                                                            title={addon.isActive ? 'Disable Add-on' : 'Enable Add-on'}
                                                        >
                                                            {addon.isActive ? (
                                                                <XCircle className="w-3.5 h-3.5 text-amber-500" />
                                                            ) : (
                                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                            )}
                                                        </button>

                                                        {addon.id.startsWith('addon_custom_') && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteAddon(addon.id)}
                                                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                                                title="Delete Custom Add-On"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Create / Edit Package Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingPackage ? 'Edit Client Package' : 'Create New Client Package'}
                subtitle="Configure package pricing, duration, and client deliverables for your studio."
                maxWidth="lg"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Package Name *
                            </label>
                            <input
                                required
                                placeholder="e.g. Gold Wedding Package"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Photography Category *
                            </label>
                            <select
                                value={formData.projectType}
                                onChange={(e) => setFormData({ ...formData, projectType: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            >
                                {Object.entries(PROJECT_TYPE_LABELS).map(([k, label]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Standard Quoted Price (₹) *
                            </label>
                            <input
                                type="number"
                                required
                                min={0}
                                step={500}
                                value={formData.price}
                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Shoot Duration (Days) *
                            </label>
                            <input
                                type="number"
                                required
                                min={1}
                                max={30}
                                value={formData.durationDays}
                                onChange={(e) => setFormData({ ...formData, durationDays: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Included Deliverables & Services *
                        </label>
                        <textarea
                            rows={3}
                            placeholder="e.g. 1 Candid Photographer, 1 Traditional Photographer, 1 Videographer, 400+ edited photographs, 3–5 min highlight film, Online gallery"
                            value={formData.deliverables}
                            onChange={(e) => setFormData({ ...formData, deliverables: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Key Highlights / Bullet Inclusions (One per line)
                        </label>
                        <textarea
                            rows={3}
                            placeholder="Full wedding ceremony coverage&#10;Bride and groom creative portraits&#10;Online password-protected photo gallery"
                            value={formData.features}
                            onChange={(e) => setFormData({ ...formData, features: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Duration & Notes (Optional)
                        </label>
                        <textarea
                            rows={2}
                            placeholder="e.g. Duration: 1 Day / 4 Hours. Specific conditions for this package..."
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        <input
                            type="checkbox"
                            id="isActivePackage"
                            checked={formData.isActive}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label htmlFor="isActivePackage" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                            Active Package (Available for selection when creating projects)
                        </label>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20 cursor-pointer"
                        >
                            {submitting ? 'Saving...' : editingPackage ? 'Update Package' : 'Save Package'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Edit / Add Add-on Modal */}
            <Modal
                isOpen={isAddonModalOpen}
                onClose={() => setIsAddonModalOpen(false)}
                title={editingAddon ? 'Edit Add-On Service' : 'Add Custom Add-On Service'}
                subtitle="Configure add-on service rates and descriptions for your studio."
                maxWidth="md"
            >
                <form onSubmit={handleSaveAddonModal} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Service Name *
                        </label>
                        <input
                            required
                            placeholder="e.g. Drone Photography or Instagram Reel"
                            value={addonForm.name}
                            onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Category
                            </label>
                            <select
                                value={addonForm.category}
                                onChange={(e) => setAddonForm({ ...addonForm, category: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="Crew">Crew</option>
                                <option value="Video & Editing">Video & Editing</option>
                                <option value="Gear & Drone">Gear & Drone</option>
                                <option value="Social Media">Social Media</option>
                                <option value="Albums & Print">Albums & Print</option>
                                <option value="Retouching">Retouching</option>
                                <option value="Express Delivery">Express Delivery</option>
                                <option value="Crew & Time">Crew & Time</option>
                                <option value="Logistics">Logistics</option>
                                <option value="Styling & Beauty">Styling & Beauty</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Billing Unit
                            </label>
                            <input
                                placeholder="/day, /session, /reel, /album"
                                value={addonForm.unit}
                                onChange={(e) => setAddonForm({ ...addonForm, unit: e.target.value })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        <input
                            type="checkbox"
                            id="isCustomQuoteCheckbox"
                            checked={addonForm.isCustomQuote}
                            onChange={(e) =>
                                setAddonForm({
                                    ...addonForm,
                                    isCustomQuote: e.target.checked,
                                    price: e.target.checked ? 0 : addonForm.price || 1000,
                                })
                            }
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label
                            htmlFor="isCustomQuoteCheckbox"
                            className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                            Custom Quote (Price determined per project requirement, e.g. Travel / Styling)
                        </label>
                    </div>

                    {!addonForm.isCustomQuote && (
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Rate (INR ₹) *
                            </label>
                            <input
                                type="number"
                                required
                                min={0}
                                step={500}
                                value={addonForm.price}
                                onChange={(e) => setAddonForm({ ...addonForm, price: parseFloat(e.target.value) || 0 })}
                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Service Description
                        </label>
                        <textarea
                            rows={2}
                            placeholder="Brief description of this add-on..."
                            value={addonForm.description}
                            onChange={(e) => setAddonForm({ ...addonForm, description: e.target.value })}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        <input
                            type="checkbox"
                            id="isActiveAddon"
                            checked={addonForm.isActive}
                            onChange={(e) => setAddonForm({ ...addonForm, isActive: e.target.checked })}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label htmlFor="isActiveAddon" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                            Active (Show in Project creation add-ons list)
                        </label>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsAddonModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={addonsSaving}
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shadow-lg shadow-indigo-600/20 cursor-pointer"
                        >
                            {addonsSaving ? 'Saving...' : editingAddon ? 'Update Add-On' : 'Save Add-On'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
