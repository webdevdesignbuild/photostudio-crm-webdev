'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    UserCheck,
    Plus,
    Search,
    Phone,
    Mail,
    Award,
    Lock,
    Shield,
    ChevronDown,
    ChevronRight,
    RotateCcw,
    Calendar,
    ExternalLink,
    Camera,
    MapPin,
    Sparkles,
    X,
    Edit,
    Trash2,
    AlertTriangle,
    AlertCircle,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { PhoneInput } from '../components/common/PhoneInput';
import { validateEmail, validatePhone } from '../utils/validation';
import Link from 'next/link';
import { format } from 'date-fns';
import { safeFormatDate } from '../utils/date';

export const Staff = () => {
    const { activeRole, activeStudio } = useAuth();
    const [staff, setStaff] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [skillFilter, setSkillFilter] = useState('all');
    const [workloadFilter, setWorkloadFilter] = useState('all');
    const [sortBy, setSortBy] = useState('name_asc');

    // Collapsible Rows
    const [expandedRows, setExpandedRows] = useState(new Set());

    // Add Staff Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formData, setFormData] = useState({
        name: '',
        employeeCode: '',
        phone: '',
        email: '',
        skills: '',
        notes: '',
    });

    // Edit Staff Modal
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState(null);
    const [editFormData, setEditFormData] = useState({
        name: '',
        phone: '',
        email: '',
        skills: '',
        notes: '',
        status: 'active',
    });
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState(null);

    // Delete Confirmation Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [staffToDelete, setStaffToDelete] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    // Global Platform Skills Directory
    const [globalSkills, setGlobalSkills] = useState([]);
    const [skillQuery, setSkillQuery] = useState('');
    const [showSkillDropdown, setShowSkillDropdown] = useState(false);
    const [isSavingSkill, setIsSavingSkill] = useState(false);

    const fetchSkills = async () => {
        try {
            const res = await api.get('/staff/skills');
            if (Array.isArray(res?.skills)) {
                setGlobalSkills(res.skills);
            }
        } catch (err) {
            console.error('Failed to load global skills directory:', err);
        }
    };

    useEffect(() => {
        fetchSkills();
    }, []);

    const selectedSkills = useMemo(() => {
        if (!formData.skills) return [];
        return formData.skills
            .split(/[,;]+/)
            .map((s) => s.trim())
            .filter(Boolean);
    }, [formData.skills]);

    const handleAddSkill = async (skillToAdd) => {
        const clean = (skillToAdd || '').trim().replace(/\s+/g, ' ');
        if (!clean) return;

        if (selectedSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
            setSkillQuery('');
            setShowSkillDropdown(false);
            return;
        }

        const next = [...selectedSkills, clean];
        setFormData((prev) => ({ ...prev, skills: next.join(', ') }));
        setSkillQuery('');
        setShowSkillDropdown(false);

        const existsInGlobal = globalSkills.some(
            (s) => s.toLowerCase() === clean.toLowerCase()
        );

        if (!existsInGlobal) {
            try {
                setIsSavingSkill(true);
                const res = await api.post('/staff/skills', { skill: clean });
                if (Array.isArray(res?.skills)) {
                    setGlobalSkills(res.skills);
                }
            } catch (err) {
                console.warn('Could not auto-persist new skill to platform DB:', err);
            } finally {
                setIsSavingSkill(false);
            }
        }
    };

    const handleRemoveSkill = (skillToRemove) => {
        const next = selectedSkills.filter(
            (s) => s.toLowerCase() !== skillToRemove.toLowerCase()
        );
        setFormData((prev) => ({ ...prev, skills: next.join(', ') }));
    };

    const handleAddInputSkills = async () => {
        if (!skillQuery.trim()) return;
        const parts = skillQuery.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
        for (const p of parts) {
            await handleAddSkill(p);
        }
    };

    const matchingSkillSuggestions = useMemo(() => {
        const q = skillQuery.trim().toLowerCase();
        return globalSkills
            .filter((skill) => {
                const isSelected = selectedSkills.some((s) => s.toLowerCase() === skill.toLowerCase());
                if (isSelected) return false;
                if (!q) return true;
                return skill.toLowerCase().includes(q);
            })
            .slice(0, 10);
    }, [globalSkills, selectedSkills, skillQuery]);

    const isExactCustomMatch = useMemo(() => {
        const q = skillQuery.trim().toLowerCase();
        if (!q) return true;
        return globalSkills.some((s) => s.toLowerCase() === q);
    }, [globalSkills, skillQuery]);

    const popularSuggestions = useMemo(() => {
        const defaults = [
            'Lead Candid Photographer',
            'Cinematographer & DoP',
            'Licensed 4K/FPV Drone Pilot',
            'Gimbal & Steadicam Operator',
            'Senior Video Editor (Premiere/DaVinci)',
            'Creative Colorist & LUTs',
            'High-End Beauty & Skin Retoucher',
            'Studio Lighting & Strobe Technician',
        ];
        return defaults.filter(
            (s) => !selectedSkills.some((sel) => sel.toLowerCase() === s.toLowerCase())
        );
    }, [selectedSkills]);

    const canManageStaff = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);

    const fetchStaff = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/staff?search=${encodeURIComponent(search)}&status=all`);
            setStaff(res || []);
        } catch (err) {
            console.error('Failed to load staff list:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchStaff();
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    // Client-side filtering & sorting
    const filteredStaff = useMemo(() => {
        let list = [...staff];

        if (statusFilter !== 'all') {
            list = list.filter((s) => s.status === statusFilter);
        }

        if (skillFilter !== 'all') {
            list = list.filter((s) => (s.skills || '').toLowerCase().includes(skillFilter.toLowerCase()));
        }

        if (workloadFilter === 'with_shoots') {
            list = list.filter((s) => (s.projectTeam?.length || 0) > 0);
        } else if (workloadFilter === 'free') {
            list = list.filter((s) => (s.projectTeam?.length || 0) === 0);
        }

        list.sort((a, b) => {
            if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
            if (sortBy === 'code_asc') return (a.employeeCode || '').localeCompare(b.employeeCode || '');
            if (sortBy === 'shoots_count') return (b.projectTeam?.length || 0) - (a.projectTeam?.length || 0);
            return 0;
        });

        return list;
    }, [staff, statusFilter, skillFilter, workloadFilter, sortBy]);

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
        setExpandedRows(new Set(filteredStaff.map((s) => s.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setSkillFilter('all');
        setWorkloadFilter('all');
        setSortBy('name_asc');
    };

    const fetchNextCode = async () => {
        try {
            const res = await api.get('/staff/next-code');
            if (res?.nextCode) {
                setFormData((prev) => ({ ...prev, employeeCode: res.nextCode }));
            }
        } catch (err) {
            console.error('Failed to fetch next employee code', err);
            const words = (activeStudio?.studioName || 'ST').trim().split(/[\s\-_]+/);
            const pfx = words.length >= 2
                ? `${words[0][0]}${words[1][0]}`.toUpperCase()
                : (words[0]?.slice(0, 2).toUpperCase() || 'ST');
            setFormData((prev) => ({ ...prev, employeeCode: `${pfx}-A001` }));
        }
    };

    const handleOpenModal = () => {
        setFormData({ name: '', employeeCode: '', phone: '', email: '', skills: '', notes: '' });
        setFieldErrors({});
        setSkillQuery('');
        setShowSkillDropdown(false);
        fetchNextCode();
        setIsModalOpen(true);
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!canManageStaff) {
            alert('Only Studio Owners, Admins and Managers can add or modify crew members.');
            return;
        }

        const errors = {};
        if (!formData.name || formData.name.trim().length < 2) {
            errors.name = 'Full name is required (minimum 2 characters).';
        }

        const phoneErr = validatePhone(formData.phone, {
            required: false,
            fieldName: 'Phone number',
        });
        if (phoneErr) errors.phone = phoneErr;

        const emailErr = validateEmail(formData.email, {
            required: false,
            fieldName: 'Email address',
        });
        if (emailErr) errors.email = emailErr;

        if (!formData.phone?.trim() && !formData.email?.trim()) {
            errors.phone = 'Please provide at least a phone number or email address for the crew member.';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setFieldErrors({});
        try {
            await api.post('/staff', formData);
            setIsModalOpen(false);
            setFormData({ name: '', employeeCode: '', phone: '', email: '', skills: '', notes: '' });
            setSkillQuery('');
            fetchStaff();
            fetchSkills();
        } catch (err) {
            alert(err.message || 'Failed to create staff profile');
        }
    };

    const handleOpenEdit = (member) => {
        setEditingStaff(member);
        setEditFormData({
            name: member.name || '',
            phone: member.phone || '',
            email: member.email || '',
            skills: member.skills || '',
            notes: member.notes || '',
            status: member.status || 'active',
        });
        setEditError(null);
        setIsEditModalOpen(true);
    };

    const handleUpdateStaff = async (e) => {
        e.preventDefault();
        if (!editingStaff) return;
        setEditError(null);
        setEditSubmitting(true);
        try {
            await api.put(`/staff/${editingStaff.id}`, editFormData);
            setIsEditModalOpen(false);
            setEditingStaff(null);
            fetchStaff();
            fetchSkills();
        } catch (err) {
            setEditError(err.message || 'Failed to update crew member');
        } finally {
            setEditSubmitting(false);
        }
    };

    const handleOpenDelete = (member) => {
        setStaffToDelete(member);
        setDeleteError(null);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!staffToDelete) return;
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/staff/${staffToDelete.id}`);
            // Optimistically remove staff member from UI state immediately
            setStaff((prev) => prev.filter((s) => s.id !== staffToDelete.id));
            setIsDeleteModalOpen(false);
            setStaffToDelete(null);
            fetchStaff();
        } catch (err) {
            setDeleteError(err.message || 'Failed to remove staff member');
        } finally {
            setDeleteSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">
                        {canManageStaff ? 'Staff & Shoot Crew' : 'Crew Directory'}
                    </h1>
                    <p className="text-sm text-slate-400">
                        {canManageStaff
                            ? 'Manage photographers, drone pilots, lighting technicians, retouchers, and assignments.'
                            : 'View studio crew members, specializations, and shoot colleagues.'}
                    </p>
                </div>

                {canManageStaff ? (
                    <button
                        onClick={handleOpenModal}
                        className="px-4 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Add Staff Member
                    </button>
                ) : (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                        <Lock className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Photographer View (Directory Read-Only)</span>
                    </div>
                )}
            </div>

            {!canManageStaff && (
                <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>
                        As a <strong>{(activeRole || 'user').replace('_', ' ')}</strong>, you have access to shoot schedules and photo delivery workflows. Staff hiring and role assignments are managed by the studio administrator.
                    </span>
                </div>
            )}

            {/* Filter Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search by crew name, code, skills, or email..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Skill / Role Filter */}
                    <select
                        value={skillFilter}
                        onChange={(e) => setSkillFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Specializations</option>
                        {globalSkills.length > 0 ? (
                            globalSkills.map((sk) => (
                                <option key={sk} value={sk}>
                                    {sk}
                                </option>
                            ))
                        ) : (
                            <>
                                <option value="photographer">Photographers</option>
                                <option value="cinematographer">Cinematographers</option>
                                <option value="drone">Drone Pilots</option>
                                <option value="editor">Editors & Retouchers</option>
                                <option value="lighting">Lighting & Assistants</option>
                            </>
                        )}
                    </select>

                    {/* Workload Filter */}
                    <select
                        value={workloadFilter}
                        onChange={(e) => setWorkloadFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Workloads</option>
                        <option value="with_shoots">Assigned to Shoots (&gt; 0)</option>
                        <option value="free">Available / No Current Shoots</option>
                    </select>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Statuses</option>
                        <option value="active">Active Members</option>
                        <option value="inactive">Inactive / On Leave</option>
                    </select>
                </div>

                {/* Sub-toolbar: Counts & Expand / Collapse */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredStaff.length}</strong> crew member{filteredStaff.length === 1 ? '' : 's'}
                        </span>
                        {(search || statusFilter !== 'all' || skillFilter !== 'all' || workloadFilter !== 'all') && (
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

            {/* Staff Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredStaff.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <UserCheck className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No staff members found matching criteria.</p>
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
                                    <th className="px-4 py-3.5">Crew Member</th>
                                    <th className="px-4 py-3.5">Skills & Specializations</th>
                                    <th className="px-4 py-3.5">Phone Number</th>
                                    <th className="px-4 py-3.5">Email</th>
                                    <th className="px-4 py-3.5 text-center">Assigned Shoots</th>
                                    <th className="px-4 py-3.5 text-center">Status</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredStaff.map((member) => {
                                    const isExpanded = expandedRows.has(member.id);
                                    const shootAssignments = member.projectTeam || [];

                                    return (
                                        <React.Fragment key={member.id}>
                                            <tr
                                                onClick={() => toggleRow(member.id)}
                                                className={`transition-colors cursor-pointer group ${isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                    }`}
                                            >
                                                {/* Chevron */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand crew member details"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Employee Code */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                                                        {member.employeeCode || 'EMP-TBD'}
                                                    </span>
                                                </td>

                                                {/* Name */}
                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                                                        {member.name}
                                                    </div>
                                                </td>

                                                {/* Skills */}
                                                <td className="px-4 py-4">
                                                    {member.skills ? (
                                                        <div className="flex items-center gap-1.5 text-slate-300">
                                                            <Award className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                                            <span className="truncate max-w-[200px]">{member.skills}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-500 italic">General Crew</span>
                                                    )}
                                                </td>

                                                {/* Phone */}
                                                <td className="px-4 py-4 whitespace-nowrap text-slate-300">
                                                    {member.phone ? (
                                                        <a
                                                            href={`tel:${member.phone}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="hover:text-white hover:underline flex items-center gap-1"
                                                        >
                                                            <Phone className="w-3 h-3 text-slate-500" />
                                                            {member.phone}
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-500">N/A</span>
                                                    )}
                                                </td>

                                                {/* Email */}
                                                <td className="px-4 py-4 whitespace-nowrap text-slate-400">
                                                    {member.email ? (
                                                        <a
                                                            href={`mailto:${member.email}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="hover:text-white hover:underline flex items-center gap-1 truncate max-w-[180px]"
                                                        >
                                                            <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                                                            <span className="truncate">{member.email}</span>
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-500">N/A</span>
                                                    )}
                                                </td>

                                                {/* Assigned Shoots Count */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 font-semibold text-slate-300">
                                                        <Calendar className="w-3 h-3 text-indigo-400" />
                                                        {shootAssignments.length} Shoot{shootAssignments.length === 1 ? '' : 's'}
                                                    </span>
                                                </td>

                                                {/* Status */}
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <Badge variant={member.status === 'active' ? 'success' : 'neutral'} size="sm">
                                                        {member.status}
                                                    </Badge>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            title="Edit Staff Member"
                                                            onClick={() => handleOpenEdit(member)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition cursor-pointer"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Delete Staff"
                                                            onClick={() => handleOpenDelete(member)}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 transition cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        {member.phone && (
                                                            <a
                                                                href={`tel:${member.phone}`}
                                                                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 transition-all inline-flex items-center gap-1.5"
                                                            >
                                                                <Phone className="w-3 h-3" />
                                                                <span>Call</span>
                                                            </a>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={9} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Roster Header */}
                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                                                <div className="flex flex-wrap items-center gap-4 text-slate-300">
                                                                    <span>
                                                                        Crew Profile: <strong className="text-white">{member.name}</strong>
                                                                    </span>
                                                                    {member.skills && (
                                                                        <span>
                                                                            Specializations: <strong className="text-indigo-400">{member.skills}</strong>
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    {member.phone && (
                                                                        <a
                                                                            href={`tel:${member.phone}`}
                                                                            className="px-2.5 py-1 bg-slate-900 border border-slate-800 text-slate-300 hover:text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                                                        >
                                                                            <Phone className="w-3 h-3 text-emerald-400" />
                                                                            Call {member.phone}
                                                                        </a>
                                                                    )}
                                                                    {member.email && (
                                                                        <a
                                                                            href={`mailto:${member.email}`}
                                                                            className="px-2.5 py-1 bg-slate-900 border border-slate-800 text-slate-300 hover:text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                                                        >
                                                                            <Mail className="w-3 h-3 text-sky-400" />
                                                                            Email
                                                                        </a>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {/* Assigned Shoots Sub-Table */}
                                                            <div>
                                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 mb-2 flex items-center gap-1.5">
                                                                    <Calendar className="w-3.5 h-3.5" />
                                                                    Shoot Event Assignments ({shootAssignments.length})
                                                                </h4>

                                                                {shootAssignments.length === 0 ? (
                                                                    <p className="text-xs text-slate-500 italic py-2">
                                                                        No active shoot assignments. This team member is available for booking.
                                                                    </p>
                                                                ) : (
                                                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Project</th>
                                                                                    <th className="px-3.5 py-2">Shoot Event</th>
                                                                                    <th className="px-3.5 py-2">Shoot Date</th>
                                                                                    <th className="px-3.5 py-2">Assigned Role</th>
                                                                                    <th className="px-3.5 py-2 text-right">Action</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                                {shootAssignments.map((tm) => (
                                                                                    <tr key={tm.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                                                            {tm.projectEvent?.project?.name}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-slate-300">
                                                                                            {tm.projectEvent?.eventType}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-indigo-300 whitespace-nowrap">
                                                                                            {safeFormatDate(tm.projectEvent?.eventDate, 'dd MMM yyyy', 'N/A')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5">
                                                                                            <span className="font-semibold text-purple-300 capitalize">
                                                                                                {tm.role?.replace('_', ' ')}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                                                            <Link
                                                                                                href={`/projects/${tm.projectEvent?.projectId}`}
                                                                                                className="text-xs text-indigo-400 hover:underline inline-flex items-center gap-1"
                                                                                            >
                                                                                                <span>View Shoot</span>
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

                                                            {/* Internal Notes */}
                                                            {member.notes && (
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 shadow-sm">
                                                                    <strong className="text-slate-200">Internal Crew Notes: </strong>
                                                                    {member.notes}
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

            {/* Add Staff Modal (Only for managers/owners) */}
            {canManageStaff && (
                <Modal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    title="Add Staff Member Profile"
                    subtitle="Register photographer, editor, retoucher or crew assistant."
                >
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name *</label>
                            <input
                                required
                                placeholder="e.g. Karan Patel"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-semibold text-slate-300">
                                        Employee Code
                                    </label>
                                    <span className="text-[10px] text-indigo-400 font-semibold tracking-wide flex items-center gap-1">
                                        Auto-Generated
                                    </span>
                                </div>
                                <div className="relative">
                                    <input
                                        placeholder="e.g. SM-A001"
                                        value={formData.employeeCode}
                                        onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value.toUpperCase() })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 pr-14 text-xs font-mono font-bold text-indigo-300 focus:outline-none focus:border-indigo-500 tracking-wider uppercase"
                                    />
                                    <button
                                        type="button"
                                        onClick={fetchNextCode}
                                        title="Regenerate next sequential code"
                                        className="absolute right-2 top-2 text-[10px] font-semibold text-indigo-400 hover:text-white bg-indigo-500/15 hover:bg-indigo-600 border border-indigo-500/30 px-2 py-0.5 rounded-lg cursor-pointer transition-all"
                                    >
                                        Auto
                                    </button>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-1">
                                    Format: [Studio Initials]-[Series A-Z][001-999] (e.g. SM-A001, SM-A999 → SM-B001)
                                </p>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Phone Number
                                </label>
                                <PhoneInput
                                    value={formData.phone}
                                    onChange={(val) => {
                                        setFormData((prev) => ({ ...prev, phone: val }));
                                        if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: null }));
                                    }}
                                    error={fieldErrors.phone}
                                    defaultCountry="+91"
                                    placeholder="98888 55555"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                            <input
                                type="email"
                                placeholder="crew@auralumina.com"
                                value={formData.email}
                                onChange={(e) => {
                                    setFormData({ ...formData, email: e.target.value });
                                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: null }));
                                }}
                                className={`w-full bg-white dark:bg-slate-950 border ${
                                    fieldErrors.email ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
                                } rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500`}
                            />
                            {fieldErrors.email && (
                                <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{fieldErrors.email}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    Skills & Specializations
                                </label>
                                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-amber-500" />
                                    <span>Shared Global DB</span>
                                </span>
                            </div>

                            {/* Active Tag Badges */}
                            {selectedSkills.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl">
                                    {selectedSkills.map((sk) => (
                                        <span
                                            key={sk}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300"
                                        >
                                            <Award className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                            <span>{sk}</span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSkill(sk)}
                                                title={`Remove ${sk}`}
                                                className="text-indigo-400 hover:text-red-600 dark:hover:text-red-400 p-0.5 rounded-full hover:bg-red-500/10 cursor-pointer transition-colors"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Searchable Input + Dropdown */}
                            <div className="relative">
                                <div className="flex items-center gap-2">
                                    <div className="relative flex-1">
                                        <input
                                            type="text"
                                            placeholder="Type or select skill... (e.g. Drone Pilot, Colorist, Candid)"
                                            value={skillQuery}
                                            onChange={(e) => {
                                                setSkillQuery(e.target.value);
                                                setShowSkillDropdown(true);
                                            }}
                                            onFocus={() => setShowSkillDropdown(true)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleAddInputSkills();
                                                }
                                            }}
                                            className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 pr-8 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                                        />
                                        {skillQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSkillQuery('')}
                                                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAddInputSkills}
                                        disabled={!skillQuery.trim() || isSavingSkill}
                                        className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-indigo-600/20 shrink-0"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>{isSavingSkill ? 'Saving...' : 'Add'}</span>
                                    </button>
                                </div>

                                {/* Autocomplete Suggestions Dropdown */}
                                {showSkillDropdown && (matchingSkillSuggestions.length > 0 || (!isExactCustomMatch && skillQuery.trim())) && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setShowSkillDropdown(false)}
                                        />
                                        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl shadow-2xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 backdrop-blur-md">
                                            {/* Auto-learn custom skill option */}
                                            {!isExactCustomMatch && skillQuery.trim() && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleAddSkill(skillQuery)}
                                                    className="w-full text-left px-3.5 py-2.5 text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer group"
                                                >
                                                    <span className="flex items-center gap-2">
                                                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                        <span>
                                                            Add new: <strong className="font-bold">"{skillQuery.trim()}"</strong>
                                                        </span>
                                                    </span>
                                                    <span className="text-[10px] text-indigo-600 group-hover:text-white dark:text-indigo-400 font-semibold uppercase tracking-wider">
                                                        Save to Platform DB
                                                    </span>
                                                </button>
                                            )}

                                            {matchingSkillSuggestions.map((s) => (
                                                <button
                                                    type="button"
                                                    key={s}
                                                    onClick={() => handleAddSkill(s)}
                                                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer"
                                                >
                                                    <span className="flex items-center gap-2">
                                                        <Award className="w-3.5 h-3.5 text-slate-400" />
                                                        <span className="font-medium">{s}</span>
                                                    </span>
                                                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">+ Add</span>
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Popular Suggestions Quick Pills */}
                            {popularSuggestions.length > 0 && (
                                <div className="space-y-1 pt-1">
                                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                                        Popular Specializations:
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {popularSuggestions.slice(0, 6).map((ps) => (
                                            <button
                                                type="button"
                                                key={ps}
                                                onClick={() => handleAddSkill(ps)}
                                                className="text-[11px] bg-slate-100 hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 hover:text-indigo-700 dark:text-slate-300 dark:hover:text-white border border-slate-200 hover:border-indigo-300 dark:border-slate-800 dark:hover:border-indigo-500/40 px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-all font-medium"
                                            >
                                                <Plus className="w-2.5 h-2.5 text-indigo-600 dark:text-indigo-400" />
                                                <span>{ps}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                            >
                                Save Profile
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* EDIT STAFF MODAL */}
            {isEditModalOpen && (
                <Modal
                    isOpen={isEditModalOpen}
                    onClose={() => {
                        setIsEditModalOpen(false);
                        setEditingStaff(null);
                    }}
                    title="Edit Crew Member"
                    subtitle={`Update contact details, skills, or status for "${editingStaff?.name || 'Staff'}".`}
                    maxWidth="md"
                >
                    <form onSubmit={handleUpdateStaff} className="space-y-4">
                        {editError && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                                {editError}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name *</label>
                            <input
                                required
                                value={editFormData.name}
                                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
                                <input
                                    value={editFormData.phone}
                                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                                <input
                                    type="email"
                                    value={editFormData.email}
                                    onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Primary Role / Skills</label>
                                <input
                                    placeholder="e.g. Lead Photographer, Drone"
                                    value={editFormData.skills}
                                    onChange={(e) => setEditFormData({ ...editFormData, skills: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                                <select
                                    value={editFormData.status}
                                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive / On Leave</option>
                                </select>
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
                                    setEditingStaff(null);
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
                        setStaffToDelete(null);
                        setDeleteError(null);
                    }
                }}
                title="Delete Crew Member"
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
                                Permanently delete staff member{' '}
                                <span className="text-rose-400 font-bold">"{staffToDelete?.name}"</span>?
                            </p>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                This will physically delete this crew profile, unlinking past gear allocations and team assignments directly from the database.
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
                                setStaffToDelete(null);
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
