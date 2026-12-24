'use client';
import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import {
    Handshake,
    Plus,
    Search,
    Calendar,
    MapPin,
    Clock,
    DollarSign,
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Camera,
    Video,
    Layers,
    ShieldCheck,
    Truck,
    RotateCcw,
    FileText,
    CreditCard,
    Users,
    Building2,
    Sparkles,
    Trash2,
    Edit,
    RefreshCw,
    UserCheck,
    Briefcase,
    FolderKanban,
    Phone,
    Mail,
    ExternalLink,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { format } from 'date-fns';
import { safeFormatDate, safeToISOString } from '../utils/date';

// 1-Click Presets for Quick Adding Human Resources & Gear
const HUMAN_RESOURCE_PRESETS = [
    { type: 'photographer', name: 'Lead Candid Photographer', rate: 12000, icon: Camera },
    { type: 'photographer', name: 'Traditional Photographer', rate: 8000, icon: Camera },
    { type: 'videographer', name: 'Lead Cinematographer', rate: 15000, icon: Video },
    { type: 'drone', name: 'Drone Pilot & Aerial Operator', rate: 10000, icon: Truck },
    { type: 'lighting', name: 'Lighting Assistant / Gaffer', rate: 5000, icon: Sparkles },
    { type: 'other', name: 'Second Shooter / Assistant', rate: 6000, icon: Users },
];

const EQUIPMENT_PRESETS = [
    { type: 'camera', name: 'Sony FX3 Cinema Line Body', rate: 5000, icon: Camera },
    { type: 'lens', name: 'Sony GM 70-200mm f/2.8 OSS II', rate: 2500, icon: Layers },
    { type: 'lens', name: 'Sony GM 24-70mm f/2.8 II', rate: 2000, icon: Layers },
    { type: 'drone', name: 'DJI Mavic 3 Pro Cine Kit', rate: 6000, icon: Truck },
    { type: 'lighting', name: 'Godox / Aputure 300W Strobe Kit', rate: 3000, icon: Sparkles },
    { type: 'other', name: 'Wireless Audio / Gimbal Kit', rate: 2000, icon: Briefcase },
];

const CONDITION_OPTIONS = [
    { value: 'new', label: 'Brand New (Mint)' },
    { value: 'excellent', label: 'Excellent (Clean & Ready)' },
    { value: 'good', label: 'Good (Normal Wear)' },
    { value: 'fair', label: 'Fair (Minor Scuffs)' },
    { value: 'damaged', label: 'Damaged / Needs Service' },
];

export const ResourceSharing = () => {
    const { theme } = useTheme();

    // Main navigation tabs: 'all' | 'crew' | 'gear' | 'partners' | 'payments'
    const [activeTab, setActiveTab] = useState('all');
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    // Data lists
    const [dashboardMetrics, setDashboardMetrics] = useState(null);
    const [requests, setRequests] = useState([]);
    const [partners, setPartners] = useState([]);
    const [studioProjects, setStudioProjects] = useState([]);
    const [clients, setClients] = useState([]);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedSharedClientId, setSelectedSharedClientId] = useState('all');

    // Modals
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
    const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
    const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [selectedAllocation, setSelectedAllocation] = useState(null);

    // Edit Request Modal State
    const [isEditRequestModalOpen, setIsEditRequestModalOpen] = useState(false);
    const [editingRequest, setEditingRequest] = useState(null);
    const [editRequestForm, setEditRequestForm] = useState({
        title: '',
        startDate: '',
        endDate: '',
        callTime: '',
        venueLocation: '',
        totalAmount: '',
        notes: '',
        status: 'approved',
    });

    // Edit Partner Modal State
    const [isEditPartnerModalOpen, setIsEditPartnerModalOpen] = useState(false);
    const [editingPartner, setEditingPartner] = useState(null);
    const [editPartnerForm, setEditPartnerForm] = useState({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
        city: 'Bengaluru',
        notes: '',
        status: 'active',
    });

    // Edit Payment Modal State
    const [isEditPaymentModalOpen, setIsEditPaymentModalOpen] = useState(false);
    const [editingPayment, setEditingPayment] = useState(null);
    const [editPaymentForm, setEditPaymentForm] = useState({
        amount: '',
        paymentType: 'milestone',
        paymentMethod: 'upi',
        transactionReference: '',
        notes: '',
        paymentDate: '',
    });

    // Quick inline partner toggle inside Add Resource modal
    const [showInlineAddPartner, setShowInlineAddPartner] = useState(false);
    const [inlinePartner, setInlinePartner] = useState({ name: '', contactPerson: '', phone: '', city: 'Bengaluru' });

    // Client & Project mode inside Add Resource modal (Existing vs New)
    const [isNewClientMode, setIsNewClientMode] = useState(false);
    const [isNewProjectMode, setIsNewProjectMode] = useState(false);

    // Available resources for allocation
    const [availableResources, setAvailableResources] = useState({ staff: [], assets: [] });
    const [loadingResources, setLoadingResources] = useState(false);
    const [customAssigneeMode, setCustomAssigneeMode] = useState(false);

    // Add Shared Resource Form State
    const [requestForm, setRequestForm] = useState({
        partnerId: '',
        projectId: '',
        projectName: '',
        projectType: 'wedding',
        clientId: '',
        clientName: '',
        clientPhone: '',
        clientEmail: '',
        clientAddress: '',
        title: '',
        startDate: new Date().toISOString().slice(0, 16),
        endDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
        callTime: '07:30 AM',
        shootLocation: '',
        specialInstructions: '',
        status: 'accepted', // Confirmed directly
        chargeType: 'daily',
        totalAmount: 12000,
        items: [
            { resourceType: 'photographer', itemName: 'Lead Candid Photographer', quantity: 1, agreedRate: 12000, rateUnit: 'per_day' }
        ],
    });

    // Partner Form State
    const [partnerForm, setPartnerForm] = useState({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
        city: 'Bengaluru',
        notes: '',
        partnerStudioId: '',
    });

    // Allocation Form State
    const [allocationForm, setAllocationForm] = useState({
        sharingItemId: '',
        resourceType: 'staff',
        staffProfileId: '',
        assetId: '',
        assignedName: '',
        handoverCondition: 'excellent',
        conditionNotes: '',
    });

    // Handover / Return Form State
    const [handoverForm, setHandoverForm] = useState({
        actionType: 'handover', // 'handover' | 'return'
        handoverCondition: 'excellent',
        returnCondition: 'good',
        conditionNotes: '',
        handoverAt: new Date().toISOString().slice(0, 16),
        returnAt: new Date().toISOString().slice(0, 16),
    });

    // Payment Form State
    const [paymentForm, setPaymentForm] = useState({
        amount: '',
        paymentType: 'advance',
        paymentMethod: 'upi',
        transactionReference: '',
        notes: '',
        paymentDate: new Date().toISOString().slice(0, 10),
    });

    // In-App Confirm Delete Modal State
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: null,
    });

    // Initial Data Fetch
    const fetchAllData = async () => {
        try {
            setLoading(true);
            setErrorMessage('');

            const [dashRes, reqsRes, partnersRes, projectsRes, clientsRes] = await Promise.all([
                api.get('/sharing/dashboard').catch(() => null),
                api.get('/sharing/requests').catch(() => []),
                api.get('/sharing/partners').catch(() => []),
                api.get('/projects?limit=50').catch(() => []),
                api.get('/clients?clientType=shared_resource&status=all').catch(() => []),
            ]);

            const rawReqs = Array.isArray(reqsRes) ? reqsRes : (Array.isArray(reqsRes?.data) ? reqsRes.data : []);
            const rawPartners = Array.isArray(partnersRes) ? partnersRes : (Array.isArray(partnersRes?.data) ? partnersRes.data : []);
            const rawProjects = Array.isArray(projectsRes) ? projectsRes : (Array.isArray(projectsRes?.data) ? projectsRes.data : []);
            const rawClients = Array.isArray(clientsRes) ? clientsRes : (Array.isArray(clientsRes?.data) ? clientsRes.data : []);

            setDashboardMetrics(dashRes);
            setRequests(rawReqs);
            setPartners(rawPartners);
            setStudioProjects(rawProjects);
            setClients(rawClients);
        } catch (err) {
            console.error('Error fetching sharing data:', err);
            setErrorMessage(err.message || 'Failed to load resource sharing data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllData();
    }, []);

    // Extract only shared resource clients and projects
    const sharedClients = useMemo(() => {
        const raw = Array.isArray(clients) ? clients : [];
        const clientMap = new Map();
        raw.forEach((c) => {
            if (c && c.id) clientMap.set(c.id, c);
        });
        // Also ensure any client attached to requests is accessible
        (requests || []).forEach((r) => {
            if (r.client && r.client.id && !clientMap.has(r.client.id)) {
                clientMap.set(r.client.id, r.client);
            }
        });
        return Array.from(clientMap.values());
    }, [clients, requests]);

    const sharedProjects = useMemo(() => {
        const raw = Array.isArray(studioProjects) ? studioProjects : [];
        return raw.filter((p) => p.isShared || p.client?.clientType === 'shared_resource' || requests.some((r) => r.projectId === p.id));
    }, [studioProjects, requests]);

    // Filtered requests based on active tab, status, shared client & search query
    const filteredRequests = useMemo(() => {
        return requests.filter((r) => {
            // Tab filtering
            if (activeTab === 'crew') {
                const hasCrew = r.items?.some((it) => ['photographer', 'videographer', 'drone', 'lighting', 'other'].includes(it.resourceType))
                    || r.allocations?.some((a) => a.resourceType === 'staff');
                if (!hasCrew) return false;
            } else if (activeTab === 'gear') {
                const hasGear = r.items?.some((it) => ['camera', 'lens', 'lighting', 'drone', 'other'].includes(it.resourceType))
                    || r.allocations?.some((a) => a.resourceType === 'equipment');
                if (!hasGear) return false;
            }

            // Status filtering
            if (statusFilter !== 'all' && r.status !== statusFilter) return false;

            // Shared Client filtering
            if (selectedSharedClientId !== 'all') {
                if (r.clientId !== selectedSharedClientId) return false;
            }

            // Search query
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = r.title?.toLowerCase().includes(q);
                const matchPartner = r.partner?.name?.toLowerCase().includes(q);
                const matchLocation = r.shootLocation?.toLowerCase().includes(q);
                const matchItem = r.items?.some((it) => it.itemName?.toLowerCase().includes(q));
                const matchClient = r.client?.name?.toLowerCase().includes(q) || r.clientName?.toLowerCase().includes(q);
                if (!matchTitle && !matchPartner && !matchLocation && !matchItem && !matchClient) return false;
            }

            return true;
        });
    }, [requests, activeTab, statusFilter, selectedSharedClientId, searchQuery]);

    // Add preset resource with 1 click
    const handleAddPreset = (preset) => {
        setRequestForm((prev) => {
            const newItems = [
                ...prev.items,
                {
                    resourceType: preset.type,
                    itemName: preset.name,
                    quantity: 1,
                    estimatedDuration: 'Full Day Shoot',
                    specifications: '',
                    agreedRate: preset.rate || 0,
                    rateUnit: 'per_day',
                },
            ];
            const updatedTotal = newItems.reduce((sum, it) => sum + (Number(it.agreedRate || 0) * (it.quantity || 1)), 0);
            return {
                ...prev,
                items: newItems,
                totalAmount: updatedTotal,
            };
        });
    };

    const handleRemoveItem = (index) => {
        setRequestForm((prev) => {
            const newItems = prev.items.filter((_, idx) => idx !== index);
            const updatedTotal = newItems.reduce((sum, it) => sum + (Number(it.agreedRate || 0) * (it.quantity || 1)), 0);
            return {
                ...prev,
                items: newItems,
                totalAmount: updatedTotal,
            };
        });
    };

    const handleItemChange = (index, field, value) => {
        setRequestForm((prev) => {
            const updated = [...prev.items];
            updated[index] = { ...updated[index], [field]: value };
            const updatedTotal = updated.reduce((sum, it) => sum + (Number(it.agreedRate || 0) * (it.quantity || 1)), 0);
            return { ...prev, items: updated, totalAmount: updatedTotal };
        });
    };

    // Auto-fill dates, title & client from selected project
    const handleProjectSelect = (projId) => {
        if (!projId) {
            setRequestForm((prev) => ({ ...prev, projectId: '' }));
            return;
        }
        const projList = Array.isArray(studioProjects) ? studioProjects : [];
        const proj = projList.find((p) => p.id === projId);
        if (proj) {
            const startDateStr = proj.bookingDate ? (safeToISOString(proj.bookingDate, new Date().toISOString()).slice(0, 16)) : new Date().toISOString().slice(0, 16);
            setRequestForm((prev) => ({
                ...prev,
                projectId: proj.id,
                title: prev.title || `${proj.name} - Shared Crew & Gear`,
                startDate: prev.startDate || startDateStr,
                endDate: prev.endDate || startDateStr,
                clientId: proj.client?.id || prev.clientId,
                clientName: proj.client?.name || prev.clientName,
                clientPhone: proj.client?.phone || prev.clientPhone,
                clientEmail: proj.client?.email || prev.clientEmail,
            }));
            if (proj.client) {
                setIsNewClientMode(false);
            }
        }
    };

    // Client Selection Handler
    const handleClientSelect = (clientId) => {
        if (!clientId) {
            setRequestForm((prev) => ({ ...prev, clientId: '', clientName: '', clientPhone: '', clientEmail: '' }));
            return;
        }
        const c = clients.find((item) => item.id === clientId);
        if (c) {
            setRequestForm((prev) => ({
                ...prev,
                clientId: c.id,
                clientName: c.name,
                clientPhone: c.phone || '',
                clientEmail: c.email || '',
            }));
        }
    };

    // Quick inline partner creation if user types partner on the fly
    const handleInlineAddPartner = async () => {
        if (!inlinePartner.name.trim() || !inlinePartner.contactPerson.trim()) {
            setErrorMessage('Please provide Partner Name and Contact Person.');
            return;
        }
        try {
            setActionLoading(true);
            setErrorMessage('');
            const res = await api.post('/sharing/partners', {
                name: inlinePartner.name.trim(),
                contactPerson: inlinePartner.contactPerson.trim(),
                phone: inlinePartner.phone.trim() || null,
                city: inlinePartner.city?.trim() || 'Bengaluru',
            });
            const newPartner = res?.data || res;
            setPartners((prev) => [...prev, newPartner]);
            setRequestForm((prev) => ({ ...prev, partnerId: newPartner.id }));
            setShowInlineAddPartner(false);
            setInlinePartner({ name: '', contactPerson: '', phone: '', city: 'Bengaluru' });
            setSuccessMessage(`Partner studio "${newPartner.name}" added and selected!`);
        } catch (err) {
            setErrorMessage(err.message || 'Failed to add partner studio');
        } finally {
            setActionLoading(false);
        }
    };

    // Submit Direct Shared Resource Creation
    const handleCreateResource = async (e) => {
        e.preventDefault();
        try {
            if (!requestForm.partnerId) {
                setErrorMessage('Please select or add a partner studio / vendor.');
                return;
            }
            if (requestForm.items.length === 0) {
                setErrorMessage('Please add at least one crew member or equipment item.');
                return;
            }

            if (isNewClientMode && !requestForm.clientName?.trim()) {
                setErrorMessage('Please enter the client full name for the shared client.');
                return;
            }

            if (isNewProjectMode && !requestForm.projectName?.trim() && !requestForm.title?.trim()) {
                setErrorMessage('Please enter a project title for the shared project.');
                return;
            }

            setActionLoading(true);
            setErrorMessage('');

            await api.post('/sharing/requests', {
                ...requestForm,
                // Client payload
                createNewClient: isNewClientMode,
                clientId: isNewClientMode ? null : (requestForm.clientId?.trim() || null),
                clientName: isNewClientMode ? requestForm.clientName?.trim() : (requestForm.clientName?.trim() || undefined),
                clientPhone: isNewClientMode ? requestForm.clientPhone?.trim() : (requestForm.clientPhone?.trim() || undefined),
                clientEmail: isNewClientMode ? requestForm.clientEmail?.trim() : (requestForm.clientEmail?.trim() || undefined),
                clientAddress: isNewClientMode ? requestForm.clientAddress?.trim() : undefined,
                // Project payload
                createNewProject: isNewProjectMode,
                projectId: isNewProjectMode ? null : (requestForm.projectId?.trim() || null),
                projectName: isNewProjectMode ? (requestForm.projectName?.trim() || requestForm.title?.trim()) : undefined,
                projectType: isNewProjectMode ? (requestForm.projectType || 'wedding') : undefined,
                status: requestForm.status || 'accepted',
            });

            // Invalidate caches so clients, projects and sharing registries update instantly
            api.invalidateCache('/clients');
            api.invalidateCache('/projects');
            api.invalidateCache('/sharing');

            setIsCreateModalOpen(false);
            setIsNewProjectMode(false);
            setIsNewClientMode(false);
            setRequestForm({
                partnerId: '',
                projectId: '',
                projectName: '',
                projectType: 'wedding',
                clientId: '',
                clientName: '',
                clientPhone: '',
                clientEmail: '',
                clientAddress: '',
                title: '',
                startDate: new Date().toISOString().slice(0, 16),
                endDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
                callTime: '07:30 AM',
                shootLocation: '',
                specialInstructions: '',
                status: 'accepted',
                chargeType: 'daily',
                totalAmount: 12000,
                items: [
                    { resourceType: 'photographer', itemName: 'Lead Candid Photographer', quantity: 1, agreedRate: 12000, rateUnit: 'per_day' }
                ],
            });
            setSuccessMessage('Shared resource collaboration, client & project recorded successfully!');
            await fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to save shared resource record');
        } finally {
            setActionLoading(false);
        }
    };

    // Submit Standalone Partner Creation
    const handleCreatePartner = async (e) => {
        e.preventDefault();
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.post('/sharing/partners', partnerForm);
            setIsPartnerModalOpen(false);
            setPartnerForm({
                name: '',
                contactPerson: '',
                phone: '',
                email: '',
                address: '',
                city: 'Bengaluru',
                notes: '',
                partnerStudioId: '',
            });
            setSuccessMessage('Partner studio added successfully!');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to add partner studio');
        } finally {
            setActionLoading(false);
        }
    };

    // Direct Status Change (Confirmed, On Shoot, Completed, Cancelled)
    const handleUpdateStatus = async (reqId, newStatus) => {
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.put(`/sharing/requests/${reqId}/status`, {
                status: newStatus,
            });
            setSuccessMessage(`Status updated to ${newStatus.replace('_', ' ')}`);
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to update status');
        } finally {
            setActionLoading(false);
        }
    };

    // Delete Record
    const handleDeleteRequest = (reqId, title) => {
        setConfirmModal({
            isOpen: true,
            title: 'Delete Sharing Request',
            message: `Are you sure you want to permanently delete sharing record "${title || 'Request'}" from the database?`,
            onConfirm: async () => {
                try {
                    setActionLoading(true);
                    setErrorMessage('');
                    await api.delete(`/sharing/requests/${reqId}`);
                    setRequests((prev) => prev.filter((r) => r.id !== reqId));
                    setSuccessMessage('Resource record removed permanently from database');
                    fetchAllData();
                } catch (err) {
                    setErrorMessage(err.message || 'Failed to delete record');
                } finally {
                    setActionLoading(false);
                }
            },
        });
    };

    // Edit Request Handlers
    const handleOpenEditRequest = (req) => {
        setEditingRequest(req);
        setEditRequestForm({
            title: req.title || '',
            startDate: req.startDate ? safeToISOString(req.startDate).slice(0, 16) : '',
            endDate: req.endDate ? safeToISOString(req.endDate).slice(0, 16) : '',
            callTime: req.callTime || '',
            venueLocation: req.venueLocation || '',
            totalAmount: req.totalAmount ? String(req.totalAmount) : '',
            notes: req.notes || '',
            status: req.status || 'approved',
        });
        setIsEditRequestModalOpen(true);
    };

    const handleUpdateSharingRequest = async (e) => {
        e.preventDefault();
        if (!editingRequest) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.put(`/sharing/requests/${editingRequest.id}`, {
                title: editRequestForm.title,
                startDate: editRequestForm.startDate,
                endDate: editRequestForm.endDate,
                callTime: editRequestForm.callTime,
                venueLocation: editRequestForm.venueLocation,
                totalAmount: editRequestForm.totalAmount ? Number(editRequestForm.totalAmount) : undefined,
                notes: editRequestForm.notes,
                status: editRequestForm.status,
            });
            setIsEditRequestModalOpen(false);
            setEditingRequest(null);
            setSuccessMessage('Sharing request updated successfully');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to update sharing request');
        } finally {
            setActionLoading(false);
        }
    };

    // Allocation Handlers
    const handleDeleteAllocation = (allocId) => {
        setConfirmModal({
            isOpen: true,
            title: 'Remove Resource Allocation',
            message: 'Are you sure you want to remove this allocated crew or gear from the project?',
            onConfirm: async () => {
                try {
                    setActionLoading(true);
                    setErrorMessage('');
                    await api.delete(`/sharing/allocations/${allocId}`);
                    setSuccessMessage('Resource allocation removed successfully');
                    fetchAllData();
                } catch (err) {
                    setErrorMessage(err.message || 'Failed to remove allocation');
                } finally {
                    setActionLoading(false);
                }
            },
        });
    };

    // Partner Handlers
    const handleOpenEditPartner = (partner) => {
        setEditingPartner(partner);
        setEditPartnerForm({
            name: partner.name || '',
            contactPerson: partner.contactPerson || '',
            phone: partner.phone || '',
            email: partner.email || '',
            address: partner.address || '',
            city: partner.city || 'Bengaluru',
            notes: partner.notes || '',
            status: partner.status || 'active',
        });
        setIsEditPartnerModalOpen(true);
    };

    const handleUpdatePartner = async (e) => {
        e.preventDefault();
        if (!editingPartner) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.put(`/sharing/partners/${editingPartner.id}`, editPartnerForm);
            setIsEditPartnerModalOpen(false);
            setEditingPartner(null);
            setSuccessMessage('Partner studio details updated successfully');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to update partner');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeletePartner = (partner) => {
        setConfirmModal({
            isOpen: true,
            title: 'Delete Partner Studio',
            message: `Are you sure you want to permanently delete partner studio "${partner.name}" and all associated sharing records from the database?`,
            onConfirm: async () => {
                try {
                    setActionLoading(true);
                    setErrorMessage('');
                    await api.delete(`/sharing/partners/${partner.id}`);
                    setPartners((prev) => prev.filter((p) => p.id !== partner.id));
                    setSuccessMessage('Partner studio deleted successfully');
                    fetchAllData();
                } catch (err) {
                    setErrorMessage(err.message || 'Failed to remove partner studio');
                } finally {
                    setActionLoading(false);
                }
            },
        });
    };

    // Payment Handlers
    const handleOpenEditPayment = (payment) => {
        setEditingPayment(payment);
        setEditPaymentForm({
            amount: payment.amount ? String(payment.amount) : '',
            paymentType: payment.paymentType || 'milestone',
            paymentMethod: payment.paymentMethod || 'upi',
            transactionReference: payment.transactionReference || '',
            notes: payment.notes || '',
            paymentDate: payment.paymentDate ? safeFormatDate(payment.paymentDate, 'yyyy-MM-dd', '') : '',
        });
        setIsEditPaymentModalOpen(true);
    };

    const handleUpdatePayment = async (e) => {
        e.preventDefault();
        if (!editingPayment) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.put(`/sharing/payments/${editingPayment.id}`, {
                amount: editPaymentForm.amount ? Number(editPaymentForm.amount) : undefined,
                paymentType: editPaymentForm.paymentType,
                paymentMethod: editPaymentForm.paymentMethod,
                transactionReference: editPaymentForm.transactionReference,
                notes: editPaymentForm.notes,
                paymentDate: editPaymentForm.paymentDate,
            });
            setIsEditPaymentModalOpen(false);
            setEditingPayment(null);
            setSuccessMessage('Payment entry updated successfully');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to update payment');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeletePayment = (payment) => {
        setConfirmModal({
            isOpen: true,
            title: 'Delete Payment Entry',
            message: `Are you sure you want to permanently delete this payment entry of ${formatINR(payment.amount)} from the database?`,
            onConfirm: async () => {
                try {
                    setActionLoading(true);
                    setErrorMessage('');
                    await api.delete(`/sharing/payments/${payment.id}`);
                    setSuccessMessage('Payment entry deleted successfully');
                    fetchAllData();
                } catch (err) {
                    setErrorMessage(err.message || 'Failed to delete payment');
                } finally {
                    setActionLoading(false);
                }
            },
        });
    };

    // Open Allocation Modal & fetch live resource availability
    const openAllocateModal = async (req) => {
        setSelectedRequest(req);
        setCustomAssigneeMode(false);
        setAllocationForm({
            sharingItemId: req.items?.[0]?.id || '',
            resourceType: 'staff',
            staffProfileId: '',
            assetId: '',
            assignedName: '',
            handoverCondition: 'excellent',
            conditionNotes: '',
        });
        setIsAllocateModalOpen(true);
        try {
            setLoadingResources(true);
            const res = await api.get(`/sharing/resources/available?startDate=${req.startDate}&endDate=${req.endDate}`);
            setAvailableResources(res || { staff: [], assets: [] });
        } catch (err) {
            console.error('Error fetching available resources:', err);
        } finally {
            setLoadingResources(false);
        }
    };

    const handleAllocateSubmit = async (e) => {
        e.preventDefault();
        if (!selectedRequest) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.post(`/sharing/requests/${selectedRequest.id}/allocate`, allocationForm);
            setIsAllocateModalOpen(false);
            setSuccessMessage('Resource allocated successfully with schedule check!');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Allocation failed');
        } finally {
            setActionLoading(false);
        }
    };

    // Open Handover / Return Modal
    const openHandoverModal = (req, alloc, actionType) => {
        setSelectedRequest(req);
        setSelectedAllocation(alloc);
        setHandoverForm({
            actionType,
            handoverCondition: alloc.handoverCondition || 'excellent',
            returnCondition: alloc.returnCondition || 'good',
            conditionNotes: alloc.conditionNotes || '',
            handoverAt: new Date().toISOString().slice(0, 16),
            returnAt: new Date().toISOString().slice(0, 16),
        });
        setIsHandoverModalOpen(true);
    };

    const handleHandoverSubmit = async (e) => {
        e.preventDefault();
        if (!selectedAllocation) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            const isHandover = handoverForm.actionType === 'handover';
            await api.put(`/sharing/allocations/${selectedAllocation.id}`, {
                status: isHandover ? 'handed_over' : (handoverForm.returnCondition === 'damaged' ? 'damaged' : 'returned'),
                handoverCondition: isHandover ? handoverForm.handoverCondition : undefined,
                returnCondition: !isHandover ? handoverForm.returnCondition : undefined,
                handoverAt: isHandover ? handoverForm.handoverAt : undefined,
                returnAt: !isHandover ? handoverForm.returnAt : undefined,
                conditionNotes: handoverForm.conditionNotes,
            });
            setIsHandoverModalOpen(false);
            setSuccessMessage(isHandover ? 'Handover condition logged!' : 'Resource returned & condition recorded!');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Failed to update handover status');
        } finally {
            setActionLoading(false);
        }
    };

    // Open Payment Modal
    const openPaymentModal = (req) => {
        setSelectedRequest(req);
        setPaymentForm({
            amount: req.pendingAmount > 0 ? Number(req.pendingAmount) : '',
            paymentType: req.advanceAmount > 0 ? 'milestone' : 'advance',
            paymentMethod: 'upi',
            transactionReference: '',
            notes: '',
            paymentDate: new Date().toISOString().slice(0, 10),
        });
        setIsPaymentModalOpen(true);
    };

    const handlePaymentSubmit = async (e) => {
        e.preventDefault();
        if (!selectedRequest) return;
        try {
            setActionLoading(true);
            setErrorMessage('');
            await api.post(`/sharing/requests/${selectedRequest.id}/payments`, {
                amount: parseFloat(paymentForm.amount),
                paymentType: paymentForm.paymentType,
                paymentMethod: paymentForm.paymentMethod,
                transactionReference: paymentForm.transactionReference?.trim() || null,
                notes: paymentForm.notes?.trim() || null,
                paymentDate: paymentForm.paymentDate ? safeToISOString(paymentForm.paymentDate, new Date().toISOString()) : new Date().toISOString(),
            });
            setIsPaymentModalOpen(false);
            setSuccessMessage('Payment logged successfully!');
            fetchAllData();
        } catch (err) {
            setErrorMessage(err.message || 'Payment recording failed');
        } finally {
            setActionLoading(false);
        }
    };

    // Currency Formatter
    const formatINR = (val) => {
        const num = Number(val || 0);
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(num);
    };

    // Status Badge Helper
    const getStatusBadge = (status) => {
        switch (status) {
            case 'accepted':
                return <Badge variant="success">Confirmed</Badge>;
            case 'in_progress':
                return <Badge variant="info">On Shoot</Badge>;
            case 'completed':
                return <Badge variant="success">Completed</Badge>;
            case 'pending':
                return <Badge variant="warning">Tentative</Badge>;
            case 'cancelled':
                return <Badge variant="neutral">Cancelled</Badge>;
            default:
                return <Badge>{status}</Badge>;
        }
    };

    // Helper to safely render resource name
    const getCleanResourceName = (alloc) => {
        if (!alloc) return 'Resource';
        if (alloc.assignedName && !alloc.assignedName.toLowerCase().includes('undefined') && alloc.assignedName.trim() !== '') {
            return alloc.assignedName.trim();
        }
        if (alloc.staffProfile?.name) {
            return alloc.staffProfile.name;
        }
        if (alloc.asset) {
            return `${alloc.asset.make || ''} ${alloc.asset.model || ''} [${alloc.asset.assetCode || 'GEAR'}]`.trim();
        }
        return 'Assigned Resource';
    };

    // Count crew vs gear for tabs
    const crewCount = requests.filter((r) =>
        r.items?.some((it) => ['photographer', 'videographer', 'drone', 'lighting', 'other'].includes(it.resourceType))
        || r.allocations?.some((a) => a.resourceType === 'staff')
    ).length;

    const gearCount = requests.filter((r) =>
        r.items?.some((it) => ['camera', 'lens', 'lighting', 'drone', 'other'].includes(it.resourceType))
        || r.allocations?.some((a) => a.resourceType === 'equipment')
    ).length;

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto transition-colors duration-200">
            {/* Header Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <div
                            className="p-2 rounded-xl shadow-sm"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            <Handshake className="w-5 h-5" />
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            Shared Resources & Freelance Crew
                        </h1>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                            Shoots & Enquiries
                        </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Track outsourced photographers, cinematographers, drone pilots & rented gear for your shoots.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setIsPartnerModalOpen(true)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-1.5 shadow-sm"
                    >
                        <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                        + Partner Studio / Vendor
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            if (partners.length > 0 && !requestForm.partnerId) {
                                setRequestForm((prev) => ({ ...prev, partnerId: partners[0].id }));
                            }
                            setIsCreateModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-2"
                        style={{
                            backgroundColor: 'var(--studio-primary, #6366f1)',
                            color: 'var(--studio-primary-contrast, #ffffff)',
                        }}
                    >
                        <Plus className="w-4 h-4" />
                        + Add Shared Resource
                    </button>
                </div>
            </div>

            {/* Notification Banners */}
            {errorMessage && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs sm:text-sm flex items-start justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                    <button onClick={() => setErrorMessage('')} className="text-rose-500 hover:text-rose-700">
                        <XCircle className="w-4 h-4" />
                    </button>
                </div>
            )}
            {successMessage && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm flex items-start justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                        <span>{successMessage}</span>
                    </div>
                    <button onClick={() => setSuccessMessage('')} className="text-emerald-500 hover:text-emerald-700">
                        <XCircle className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Summary Metrics Bar - Studio Focused */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                        <span>Active Shared Shoots</span>
                        <Handshake className="w-4 h-4" style={{ color: 'var(--studio-primary, #6366f1)' }} />
                    </div>
                    <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {requests.filter((r) => ['accepted', 'in_progress'].includes(r.status)).length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Confirmed & ongoing shoots
                    </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                        <span>Photographers & Crew</span>
                        <Users className="w-4 h-4 text-sky-500" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-slate-900 dark:text-white">
                            {crewCount}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">shoots shared</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Candid, Cinematographers, Drones
                    </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                        <span>Gear & Equipment</span>
                        <Camera className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-slate-900 dark:text-white">
                            {gearCount}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">shoots shared</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        FX3 Bodies, GM Lenses, Lighting
                    </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                        <span>Pending Balance</span>
                        <DollarSign className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {formatINR(requests.reduce((sum, r) => sum + Number(r.pendingAmount || 0), 0))}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Across {requests.filter((r) => Number(r.pendingAmount) > 0).length} pending settlements
                    </div>
                </div>
            </div>

            {/* Clean Tab Switcher & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    {[
                        { id: 'all', label: `All Shared Shoots (${requests.length})` },
                        { id: 'crew', label: `Crew & Freelancers (${crewCount})` },
                        { id: 'gear', label: `Gear & Equipment (${gearCount})` },
                        { id: 'shared_clients', label: `Shared Clients (${sharedClients.length})` },
                        { id: 'shared_projects', label: `Shared Projects (${sharedProjects.length})` },
                        { id: 'partners', label: `Partner Studios (${partners.length})` },
                        { id: 'payments', label: 'Payment Ledger' },
                    ].map((tab) => {
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap ${isActive ? 'shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                style={
                                    isActive
                                        ? {
                                            backgroundColor: 'var(--studio-primary, #6366f1)',
                                            color: 'var(--studio-primary-contrast, #ffffff)',
                                        }
                                        : undefined
                                }
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {['all', 'crew', 'gear'].includes(activeTab) && (
                    <div className="flex items-center gap-2">
                        <div className="relative flex-1 sm:w-60">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search shoot, partner, gear..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none"
                        >
                            <option value="all">All Statuses</option>
                            <option value="accepted">Confirmed</option>
                            <option value="in_progress">On Shoot</option>
                            <option value="completed">Completed</option>
                            <option value="pending">Tentative</option>
                            <option value="cancelled">Cancelled</option>
                        </select>

                        <select
                            value={selectedSharedClientId}
                            onChange={(e) => setSelectedSharedClientId(e.target.value)}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none font-medium"
                        >
                            <option value="all">All Shared Clients ({sharedClients.length})</option>
                            {sharedClients.map((sc) => (
                                <option key={sc.id} value={sc.id}>
                                    {sc.name}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            onClick={fetchAllData}
                            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                            title="Refresh Data"
                        >
                            <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>

            {/* TAB CONTENT: RESOURCE LISTINGS (ALL / CREW / GEAR) */}
            {['all', 'crew', 'gear'].includes(activeTab) && (
                <div className="space-y-4">
                    {loading ? (
                        <div className="p-12 text-center text-slate-400">
                            <div className="animate-spin w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto mb-2" />
                            Loading shared resources...
                        </div>
                    ) : filteredRequests.length === 0 ? (
                        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                            <Handshake className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Shared Resources Found</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                                You have not logged any shared crew or equipment yet. Add photographers, cinematographers, drone pilots or gear for your shoots.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    if (partners.length > 0 && !requestForm.partnerId) {
                                        setRequestForm((prev) => ({ ...prev, partnerId: partners[0].id }));
                                    }
                                    setIsCreateModalOpen(true);
                                }}
                                className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition"
                                style={{
                                    backgroundColor: 'var(--studio-primary, #6366f1)',
                                    color: 'var(--studio-primary-contrast, #ffffff)',
                                }}
                            >
                                + Add First Shared Resource
                            </button>
                        </div>
                    ) : (
                        filteredRequests.map((req) => {
                            const partnerName = req.partner?.name || req.partnerStudio?.name || 'Partner Studio';
                            const contactName = req.partner?.contactPerson || req.partnerStudio?.email;
                            const phone = req.partner?.phone || req.partnerStudio?.phone;

                            return (
                                <div
                                    key={req.id}
                                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition p-5 space-y-4"
                                >
                                    {/* Card Header */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                                        <div>
                                            <div className="flex items-center gap-2.5 flex-wrap">
                                                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                                                    {req.title}
                                                </h3>
                                                {getStatusBadge(req.status)}
                                            </div>

                                            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-2 flex-wrap">
                                                <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                                                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                                    Partner / Vendor: <strong>{partnerName}</strong>
                                                </span>
                                                {contactName && (
                                                    <span>• Contact: {contactName} {phone && `(${phone})`}</span>
                                                )}
                                                {/* Client Association Display */}
                                                {(req.client || req.clientName) && (
                                                    <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                                                        <Users className="w-3.5 h-3.5 text-indigo-500" />
                                                        Client: <strong>{req.client?.name || req.clientName}</strong>
                                                        {(req.client?.phone || req.clientPhone) && (
                                                            <span className="text-slate-500 dark:text-slate-400 font-normal">({req.client?.phone || req.clientPhone})</span>
                                                        )}
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                                                            Shared Resource Client
                                                        </span>
                                                    </span>
                                                )}
                                                {req.project && (
                                                    <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                                                        <FileText className="w-3.5 h-3.5 text-indigo-500" />
                                                        Shoot: <strong className="text-slate-800 dark:text-slate-200">{req.project.name}</strong>
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Financial Summary Pill */}
                                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 px-4 py-2 rounded-xl shrink-0">
                                            <div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Agreed Total</div>
                                                <div className="text-sm font-bold text-slate-900 dark:text-white">{formatINR(req.totalAmount)}</div>
                                            </div>
                                            <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-700" />
                                            <div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Pending</div>
                                                <div className={`text-xs font-bold ${Number(req.pendingAmount) > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                    {formatINR(req.pendingAmount)}
                                                </div>
                                            </div>
                                            <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-700" />
                                            <div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Payment</div>
                                                <span className={`text-[11px] font-bold uppercase ${req.paymentStatus === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : req.paymentStatus === 'partially_paid' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                                                    {req.paymentStatus.replace('_', ' ')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Shoot Logistics Box */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                                            <div>
                                                <span className="text-slate-400">Dates: </span>
                                                <span className="font-semibold">{safeFormatDate(req.startDate, 'dd MMM yyyy')} - {safeFormatDate(req.endDate, 'dd MMM yyyy')}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                                            <div>
                                                <span className="text-slate-400">Call Time: </span>
                                                <span className="font-semibold">{req.callTime || 'Standard'}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 truncate">
                                            <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                                            <div className="truncate">
                                                <span className="text-slate-400">Venue: </span>
                                                <span className="font-semibold truncate">{req.shootLocation || 'Studio Venue'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Shared Resources (Crew & Equipment) */}
                                    <div>
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                                            Shared Resources & Crew ({req.items?.length || 0})
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                            {req.items?.map((item) => {
                                                const isHumanResource = ['photographer', 'videographer', 'drone', 'lighting'].includes(item.resourceType);
                                                return (
                                                    <div
                                                        key={item.id}
                                                        className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${isHumanResource
                                                            ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/60 text-sky-950 dark:text-sky-200'
                                                            : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-200'
                                                            }`}
                                                    >
                                                        <div>
                                                            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                                                                <span className="flex items-center gap-1.5">
                                                                    {isHumanResource ? <Users className="w-3.5 h-3.5 text-sky-500" /> : <Camera className="w-3.5 h-3.5 text-amber-500" />}
                                                                    {item.itemName}
                                                                </span>
                                                                <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-[10px] font-semibold border border-slate-200 dark:border-slate-700">
                                                                    x{item.quantity}
                                                                </span>
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 capitalize">
                                                                Category: <strong className="text-slate-700 dark:text-slate-300">{item.resourceType}</strong>
                                                                {item.estimatedDuration && ` • ${item.estimatedDuration}`}
                                                            </div>
                                                        </div>
                                                        <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                                                            <span className="text-slate-500">Rate:</span>
                                                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                                                {formatINR(item.agreedRate)} ({item.rateUnit?.replace('_', ' ')})
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Assigned Crew & Equipment Handover */}
                                    {req.allocations?.length > 0 && (
                                        <div className="pt-2">
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                                                Assigned Team Members & Handover Condition ({req.allocations.length})
                                            </div>
                                            <div className="space-y-2">
                                                {req.allocations.map((alloc) => (
                                                    <div
                                                        key={alloc.id}
                                                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                                                    >
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-2">
                                                                <strong className="text-slate-900 dark:text-white text-sm">
                                                                    {getCleanResourceName(alloc)}
                                                                </strong>
                                                                <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] capitalize font-medium">
                                                                    {alloc.resourceType}
                                                                </span>
                                                                <span className={`px-2 py-0.5 rounded-full text-[10px] capitalize font-bold ${alloc.status === 'handed_over'
                                                                    ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                                                                    : alloc.status === 'returned'
                                                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                                                        : alloc.status === 'damaged'
                                                                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                                                                            : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                                                                    }`}>
                                                                    {alloc.status.replace('_', ' ')}
                                                                </span>
                                                            </div>
                                                            <div className="text-slate-500 dark:text-slate-400 flex items-center gap-3 text-[11px]">
                                                                {alloc.handoverCondition && (
                                                                    <span>Handover: <strong className="text-slate-700 dark:text-slate-300 capitalize">{alloc.handoverCondition}</strong></span>
                                                                )}
                                                                {alloc.returnCondition && (
                                                                    <span>Return: <strong className="text-slate-700 dark:text-slate-300 capitalize">{alloc.returnCondition}</strong></span>
                                                                )}
                                                                {alloc.conditionNotes && (
                                                                    <span className="italic">"{alloc.conditionNotes}"</span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Handover & Return Actions */}
                                                        <div className="flex items-center gap-2">
                                                            {alloc.status === 'allocated' && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openHandoverModal(req, alloc, 'handover')}
                                                                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                                                                    >
                                                                        <Truck className="w-3.5 h-3.5" />
                                                                        Record Handover
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteAllocation(alloc.id)}
                                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                                                                        title="Remove allocated resource"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </>
                                                            )}
                                                            {alloc.status === 'handed_over' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openHandoverModal(req, alloc, 'return')}
                                                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                                                                >
                                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                                    Record Return & Condition
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Action Buttons Toolbar - Direct Self Management */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center gap-2 text-xs">
                                            <span className="text-slate-500">Status:</span>
                                            <select
                                                value={req.status}
                                                onChange={(e) => handleUpdateStatus(req.id, e.target.value)}
                                                className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold focus:outline-none cursor-pointer"
                                            >
                                                <option value="accepted">✓ Confirmed</option>
                                                <option value="in_progress">⚡ On Shoot (In Progress)</option>
                                                <option value="completed">🏁 Completed</option>
                                                <option value="pending">⏳ Tentative</option>
                                                <option value="cancelled">✕ Cancelled</option>
                                            </select>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Assign Crew / Gear */}
                                            <button
                                                type="button"
                                                onClick={() => openAllocateModal(req)}
                                                className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                                            >
                                                <UserCheck className="w-3.5 h-3.5" />
                                                Assign Person / Gear
                                            </button>

                                            {/* Record Payment */}
                                            <button
                                                type="button"
                                                onClick={() => openPaymentModal(req)}
                                                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                                            >
                                                <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                                                Record Payment
                                            </button>

                                            {/* Edit Request Details */}
                                            <button
                                                type="button"
                                                onClick={() => handleOpenEditRequest(req)}
                                                className="p-1.5 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition cursor-pointer"
                                                title="Edit Request"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </button>

                                            {/* Delete Record */}
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteRequest(req.id, req.title)}
                                                className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                                                title="Remove Record"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* TAB CONTENT: SHARED RESOURCE CLIENTS */}
            {activeTab === 'shared_clients' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl">
                        <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Users className="w-4 h-4 text-purple-500" />
                                Shared Resource Clients Directory
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Showing only clients associated with partner studio collaborations and shared crew/gear shoots.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setIsNewClientMode(true);
                                setRequestForm((prev) => ({
                                    ...prev,
                                    clientId: '',
                                    clientName: '',
                                    clientPhone: '',
                                    clientEmail: '',
                                    partnerId: partners.length > 0 ? partners[0].id : '',
                                }));
                                setIsCreateModalOpen(true);
                            }}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            <Plus className="w-4 h-4" /> Add Shared Client & Shoot
                        </button>
                    </div>

                    {sharedClients.length === 0 ? (
                        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                            <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Shared Resource Clients Found</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                                Clients linked to partner resource sharing shoots or created as shared resource clients will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {sharedClients.map((client) => {
                                const clientShoots = requests.filter(
                                    (r) => r.clientId === client.id || r.clientName?.toLowerCase() === client.name?.toLowerCase()
                                );
                                const totalClientSpend = clientShoots.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);
                                const partnerObj = partners.find((p) => p.id === client.partnerStudioId);

                                return (
                                    <div
                                        key={client.id}
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-purple-500/40 transition shadow-sm"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h4 className="font-bold text-slate-900 dark:text-white text-base leading-snug">
                                                        {client.name}
                                                    </h4>
                                                    <span className="font-mono text-purple-600 dark:text-purple-400 text-xs font-semibold">
                                                        {client.clientCode || 'CL-SHARED'}
                                                    </span>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 shrink-0">
                                                    Shared Resource Client
                                                </span>
                                            </div>

                                            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                                                {client.phone && (
                                                    <div className="flex items-center gap-2">
                                                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                        <span>{client.phone}</span>
                                                    </div>
                                                )}
                                                {client.email && (
                                                    <div className="flex items-center gap-2">
                                                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                        <span className="truncate">{client.email}</span>
                                                    </div>
                                                )}
                                                {partnerObj && (
                                                    <div className="flex items-center gap-2">
                                                        <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                                        <span>Partner: <strong className="text-slate-700 dark:text-slate-200">{partnerObj.name}</strong></span>
                                                    </div>
                                                )}
                                                {client.address && (
                                                    <div className="flex items-center gap-2">
                                                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                        <span className="truncate">{client.address}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Shoots Summary */}
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                                <span className="text-slate-500 dark:text-slate-400">
                                                    <strong>{clientShoots.length}</strong> Shared Shoot{clientShoots.length === 1 ? '' : 's'}
                                                </span>
                                                <span className="font-bold text-slate-900 dark:text-white">
                                                    {formatINR(totalClientSpend)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <Link
                                                    href={`/clients/${client.id}`}
                                                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition flex items-center gap-1"
                                                >
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                    CRM
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setConfirmModal({
                                                            isOpen: true,
                                                            title: 'Delete Shared Client',
                                                            message: `Are you sure you want to permanently delete client "${client.name}" and all associated bookings from the database?`,
                                                            onConfirm: async () => {
                                                                try {
                                                                    setActionLoading(true);
                                                                    await api.delete(`/clients/${client.id}`);
                                                                    setClients((prev) => prev.filter((c) => c.id !== client.id));
                                                                    setSuccessMessage('Client permanently deleted from database');
                                                                    fetchAllData();
                                                                } catch (err) {
                                                                    setErrorMessage(err.message || 'Failed to delete client');
                                                                } finally {
                                                                    setActionLoading(false);
                                                                }
                                                            },
                                                        });
                                                    }}
                                                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                                                    title="Delete Client"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsNewClientMode(false);
                                                    handleClientSelect(client.id);
                                                    if (partnerObj) {
                                                        setRequestForm((prev) => ({ ...prev, partnerId: partnerObj.id }));
                                                    }
                                                    setIsCreateModalOpen(true);
                                                }}
                                                className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                + Shared Shoot
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB CONTENT: SHARED PROJECTS */}
            {activeTab === 'shared_projects' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl">
                        <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <FolderKanban className="w-4 h-4 text-indigo-500" />
                                Shared Projects Directory
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Showing only studio shoots & projects that have shared resources or belong to shared resource clients.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setIsCreateModalOpen(true);
                            }}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            <Plus className="w-4 h-4" /> + New Sharing Request
                        </button>
                    </div>

                    {sharedProjects.length === 0 ? (
                        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                            <FolderKanban className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Shared Projects Found</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                                Shoots linked to shared crew or gear will be listed here automatically.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {sharedProjects.map((project) => {
                                const linkedReqs = requests.filter((r) => r.projectId === project.id);
                                const totalSpend = linkedReqs.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);

                                return (
                                    <div
                                        key={project.id}
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-indigo-500/40 transition shadow-sm"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h4 className="font-bold text-slate-900 dark:text-white text-base leading-snug">
                                                        {project.name}
                                                    </h4>
                                                    <span className="font-mono text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
                                                        {project.projectCode || 'PRJ-SHARED'}
                                                    </span>
                                                </div>
                                                <Badge variant="purple" size="sm">
                                                    Shared Project
                                                </Badge>
                                            </div>

                                            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                                                <div className="flex items-center gap-1.5">
                                                    <Users className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                                    <span>Client: <strong className="text-slate-800 dark:text-slate-200">{project.client?.name || 'Shared Client'}</strong></span>
                                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                                                        Shared Resource Client
                                                    </span>
                                                </div>

                                                {project.bookingDate && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                        <span>Date: {safeFormatDate(project.bookingDate, 'dd MMM yyyy')}</span>
                                                    </div>
                                                )}

                                                <div className="flex items-center gap-1.5">
                                                    <Handshake className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span>Linked Collaborations: <strong>{linkedReqs.length}</strong></span>
                                                </div>
                                            </div>

                                            {/* Financial */}
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                                <span className="text-slate-500 dark:text-slate-400">Shared Resource Value:</span>
                                                <span className="font-bold text-slate-900 dark:text-white">
                                                    {formatINR(totalSpend)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <Link
                                                    href={`/projects/${project.id}`}
                                                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition flex items-center gap-1"
                                                >
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                    Project
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setConfirmModal({
                                                            isOpen: true,
                                                            title: 'Delete Shared Project',
                                                            message: `Are you sure you want to permanently delete project "${project.name}" and all associated shoot events from the database?`,
                                                            onConfirm: async () => {
                                                                try {
                                                                    setActionLoading(true);
                                                                    await api.delete(`/projects/${project.id}`);
                                                                    setStudioProjects((prev) => prev.filter((p) => p.id !== project.id));
                                                                    setSuccessMessage('Project permanently deleted from database');
                                                                    fetchAllData();
                                                                } catch (err) {
                                                                    setErrorMessage(err.message || 'Failed to delete project');
                                                                } finally {
                                                                    setActionLoading(false);
                                                                }
                                                            },
                                                        });
                                                    }}
                                                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                                                    title="Delete Project"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    handleProjectSelect(project.id);
                                                    setIsCreateModalOpen(true);
                                                }}
                                                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                + Add Resource
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB CONTENT: PARTNER STUDIOS ROSTER (Platform Discovery Removed) */}
            {activeTab === 'partners' && (
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Partner Studios & Vendors</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Your trusted photography studios, rental houses, and freelancer vendors.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsPartnerModalOpen(true)}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            <Plus className="w-4 h-4" /> Add Partner Studio
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(partners || []).map((partner) => (
                            <div
                                key={partner.id}
                                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h4 className="text-base font-bold text-slate-900 dark:text-white">{partner.name}</h4>
                                        <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">
                                            Contact: {partner.contactPerson}
                                        </div>
                                    </div>
                                    <Badge variant={partner.status === 'active' ? 'success' : 'neutral'} dot>
                                        {partner.status}
                                    </Badge>
                                </div>

                                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                                    {partner.phone && <div>Phone: {partner.phone}</div>}
                                    {partner.email && <div>Email: {partner.email}</div>}
                                    {partner.city && <div>City: {partner.city}</div>}
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                                    <span>Collabs: <strong className="text-slate-900 dark:text-white">{partner.totalRequests || 0}</strong></span>
                                    <span>Active: <strong className="text-emerald-600 dark:text-emerald-400">{partner.activeRequests || 0}</strong></span>
                                    <span>Spend: <strong className="text-indigo-600 dark:text-indigo-400">{formatINR(partner.totalSpend)}</strong></span>
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenEditPartner(partner)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition flex items-center gap-1 cursor-pointer"
                                        >
                                            <Edit className="w-3 h-3" />
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePartner(partner)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3 h-3" />
                                            Delete
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRequestForm((prev) => ({ ...prev, partnerId: partner.id }));
                                            setIsCreateModalOpen(true);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition flex items-center gap-1 cursor-pointer"
                                    >
                                        <Plus className="w-3 h-3" />
                                        New Collab
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TAB CONTENT: PAYMENTS */}
            {activeTab === 'payments' && (
                <div className="space-y-4">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Collaboration Payment Ledger</h3>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th className="p-3.5">Date</th>
                                    <th className="p-3.5">Shoot / Event</th>
                                    <th className="p-3.5">Partner / Vendor</th>
                                    <th className="p-3.5">Payment Type</th>
                                    <th className="p-3.5">Method & Ref</th>
                                    <th className="p-3.5 text-right">Amount</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                                {requests.flatMap((r) => (r.payments || []).map((pay) => ({ ...pay, requestTitle: r.title, partnerName: r.partner?.name }))).length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-slate-400">
                                            No payment records logged yet.
                                        </td>
                                    </tr>
                                ) : (
                                    requests.flatMap((r) => (r.payments || []).map((pay) => ({ ...pay, requestTitle: r.title, partnerName: r.partner?.name }))).map((pay) => (
                                        <tr key={pay.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                            <td className="p-3.5 font-medium">{safeFormatDate(pay.paymentDate || pay.createdAt, 'dd MMM yyyy')}</td>
                                            <td className="p-3.5 font-bold text-slate-900 dark:text-white">{pay.requestTitle}</td>
                                            <td className="p-3.5">{pay.partnerName || 'Partner'}</td>
                                            <td className="p-3.5 capitalize font-medium">{pay.paymentType?.replace('_', ' ')}</td>
                                            <td className="p-3.5 text-slate-500 uppercase">{pay.paymentMethod} {pay.transactionReference && `• ${pay.transactionReference}`}</td>
                                            <td className="p-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400">{formatINR(pay.amount)}</td>
                                            <td className="p-3.5 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEditPayment(pay)}
                                                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-800 transition cursor-pointer"
                                                        title="Edit Payment"
                                                    >
                                                        <Edit className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeletePayment(pay)}
                                                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-800 transition cursor-pointer"
                                                        title="Delete Payment"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* MODAL 1: ADD SHARED RESOURCE & CREW */}
            <Modal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                title="Add Shared Resource & Outsourced Crew"
                subtitle="Record photographers, cinematographers, drone pilots or gear for your shoots and enquiries."
                maxWidth="2xl"
            >
                <form onSubmit={handleCreateResource} className="space-y-4 text-xs">
                    {/* Partner Studio / Vendor Selection */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold">
                                Partner Studio / Vendor *
                            </label>
                            <button
                                type="button"
                                onClick={() => setShowInlineAddPartner(!showInlineAddPartner)}
                                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1"
                            >
                                <Plus className="w-3 h-3" />
                                {showInlineAddPartner ? 'Select from list' : '+ Quick Add Partner'}
                            </button>
                        </div>

                        {showInlineAddPartner ? (
                            <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                        type="text"
                                        placeholder="Studio / Vendor Name *"
                                        value={inlinePartner.name}
                                        onChange={(e) => setInlinePartner({ ...inlinePartner, name: e.target.value })}
                                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Contact Person *"
                                        value={inlinePartner.contactPerson}
                                        onChange={(e) => setInlinePartner({ ...inlinePartner, contactPerson: e.target.value })}
                                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Phone Number"
                                        value={inlinePartner.phone}
                                        onChange={(e) => setInlinePartner({ ...inlinePartner, phone: e.target.value })}
                                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={handleInlineAddPartner}
                                        disabled={actionLoading}
                                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition"
                                    >
                                        Save Partner
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <select
                                required
                                value={requestForm.partnerId}
                                onChange={(e) => setRequestForm({ ...requestForm, partnerId: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-none"
                            >
                                <option value="">Select Partner Studio / Vendor</option>
                                {(partners || []).map((p) => (
                                    <option key={p.id} value={p.id}>{p.name} ({p.contactPerson} - {p.phone || 'No phone'})</option>
                                ))}
                            </select>
                        )}
                    </div>

                    {/* Project Record Association (Existing vs + New Shared Project) */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5">
                                <FolderKanban className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Project Record (Direct vs Shared Project)</span>
                            </label>
                            <div className="flex gap-1.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setIsNewProjectMode(false)}
                                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${!isNewProjectMode ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Existing Shared Project
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsNewProjectMode(true);
                                        setRequestForm((prev) => ({
                                            ...prev,
                                            projectId: '',
                                            projectName: prev.projectName || prev.title || '',
                                        }));
                                    }}
                                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${isNewProjectMode ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    + New Shared Project
                                </button>
                            </div>
                        </div>

                        {!isNewProjectMode ? (
                            <div>
                                <select
                                    value={requestForm.projectId}
                                    onChange={(e) => handleProjectSelect(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none"
                                >
                                    <option value="">Standalone Shared Shoot (No linked project)</option>
                                    {sharedProjects.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} ({p.projectCode}) • {p.client?.name || 'Shared'}
                                        </option>
                                    ))}
                                </select>
                                {requestForm.projectId && (
                                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                        <span>Linked Project: <strong className="text-slate-700 dark:text-slate-200">{sharedProjects.find((p) => p.id === requestForm.projectId)?.name}</strong></span>
                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                                            Shared Project
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        placeholder="Project / Wedding Title *"
                                        value={requestForm.projectName}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setRequestForm((prev) => ({
                                                ...prev,
                                                projectName: val,
                                                title: prev.title ? prev.title : val,
                                            }));
                                        }}
                                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium"
                                    />
                                    <select
                                        value={requestForm.projectType}
                                        onChange={(e) => setRequestForm({ ...requestForm, projectType: e.target.value })}
                                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium"
                                    >
                                        <option value="wedding">Wedding Shoot</option>
                                        <option value="engagement">Pre-Wedding / Engagement</option>
                                        <option value="portrait">Portrait / Fashion</option>
                                        <option value="corporate">Corporate / Event</option>
                                        <option value="maternity">Maternity</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                                <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium">
                                    ✨ A new project will be created in your CRM with the <strong>Shared Project</strong> tag, linked directly to this shoot and client.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Shoot Title & Status */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Shoot / Event Title *</label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Royal Palace Wedding - Candid Team & FX3 Kit"
                                value={requestForm.title}
                                onChange={(e) => setRequestForm({ ...requestForm, title: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none font-semibold"
                            />
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">
                                Shoot Status
                            </label>
                            <select
                                value={requestForm.status}
                                onChange={(e) => setRequestForm({ ...requestForm, status: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-bold focus:outline-none"
                            >
                                <option value="accepted">✓ Confirmed</option>
                                <option value="in_progress">⚡ On Shoot (In Progress)</option>
                                <option value="completed">🏁 Completed</option>
                                <option value="pending">⏳ Tentative / Pending</option>
                            </select>
                        </div>
                    </div>

                    {/* Client Record Association (Differentiating Direct vs Shared Client) */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Client Record (CRM Client with Shared Tag)</span>
                            </label>
                            <div className="flex gap-1.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setIsNewClientMode(false)}
                                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${!isNewClientMode ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Existing Client
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsNewClientMode(true);
                                        setRequestForm((prev) => ({ ...prev, clientId: '' }));
                                    }}
                                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${isNewClientMode ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    + New Shared Client
                                </button>
                            </div>
                        </div>

                        {!isNewClientMode ? (
                            <div>
                                <select
                                    value={requestForm.clientId}
                                    onChange={(e) => handleClientSelect(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none"
                                >
                                    <option value="">Select from Shared Resource Clients ({sharedClients.length} registered)</option>
                                    {sharedClients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} {c.phone ? `(${c.phone})` : ''} [{c.clientCode}]
                                        </option>
                                    ))}
                                </select>
                                {requestForm.clientId && (
                                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                        <span>Selected: <strong className="text-slate-700 dark:text-slate-200">{requestForm.clientName}</strong> {requestForm.clientPhone && `• ${requestForm.clientPhone}`}</span>
                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                                            Shared Resource Client
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                        type="text"
                                        placeholder="Client Full Name *"
                                        value={requestForm.clientName}
                                        onChange={(e) => setRequestForm({ ...requestForm, clientName: e.target.value })}
                                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Client Phone Number"
                                        value={requestForm.clientPhone}
                                        onChange={(e) => setRequestForm({ ...requestForm, clientPhone: e.target.value })}
                                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                    />
                                    <input
                                        type="email"
                                        placeholder="Client Email"
                                        value={requestForm.clientEmail}
                                        onChange={(e) => setRequestForm({ ...requestForm, clientEmail: e.target.value })}
                                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                    />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Client City / Address (Optional)"
                                    value={requestForm.clientAddress || ''}
                                    onChange={(e) => setRequestForm({ ...requestForm, clientAddress: e.target.value })}
                                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs"
                                />
                                <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium">
                                    ✨ This client will be added to your CRM with the <strong>Shared Resource Client</strong> tag, linked directly to this shoot and partner studio.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Start Date *</label>
                            <input
                                type="datetime-local"
                                required
                                value={requestForm.startDate}
                                onChange={(e) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">End Date *</label>
                            <input
                                type="datetime-local"
                                required
                                value={requestForm.endDate}
                                onChange={(e) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Call Time</label>
                            <input
                                type="text"
                                placeholder="07:30 AM"
                                value={requestForm.callTime}
                                onChange={(e) => setRequestForm({ ...requestForm, callTime: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Shoot Location / Venue</label>
                        <input
                            type="text"
                            placeholder="e.g. Taj West End, Bengaluru"
                            value={requestForm.shootLocation}
                            onChange={(e) => setRequestForm({ ...requestForm, shootLocation: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none"
                        />
                    </div>

                    {/* 1-CLICK HUMAN RESOURCE & GEAR SELECTOR CHIPS */}
                    <div className="pt-2">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-sky-500" />
                            <span>1-Click Add Human Resources (Crew):</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mb-3">
                            {HUMAN_RESOURCE_PRESETS.map((preset, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleAddPreset(preset)}
                                    className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold transition flex items-center gap-1 shadow-sm"
                                >
                                    <Plus className="w-3 h-3" />
                                    {preset.name} (₹{preset.rate.toLocaleString('en-IN')})
                                </button>
                            ))}
                        </div>

                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-amber-500" />
                            <span>1-Click Add Equipment / Gear:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mb-3">
                            {EQUIPMENT_PRESETS.map((preset, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleAddPreset(preset)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold transition flex items-center gap-1 shadow-sm"
                                >
                                    <Plus className="w-3 h-3" />
                                    {preset.name} (₹{preset.rate.toLocaleString('en-IN')})
                                </button>
                            ))}
                        </div>

                        {/* Selected Items List */}
                        <div className="space-y-2 mt-2">
                            <label className="block text-slate-500 dark:text-slate-400 font-semibold text-[11px]">
                                Selected Resource Items ({requestForm.items.length}):
                            </label>
                            {requestForm.items.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                                >
                                    <div className="flex-1">
                                        <input
                                            type="text"
                                            required
                                            value={item.itemName}
                                            onChange={(e) => handleItemChange(idx, 'itemName', e.target.value)}
                                            className="w-full bg-transparent font-bold text-slate-900 dark:text-white focus:outline-none"
                                            placeholder="Item name / crew role"
                                        />
                                        <span className="text-[10px] text-slate-400 capitalize">
                                            Type: {item.resourceType}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <div className="w-20">
                                            <input
                                                type="number"
                                                min="0"
                                                value={item.agreedRate}
                                                onChange={(e) => handleItemChange(idx, 'agreedRate', parseFloat(e.target.value) || 0)}
                                                className="w-full px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-right"
                                                placeholder="Rate"
                                            />
                                        </div>
                                        <div className="w-14">
                                            <input
                                                type="number"
                                                min="1"
                                                value={item.quantity}
                                                onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value, 10) || 1)}
                                                className="w-full px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-center"
                                                placeholder="Qty"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveItem(idx)}
                                            className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Financial Summary */}
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Total Cost / Budget</div>
                            <div className="text-base font-bold text-slate-900 dark:text-white">
                                {formatINR(requestForm.totalAmount)}
                            </div>
                        </div>
                        <div className="w-36">
                            <input
                                type="number"
                                min="0"
                                value={requestForm.totalAmount}
                                onChange={(e) => setRequestForm({ ...requestForm, totalAmount: parseFloat(e.target.value) || 0 })}
                                className="w-full px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-right"
                                placeholder="Override Total"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Notes / Instructions</label>
                        <textarea
                            rows={2}
                            placeholder="Special requirements, gear handover instructions..."
                            value={requestForm.specialInstructions}
                            onChange={(e) => setRequestForm({ ...requestForm, specialInstructions: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsCreateModalOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className="px-5 py-2 rounded-xl font-semibold shadow-sm transition disabled:opacity-50"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            {actionLoading ? 'Saving...' : 'Save & Confirm Resource'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL 2: ADD PARTNER STUDIO */}
            <Modal
                isOpen={isPartnerModalOpen}
                onClose={() => setIsPartnerModalOpen(false)}
                title="Add Partner Studio / Vendor"
                subtitle="Register a partner studio, equipment rental house, or freelance agency."
                maxWidth="md"
            >
                <form onSubmit={handleCreatePartner} className="space-y-3.5 text-xs">
                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Studio / Vendor Name *</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Swapnil Mali Photos or Apex Cinema Gear"
                            value={partnerForm.name}
                            onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Contact Person *</label>
                            <input
                                type="text"
                                required
                                placeholder="Manager or Lead Name"
                                value={partnerForm.contactPerson}
                                onChange={(e) => setPartnerForm({ ...partnerForm, contactPerson: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Phone Number</label>
                            <input
                                type="text"
                                placeholder="+91 9876543210"
                                value={partnerForm.phone}
                                onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Email</label>
                            <input
                                type="email"
                                placeholder="partner@studio.com"
                                value={partnerForm.email}
                                onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">City</label>
                            <input
                                type="text"
                                placeholder="Bengaluru"
                                value={partnerForm.city}
                                onChange={(e) => setPartnerForm({ ...partnerForm, city: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Collaboration Notes</label>
                        <input
                            type="text"
                            placeholder="Specialties: Candid wedding photo, 4K Drone, Sony Cinema line"
                            value={partnerForm.notes}
                            onChange={(e) => setPartnerForm({ ...partnerForm, notes: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsPartnerModalOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className="px-5 py-2 rounded-xl font-semibold shadow-sm transition disabled:opacity-50"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            {actionLoading ? 'Saving...' : 'Save Partner Studio'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL 3: ASSIGN CREW OR GEAR */}
            <Modal
                isOpen={isAllocateModalOpen}
                onClose={() => setIsAllocateModalOpen(false)}
                title="Assign Crew Member or Equipment"
                subtitle={`Allocate person or gear for "${selectedRequest?.title}"`}
                maxWidth="md"
            >
                <form onSubmit={handleAllocateSubmit} className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Resource Category</label>
                            <select
                                value={allocationForm.resourceType}
                                onChange={(e) => {
                                    setAllocationForm({
                                        ...allocationForm,
                                        resourceType: e.target.value,
                                        staffProfileId: '',
                                        assetId: '',
                                        assignedName: '',
                                    });
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold"
                            >
                                <option value="staff">Human Resource (Crew / Staff)</option>
                                <option value="equipment">Equipment (Gear / Camera)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Target Shoot Item</label>
                            <select
                                value={allocationForm.sharingItemId}
                                onChange={(e) => setAllocationForm({ ...allocationForm, sharingItemId: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            >
                                <option value="">General Assignment</option>
                                {selectedRequest?.items?.map((it) => (
                                    <option key={it.id} value={it.id}>{it.itemName}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-medium">Assignment Source:</span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setCustomAssigneeMode(false)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${!customAssigneeMode ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 border border-indigo-200 dark:border-indigo-800' : 'text-slate-500'}`}
                            >
                                From Studio Roster
                            </button>
                            <button
                                type="button"
                                onClick={() => setCustomAssigneeMode(true)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${customAssigneeMode ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 border border-indigo-200 dark:border-indigo-800' : 'text-slate-500'}`}
                            >
                                External / Freelance Name
                            </button>
                        </div>
                    </div>

                    {customAssigneeMode ? (
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">
                                {allocationForm.resourceType === 'staff' ? 'Freelancer / Crew Member Name *' : 'Equipment Serial / Model *'}
                            </label>
                            <input
                                type="text"
                                required
                                placeholder={allocationForm.resourceType === 'staff' ? 'e.g. Rohit Verma (Lead Videographer)' : 'e.g. Sony FX3 Body #SN-8921'}
                                value={allocationForm.assignedName}
                                onChange={(e) => setAllocationForm({ ...allocationForm, assignedName: e.target.value, staffProfileId: '', assetId: '' })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold"
                            />
                        </div>
                    ) : (
                        loadingResources ? (
                            <div className="p-4 text-center text-slate-400">
                                <div className="animate-spin w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto mb-2" />
                                Checking studio schedule...
                            </div>
                        ) : allocationForm.resourceType === 'staff' ? (
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Select Available Studio Crew *</label>
                                <select
                                    required
                                    value={allocationForm.staffProfileId}
                                    onChange={(e) => {
                                        const staff = availableResources.staff?.find((s) => s.id === e.target.value);
                                        setAllocationForm({
                                            ...allocationForm,
                                            staffProfileId: e.target.value,
                                            assignedName: staff ? `${staff.name} (${staff.role || 'Staff'})` : '',
                                        });
                                    }}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                >
                                    <option value="">Choose Staff Member</option>
                                    {availableResources.staff?.map((s) => (
                                        <option
                                            key={s.id}
                                            value={s.id}
                                            disabled={!s.isAvailable}
                                            className={!s.isAvailable ? 'text-rose-500' : ''}
                                        >
                                            {s.isAvailable ? '✓ ' : '⚠️ [BOOKED] '}
                                            {s.name} ({s.role}) - {s.isAvailable ? 'Available' : 'Booked on another shoot'}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ) : (
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Select Available Equipment / Gear *</label>
                                <select
                                    required
                                    value={allocationForm.assetId}
                                    onChange={(e) => {
                                        const asset = availableResources.assets?.find((a) => a.id === e.target.value);
                                        setAllocationForm({
                                            ...allocationForm,
                                            assetId: e.target.value,
                                            assignedName: asset ? `${asset.make} ${asset.model} [${asset.assetCode}]` : '',
                                            handoverCondition: asset?.condition || 'excellent',
                                        });
                                    }}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                >
                                    <option value="">Choose Equipment</option>
                                    {availableResources.assets?.map((a) => (
                                        <option
                                            key={a.id}
                                            value={a.id}
                                            disabled={!a.isAvailable}
                                            className={!a.isAvailable ? 'text-rose-500' : ''}
                                        >
                                            {a.isAvailable ? '✓ ' : '⚠️ [BOOKED] '}
                                            {a.make} {a.model} ({a.assetCode}) - {a.isAvailable ? 'Available' : 'Reserved on another shoot'}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Initial Condition</label>
                            <select
                                value={allocationForm.handoverCondition}
                                onChange={(e) => setAllocationForm({ ...allocationForm, handoverCondition: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            >
                                {CONDITION_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Condition Notes</label>
                            <input
                                type="text"
                                placeholder="Clean, all accessories included"
                                value={allocationForm.conditionNotes}
                                onChange={(e) => setAllocationForm({ ...allocationForm, conditionNotes: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsAllocateModalOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className="px-5 py-2 rounded-xl font-semibold shadow-sm transition disabled:opacity-50"
                            style={{
                                backgroundColor: 'var(--studio-primary, #6366f1)',
                                color: 'var(--studio-primary-contrast, #ffffff)',
                            }}
                        >
                            {actionLoading ? 'Assigning...' : 'Assign Resource'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL 4: HANDOVER & RETURN */}
            <Modal
                isOpen={isHandoverModalOpen}
                onClose={() => setIsHandoverModalOpen(false)}
                title={handoverForm.actionType === 'handover' ? 'Record Resource Handover' : 'Record Resource Return'}
                subtitle={`Inspect & track status for "${getCleanResourceName(selectedAllocation)}"`}
                maxWidth="md"
            >
                <form onSubmit={handleHandoverSubmit} className="space-y-4 text-xs">
                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">
                            {handoverForm.actionType === 'handover' ? 'Condition on Handover' : 'Condition on Return'}
                        </label>
                        <select
                            value={handoverForm.actionType === 'handover' ? handoverForm.handoverCondition : handoverForm.returnCondition}
                            onChange={(e) => {
                                if (handoverForm.actionType === 'handover') {
                                    setHandoverForm({ ...handoverForm, handoverCondition: e.target.value });
                                } else {
                                    setHandoverForm({ ...handoverForm, returnCondition: e.target.value });
                                }
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold"
                        >
                            {CONDITION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Inspection Notes / Accessories Returned</label>
                        <textarea
                            rows={3}
                            placeholder="Lens glass clean, 2x batteries returned, charger intact..."
                            value={handoverForm.conditionNotes}
                            onChange={(e) => setHandoverForm({ ...handoverForm, conditionNotes: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsHandoverModalOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className={`px-5 py-2 rounded-xl font-semibold shadow-sm transition text-white ${handoverForm.actionType === 'handover' ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-emerald-600 hover:bg-emerald-500'}`}
                        >
                            {actionLoading ? 'Saving...' : handoverForm.actionType === 'handover' ? 'Confirm Handover' : 'Confirm Return'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL 5: RECORD PAYMENT */}
            <Modal
                isOpen={isPaymentModalOpen}
                onClose={() => setIsPaymentModalOpen(false)}
                title="Record Payment / Settlement"
                subtitle={`Track advance or final payment for "${selectedRequest?.title}"`}
                maxWidth="md"
            >
                <form onSubmit={handlePaymentSubmit} className="space-y-4 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Total Agreed</div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">{formatINR(selectedRequest?.totalAmount)}</div>
                        </div>
                        <div className="text-right">
                            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Pending Balance</div>
                            <div className="text-sm font-bold text-amber-600 dark:text-amber-400">{formatINR(selectedRequest?.pendingAmount)}</div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Amount (₹) *</label>
                            <input
                                type="number"
                                required
                                min="1"
                                max={Number(selectedRequest?.pendingAmount || selectedRequest?.totalAmount || 999999)}
                                value={paymentForm.amount}
                                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-bold"
                            />
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Type</label>
                            <select
                                value={paymentForm.paymentType}
                                onChange={(e) => setPaymentForm({ ...paymentForm, paymentType: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            >
                                <option value="advance">Advance Payment</option>
                                <option value="milestone">Milestone / Part Payment</option>
                                <option value="final_settlement">Final Settlement</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Method</label>
                            <select
                                value={paymentForm.paymentMethod}
                                onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white capitalize"
                            >
                                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                                <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
                                <option value="cash">Cash</option>
                                <option value="cheque">Cheque</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Date</label>
                            <input
                                type="date"
                                value={paymentForm.paymentDate}
                                onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Transaction Ref / UTR (Optional)</label>
                        <input
                            type="text"
                            placeholder="e.g. UPI Ref / Bank IMPS #849204820"
                            value={paymentForm.transactionReference}
                            onChange={(e) => setPaymentForm({ ...paymentForm, transactionReference: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsPaymentModalOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm transition disabled:opacity-50"
                        >
                            {actionLoading ? 'Recording...' : 'Save Payment'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL: EDIT SHARING REQUEST */}
            {isEditRequestModalOpen && (
                <Modal
                    isOpen={isEditRequestModalOpen}
                    onClose={() => {
                        setIsEditRequestModalOpen(false);
                        setEditingRequest(null);
                    }}
                    title="Edit Sharing Request"
                    subtitle={`Update details and rates for "${editingRequest?.title || 'Request'}".`}
                    maxWidth="lg"
                >
                    <form onSubmit={handleUpdateSharingRequest} className="space-y-3.5 text-xs">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Shoot / Request Title *</label>
                            <input
                                type="text"
                                required
                                value={editRequestForm.title}
                                onChange={(e) => setEditRequestForm({ ...editRequestForm, title: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Start Date & Time</label>
                                <input
                                    type="datetime-local"
                                    value={editRequestForm.startDate}
                                    onChange={(e) => setEditRequestForm({ ...editRequestForm, startDate: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">End Date & Time</label>
                                <input
                                    type="datetime-local"
                                    value={editRequestForm.endDate}
                                    onChange={(e) => setEditRequestForm({ ...editRequestForm, endDate: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Reporting Call Time</label>
                                <input
                                    type="text"
                                    placeholder="e.g. 07:00 AM"
                                    value={editRequestForm.callTime}
                                    onChange={(e) => setEditRequestForm({ ...editRequestForm, callTime: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Agreed Total Amount (₹)</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={editRequestForm.totalAmount}
                                    onChange={(e) => setEditRequestForm({ ...editRequestForm, totalAmount: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Venue Location</label>
                            <input
                                type="text"
                                placeholder="e.g. Taj West End, Race Course Road"
                                value={editRequestForm.venueLocation}
                                onChange={(e) => setEditRequestForm({ ...editRequestForm, venueLocation: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Collaboration Status</label>
                            <select
                                value={editRequestForm.status}
                                onChange={(e) => setEditRequestForm({ ...editRequestForm, status: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            >
                                <option value="draft">Draft</option>
                                <option value="pending_approval">Pending Approval</option>
                                <option value="approved">Approved & Scheduled</option>
                                <option value="in_progress">On Shoot / In Progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Special Notes & Rider</label>
                            <textarea
                                rows={2}
                                value={editRequestForm.notes}
                                onChange={(e) => setEditRequestForm({ ...editRequestForm, notes: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditRequestModalOpen(false);
                                    setEditingRequest(null);
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={actionLoading}
                                className="px-5 py-2 rounded-xl font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--studio-primary, #6366f1)',
                                    color: 'var(--studio-primary-contrast, #ffffff)',
                                }}
                            >
                                {actionLoading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* MODAL: EDIT PARTNER STUDIO */}
            {isEditPartnerModalOpen && (
                <Modal
                    isOpen={isEditPartnerModalOpen}
                    onClose={() => {
                        setIsEditPartnerModalOpen(false);
                        setEditingPartner(null);
                    }}
                    title="Edit Partner Studio / Vendor"
                    subtitle={`Update vendor contact and collaboration details for "${editingPartner?.name || 'Partner'}".`}
                    maxWidth="md"
                >
                    <form onSubmit={handleUpdatePartner} className="space-y-3.5 text-xs">
                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Studio / Vendor Name *</label>
                            <input
                                type="text"
                                required
                                value={editPartnerForm.name}
                                onChange={(e) => setEditPartnerForm({ ...editPartnerForm, name: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Contact Person</label>
                                <input
                                    type="text"
                                    value={editPartnerForm.contactPerson}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, contactPerson: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">City / Region</label>
                                <input
                                    type="text"
                                    value={editPartnerForm.city}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, city: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Phone Number</label>
                                <input
                                    type="text"
                                    value={editPartnerForm.phone}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, phone: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Email Address</label>
                                <input
                                    type="email"
                                    value={editPartnerForm.email}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, email: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Address / Landmark</label>
                                <input
                                    type="text"
                                    value={editPartnerForm.address}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, address: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Partner Status</label>
                                <select
                                    value={editPartnerForm.status}
                                    onChange={(e) => setEditPartnerForm({ ...editPartnerForm, status: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                >
                                    <option value="active">Active Collaboration</option>
                                    <option value="inactive">Inactive / Archived</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Vendor Notes & Commission Agreement</label>
                            <textarea
                                rows={2}
                                value={editPartnerForm.notes}
                                onChange={(e) => setEditPartnerForm({ ...editPartnerForm, notes: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditPartnerModalOpen(false);
                                    setEditingPartner(null);
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={actionLoading}
                                className="px-5 py-2 rounded-xl font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--studio-primary, #6366f1)',
                                    color: 'var(--studio-primary-contrast, #ffffff)',
                                }}
                            >
                                {actionLoading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* MODAL: EDIT PAYMENT RECORD */}
            {isEditPaymentModalOpen && (
                <Modal
                    isOpen={isEditPaymentModalOpen}
                    onClose={() => {
                        setIsEditPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    title="Edit Collaboration Payment"
                    subtitle="Update the payment amount, transaction reference, or date."
                    maxWidth="md"
                >
                    <form onSubmit={handleUpdatePayment} className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Amount Paid (₹) *</label>
                                <input
                                    type="number"
                                    min="1"
                                    required
                                    value={editPaymentForm.amount}
                                    onChange={(e) => setEditPaymentForm({ ...editPaymentForm, amount: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Stage</label>
                                <select
                                    value={editPaymentForm.paymentType}
                                    onChange={(e) => setEditPaymentForm({ ...editPaymentForm, paymentType: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white capitalize"
                                >
                                    <option value="advance">Advance / Token Deposit</option>
                                    <option value="milestone">Milestone / Part Payment</option>
                                    <option value="final_settlement">Final Settlement</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Method</label>
                                <select
                                    value={editPaymentForm.paymentMethod}
                                    onChange={(e) => setEditPaymentForm({ ...editPaymentForm, paymentMethod: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white capitalize"
                                >
                                    <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                                    <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
                                    <option value="cash">Cash</option>
                                    <option value="cheque">Cheque</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Payment Date</label>
                                <input
                                    type="date"
                                    value={editPaymentForm.paymentDate}
                                    onChange={(e) => setEditPaymentForm({ ...editPaymentForm, paymentDate: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Transaction Ref / UTR</label>
                            <input
                                type="text"
                                placeholder="e.g. UPI Ref #849204820"
                                value={editPaymentForm.transactionReference}
                                onChange={(e) => setEditPaymentForm({ ...editPaymentForm, transactionReference: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-slate-600 dark:text-slate-400 font-semibold mb-1">Notes</label>
                            <textarea
                                rows={2}
                                value={editPaymentForm.notes}
                                onChange={(e) => setEditPaymentForm({ ...editPaymentForm, notes: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditPaymentModalOpen(false);
                                    setEditingPayment(null);
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={actionLoading}
                                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                            >
                                {actionLoading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Custom In-App Delete Confirmation Modal Popup */}
            <Modal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                title={confirmModal.title}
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
                                {confirmModal.message}
                            </p>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                This action is permanent and physically deletes the records directly from the database.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                        <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={actionLoading}
                            onClick={async () => {
                                if (confirmModal.onConfirm) {
                                    await confirmModal.onConfirm();
                                }
                                setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-all flex items-center gap-2 shadow-lg shadow-rose-600/25 cursor-pointer disabled:opacity-50"
                        >
                            {actionLoading ? (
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
