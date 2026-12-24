'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Calendar, Users, Camera, Link as LinkIcon, Send, AlertTriangle, AlertCircle, ShieldAlert, Sparkles, Trash2, Edit, Wallet } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { format } from 'date-fns';
import { safeFormatDate } from '../utils/date';
export const ProjectDetail = () => {
    const { id } = useParams();
    const router = useRouter();
    const { activeRole } = useAuth();
    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [staffList, setStaffList] = useState([]);
    const [assetList, setAssetList] = useState([]);

    // Edit Project State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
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

    const handleOpenEdit = () => {
        if (!project) return;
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
        const updatedFields = {
            name: editFormData.name,
            projectType: editFormData.projectType,
            quotedAmount: editFormData.quotedAmount ? Number(editFormData.quotedAmount) : 0,
            status: editFormData.status,
            bookingDate: editFormData.bookingDate || null,
            notes: editFormData.notes || null,
        };

        const previous = project;
        // Instant Optimistic UI update
        setProject((prev) => (prev ? { ...prev, ...updatedFields } : prev));
        setIsEditModalOpen(false);

        try {
            const res = await api.put(`/projects/${id}`, updatedFields);
            if (res?.id) {
                setProject(res);
            }
            fetchProject(true);
        } catch (err) {
            setProject(previous);
            alert(err.message || 'Failed to update project');
        }
    };

    // Delete Project Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const handleConfirmDelete = async () => {
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/projects/${id}`);
            setIsDeleteModalOpen(false);
            router.push('/projects');
        } catch (err) {
            setDeleteError(err.message || 'Failed to delete project');
        } finally {
            setDeleteSubmitting(false);
        }
    };
    // Assign Staff Modal
    const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
    const [selectedEventId, setSelectedEventId] = useState('');
    const [staffForm, setStaffForm] = useState({
        staffProfileId: '',
        role: 'lead_photographer',
        allowDoubleBooking: false,
        overrideReason: '',
    });
    const [staffConflictWarning, setStaffConflictWarning] = useState(null);
    // Allocate Asset Modal
    const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
    const [assetForm, setAssetForm] = useState({
        assetId: '',
        allowConflict: false,
        overrideReason: '',
    });
    const [assetConflictWarning, setAssetConflictWarning] = useState(null);
    // Add Link Modal
    const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
    const [linkForm, setLinkForm] = useState({
        linkType: 'raw',
        label: '',
        url: '',
        selectionDeadline: '',
    });
    const isFinancialRole = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const canManageTeam = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const fetchProject = async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await api.get(`/projects/${id}`);
            setProject(res);
        }
        catch (err) {
            console.error('Failed to load project:', err);
        }
        finally {
            if (!silent) setLoading(false);
        }
    };
    const fetchResources = async () => {
        try {
            const [staffRes, assetRes] = await Promise.all([
                api.get('/staff?status=active'),
                api.get('/assets?status=all'),
            ]);
            setStaffList(staffRes || []);
            setAssetList(assetRes || []);
            if (staffRes?.length > 0)
                setStaffForm((prev) => ({ ...prev, staffProfileId: staffRes[0].id }));
            if (assetRes?.length > 0)
                setAssetForm((prev) => ({ ...prev, assetId: assetRes[0].id }));
        }
        catch (err) {
            console.error('Failed to load staff/assets:', err);
        }
    };
    useEffect(() => {
        fetchProject();
        if (canManageTeam) {
            fetchResources();
        }
    }, [id, canManageTeam]);
    const handleUpdateStatus = async (newStatus) => {
        const previousStatus = project?.status;
        // Instant Optimistic UI update
        setProject((prev) => (prev ? { ...prev, status: newStatus } : prev));
        try {
            const res = await api.put(`/projects/${id}`, { status: newStatus });
            if (res?.id) setProject(res);
            fetchProject(true);
        }
        catch (err) {
            setProject((prev) => (prev ? { ...prev, status: previousStatus } : prev));
            alert(err.message || 'Failed to update project status');
        }
    };
    const handleOpenStaffModal = (eventId) => {
        setSelectedEventId(eventId);
        setStaffConflictWarning(null);
        const evt = project?.projectEvents?.find((e) => e.id === eventId);
        const assignedIds = new Set(evt?.projectTeam?.map((tm) => tm.staffProfileId) || []);
        const unassigned = staffList.filter((s) => !assignedIds.has(s.id));
        setStaffForm({
            staffProfileId: unassigned[0]?.id || '',
            role: 'lead_photographer',
            allowDoubleBooking: false,
            overrideReason: '',
        });
        setIsStaffModalOpen(true);
    };
    const handleOpenAssetModal = (eventId) => {
        setSelectedEventId(eventId);
        setAssetConflictWarning(null);
        const evt = project?.projectEvents?.find((e) => e.id === eventId);
        const allocatedIds = new Set(evt?.assetAllocations?.map((a) => a.assetId) || []);
        const unallocated = assetList.filter((a) => !allocatedIds.has(a.id));
        setAssetForm({
            assetId: unallocated[0]?.id || assetList[0]?.id || '',
            allowConflict: false,
            overrideReason: '',
        });
        setIsAssetModalOpen(true);
    };
    const handleRemoveStaff = async (eventId, staffProfileId, staffName) => {
        if (!canManageTeam) return;
        if (!window.confirm(`Are you sure you want to remove ${staffName} from this shoot event?`)) {
            return;
        }
        try {
            await api.delete(`/events/${eventId}/staff/${staffProfileId}`);
            fetchProject();
        } catch (err) {
            alert(err.message || 'Failed to remove staff member from shoot event');
        }
    };
    const handleRemoveAsset = async (eventId, allocationId, assetName) => {
        if (!canManageTeam) return;
        if (!window.confirm(`Deallocate gear "${assetName}" from this shoot event?`)) {
            return;
        }
        try {
            await api.delete(`/events/${eventId}/assets/${allocationId}`);
            fetchProject();
        } catch (err) {
            alert(err.message || 'Failed to remove gear allocation');
        }
    };
    const handleAssignStaff = async (e) => {
        e.preventDefault();
        if (!canManageTeam)
            return;
        setStaffConflictWarning(null);
        try {
            await api.post(`/events/${selectedEventId}/staff`, staffForm);
            setIsStaffModalOpen(false);
            fetchProject();
        }
        catch (err) {
            if (err.message && err.message.includes('Double-booking')) {
                setStaffConflictWarning(err.message);
            }
            else {
                alert(err.message || 'Staff assignment failed');
            }
        }
    };
    const handleAllocateAsset = async (e) => {
        e.preventDefault();
        if (!canManageTeam)
            return;
        setAssetConflictWarning(null);
        try {
            await api.post(`/events/${selectedEventId}/assets`, assetForm);
            setIsAssetModalOpen(false);
            fetchProject();
        }
        catch (err) {
            if (err.message && err.message.includes('conflict')) {
                setAssetConflictWarning(err.message);
            }
            else {
                alert(err.message || 'Asset allocation failed');
            }
        }
    };
    const handleAddLink = async (e) => {
        e.preventDefault();
        try {
            await api.post('/links', {
                projectEventId: selectedEventId,
                ...linkForm,
            });
            setIsLinkModalOpen(false);
            setLinkForm({ linkType: 'raw', label: '', url: '', selectionDeadline: '' });
            fetchProject();
        }
        catch (err) {
            alert(err.message || 'Failed to add photo delivery link');
        }
    };
    const handleAddDemoLinks = async (eventId) => {
        try {
            await api.post('/links/demo-links', { projectEventId: eventId });
            fetchProject();
        }
        catch (err) {
            alert(err.message || 'Failed to add demo links');
        }
    };
    const handleSendLinkEmail = async (linkId, clientEmail) => {
        if (!window.confirm(`Dispatch email with gallery link to ${clientEmail}?`))
            return;
        try {
            const res = await api.post('/links/send-email', {
                linkId,
                recipientEmail: clientEmail,
            });
            alert(`Gallery email dispatched! Provider: ${res.provider}. Message ID: ${res.messageId}`);
        }
        catch (err) {
            alert(err.message || 'Failed to dispatch email');
        }
    };
    const currentEvent = project?.projectEvents?.find((e) => e.id === selectedEventId);
    const currentAssignedStaffIds = new Set(currentEvent?.projectTeam?.map((tm) => tm.staffProfileId) || []);
    const unassignedStaffList = staffList.filter((s) => !currentAssignedStaffIds.has(s.id));
    const alreadyAssignedStaffList = staffList.filter((s) => currentAssignedStaffIds.has(s.id));

    const currentAllocatedAssetIds = new Set(currentEvent?.assetAllocations?.map((a) => a.assetId) || []);
    const unallocatedAssetList = assetList.filter((a) => !currentAllocatedAssetIds.has(a.id));
    const alreadyAllocatedAssetList = assetList.filter((a) => currentAllocatedAssetIds.has(a.id));

    if (loading) {
        return (<div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full"/>
      </div>);
    }
    if (!project) {
        return <div className="text-center py-12 text-slate-400">Project not found.</div>;
    }
    return (<div className="space-y-6">
      {/* Back link */}
      <Link href="/projects" className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors">
        <ArrowLeft className="w-4 h-4"/> Back to Projects List
      </Link>

      {/* Project Overview Card */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md">
              {project.projectCode}
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5 flex-wrap">
              <span>{project.name}</span>
              {(project.isShared || project.client?.clientType === 'shared_resource') && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Shared Project
                </span>
              )}
            </h1>
          </div>

          <p className="text-sm text-slate-300 mt-2 flex items-center gap-2 flex-wrap">
            <span>Client:{' '}
            <Link href={`/clients/${project.client.id}`} className="text-indigo-400 font-semibold hover:underline">
              {project.client.name}
            </Link>{' '}
            ({project.client.phone})</span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
              project.client?.clientType === 'shared_resource'
                ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
            }`}>
              {project.client?.clientType === 'shared_resource' ? 'Shared Resource Client' : 'Direct Client'}
            </span>
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span>Package: <strong className="text-white">{project.packageName || project.projectType}</strong></span>
            <span>Booking Date: <strong className="text-white">{safeFormatDate(project.bookingDate || project.createdAt, 'dd MMM yyyy')}</strong></span>
            {isFinancialRole && (<span>Quoted: <strong className="text-indigo-400">₹{Number(project.quotedAmount).toLocaleString('en-IN')}</strong></span>)}
          </div>
        </div>

        {/* Status Dropdown & Actions */}
        <div className="flex flex-col sm:items-end gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/projects/${project.id}/financials`}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors font-semibold"
            >
              <Wallet className="w-3.5 h-3.5"/>
              Expenses & Financials
            </Link>
            <button
              type="button"
              onClick={handleOpenEdit}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 transition-colors cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5"/>
              Edit Project
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setIsDeleteModalOpen(true);
              }}
              className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5"/>
              Delete Project
            </button>
          </div>

          <div className="flex flex-col sm:items-end gap-1">
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Workflow Status
            </label>
            <select value={project.status} onChange={(e) => handleUpdateStatus(e.target.value)} disabled={!canManageTeam} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-indigo-500 cursor-pointer disabled:opacity-70">
              <option value="enquiry">Enquiry</option>
              <option value="quoted">Quoted</option>
              <option value="confirmed">Confirmed</option>
              <option value="in_progress">In Progress</option>
              <option value="editing">Editing</option>
              <option value="selection_pending">Selection Pending</option>
              <option value="final_delivered">Final Delivered</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events / Shoots Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400"/>
            Shoot Events & Coverage Schedule ({project.projectEvents.length})
          </h2>
        </div>

        <div className="space-y-6">
          {project.projectEvents.map((evt) => (<div key={evt.id} className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
              {/* Event Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-400">
                      {safeFormatDate(evt.eventDate, 'EEEE, dd MMMM yyyy')}
                    </span>
                    {evt.startTime && <span className="text-xs text-slate-400">• {evt.startTime} - {evt.endTime}</span>}
                    <Badge variant="info" size="sm">
                      {evt.eventType}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-white mt-1">{evt.venueName || 'Venue TBD'}</h3>
                  {evt.venueAddress && <p className="text-xs text-slate-400">{evt.venueAddress}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canManageTeam && (<>
                      <button onClick={() => handleOpenStaffModal(evt.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer">
                        <Users className="w-3.5 h-3.5 text-indigo-400"/>
                        Assign Crew
                      </button>

                      <button onClick={() => handleOpenAssetModal(evt.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer">
                        <Camera className="w-3.5 h-3.5 text-sky-400"/>
                        Allocate Gear
                      </button>
                    </>)}

                  <button onClick={() => handleAddDemoLinks(evt.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-500/15 border border-purple-500/30 text-purple-300 hover:bg-purple-500/25 flex items-center gap-1.5 transition-colors cursor-pointer">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400"/>
                    + Add Demo Links
                  </button>

                  <button onClick={() => {
                setSelectedEventId(evt.id);
                setIsLinkModalOpen(true);
            }} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-colors shadow-lg shadow-indigo-600/20">
                    <LinkIcon className="w-3.5 h-3.5"/>
                    Add Custom Link
                  </button>
                </div>
              </div>

              {/* Three column detail: Team, Equipment, Links */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 1. Team Crew */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-400"/>
                    Assigned Crew ({evt.projectTeam?.length || 0})
                  </h4>

                  {evt.projectTeam?.length === 0 ? (<p className="text-xs text-slate-500 italic">No staff assigned yet.</p>) : (<div className="space-y-2">
                      {evt.projectTeam.map((tm) => (<div key={tm.id} className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs flex items-center justify-between gap-2 group">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white truncate">{tm.staffProfile.name}</span>
                              <span className="text-[10px] text-indigo-400 capitalize px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 shrink-0">
                                {tm.role.replace('_', ' ')}
                              </span>
                            </div>
                            {tm.notes && <p className="text-[10px] text-slate-400 mt-1 truncate">{tm.notes}</p>}
                          </div>
                          {canManageTeam && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStaff(evt.id, tm.staffProfile.id, tm.staffProfile.name)}
                              title={`Remove ${tm.staffProfile.name} from shoot`}
                              className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>))}
                    </div>)}
                </div>

                {/* 2. Equipment Allocations */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-sky-400"/>
                    Allocated Gear ({evt.assetAllocations?.length || 0})
                  </h4>

                  {evt.assetAllocations?.length === 0 ? (<p className="text-xs text-slate-500 italic">No gear allocated yet.</p>) : (<div className="space-y-2">
                      {evt.assetAllocations.map((alloc) => (<div key={alloc.id} className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs flex items-center justify-between gap-2 group">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white truncate">
                                {alloc.asset.make} {alloc.asset.model}
                              </span>
                              <span className="text-[10px] font-mono text-sky-400 shrink-0">{alloc.asset.assetCode}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 capitalize mt-0.5 truncate">
                              Status: {alloc.status} • Condition: {alloc.asset.condition}
                            </p>
                          </div>
                          {canManageTeam && (
                            <button
                              type="button"
                              onClick={() => handleRemoveAsset(evt.id, alloc.id, `${alloc.asset.make} ${alloc.asset.model} (${alloc.asset.assetCode})`)}
                              title={`Deallocate ${alloc.asset.assetCode}`}
                              className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>))}
                    </div>)}
                </div>

                {/* 3. Photo Delivery Links */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <LinkIcon className="w-3.5 h-3.5 text-purple-400"/>
                    Galleries & Delivery ({evt.projectLinks?.length || 0})
                  </h4>

                  {evt.projectLinks?.length === 0 ? (<p className="text-xs text-slate-500 italic">No gallery links posted yet.</p>) : (<div className="space-y-2">
                      {evt.projectLinks.map((lk) => (<div key={lk.id} className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <Badge variant="purple" size="sm">
                                {lk.linkType}
                              </Badge>
                              <p className="font-semibold text-white mt-1">{lk.label}</p>
                            </div>
                            {isFinancialRole && (<button onClick={() => handleSendLinkEmail(lk.id, project.client.email)} title="Email gallery link to client" className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 transition-colors">
                                <Send className="w-3.5 h-3.5"/>
                              </button>)}
                          </div>

                          <a href={lk.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-indigo-400 hover:underline truncate block">
                            {lk.url}
                          </a>

                          {lk.selectionDeadline && (<p className="text-[10px] text-rose-400">
                              Deadline: {safeFormatDate(lk.selectionDeadline, 'dd MMM yyyy')}
                            </p>)}
                        </div>))}
                    </div>)}
                </div>
              </div>
            </div>))}
        </div>
      </div>

      {/* Assign Crew Modal (Only for managers/owners) */}
      {canManageTeam && (<Modal isOpen={isStaffModalOpen} onClose={() => setIsStaffModalOpen(false)} title="Assign Crew Member to Shoot" subtitle="Select photographer, cinematographer or assistant with double-booking check.">
          <form onSubmit={handleAssignStaff} className="space-y-4">
            {staffConflictWarning && (<div className="p-3 bg-orange-500/15 border border-orange-500/30 rounded-xl text-orange-300 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-orange-400"/>
                  Double-Booking Warning
                </div>
                <p>{staffConflictWarning}</p>
                <label className="flex items-center gap-2 text-xs font-semibold text-white pt-1">
                  <input type="checkbox" checked={staffForm.allowDoubleBooking} onChange={(e) => setStaffForm({ ...staffForm, allowDoubleBooking: e.target.checked })} className="rounded border-slate-700 bg-slate-900 text-orange-500"/>
                  Override warning with authorized audit note
                </label>
                {staffForm.allowDoubleBooking && (<input placeholder="Reason for double-booking override..." value={staffForm.overrideReason} onChange={(e) => setStaffForm({ ...staffForm, overrideReason: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white"/>)}
              </div>)}

            {unassignedStaffList.length === 0 ? (
              <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-xs text-indigo-300">
                All active crew members in your studio are already assigned to this shoot event.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Staff Member *</label>
                <select value={staffForm.staffProfileId} onChange={(e) => setStaffForm({ ...staffForm, staffProfileId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500">
                  {unassignedStaffList.map((s) => (<option key={s.id} value={s.id}>
                      {s.name} ({s.skills || 'Crew'})
                    </option>))}
                  {alreadyAssignedStaffList.map((s) => (<option key={s.id} value={s.id} disabled className="text-slate-500">
                      {s.name} — (Already Assigned to this shoot)
                    </option>))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Shoot Role *</label>
              <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500">
                <option value="lead_photographer">Lead Photographer</option>
                <option value="second_shooter">Second Shooter</option>
                <option value="cinematographer">Cinematographer / Video</option>
                <option value="drone_pilot">Drone Pilot</option>
                <option value="assistant">Lighting / Gear Assistant</option>
                <option value="editor">Editor / Retoucher</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button type="button" onClick={() => setIsStaffModalOpen(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
                Cancel
              </button>
              <button type="submit" disabled={unassignedStaffList.length === 0} className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white shadow-lg shadow-indigo-600/20">
                Confirm Assignment
              </button>
            </div>
          </form>
        </Modal>)}

      {/* Allocate Gear Modal (Only for managers/owners) */}
      {canManageTeam && (<Modal isOpen={isAssetModalOpen} onClose={() => setIsAssetModalOpen(false)} title="Allocate Equipment to Shoot" subtitle="Reserve camera body, prime lens, lighting or drone.">
          <form onSubmit={handleAllocateAsset} className="space-y-4">
            {assetConflictWarning && (<div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldAlert className="w-4 h-4 text-rose-400"/>
                  Equipment Conflict Warning
                </div>
                <p>{assetConflictWarning}</p>
                <label className="flex items-center gap-2 text-xs font-semibold text-white pt-1">
                  <input type="checkbox" checked={assetForm.allowConflict} onChange={(e) => setAssetForm({ ...assetForm, allowConflict: e.target.checked })} className="rounded border-slate-700 bg-slate-900 text-orange-500"/>
                  Override conflict with audit justification
                </label>
                {assetForm.allowConflict && (<input placeholder="Reason for equipment override..." value={assetForm.overrideReason} onChange={(e) => setAssetForm({ ...assetForm, overrideReason: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white"/>)}
              </div>)}

            {unallocatedAssetList.length === 0 ? (
              <div className="p-3 bg-sky-500/10 border border-sky-500/20 rounded-xl text-xs text-sky-300">
                All gear in your inventory is already allocated to this shoot event.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Gear *</label>
                <select value={assetForm.assetId} onChange={(e) => setAssetForm({ ...assetForm, assetId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500">
                  {unallocatedAssetList.map((a) => (<option key={a.id} value={a.id}>
                      {a.assetCode} — {a.make} {a.model} ({a.status})
                    </option>))}
                  {alreadyAllocatedAssetList.map((a) => (<option key={a.id} value={a.id} disabled className="text-slate-500">
                      {a.assetCode} — (Already Allocated to this shoot)
                    </option>))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button type="button" onClick={() => setIsAssetModalOpen(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
                Cancel
              </button>
              <button type="submit" disabled={unallocatedAssetList.length === 0} className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white shadow-lg shadow-indigo-600/20">
                Allocate Equipment
              </button>
            </div>
          </form>
        </Modal>)}

      {/* Add Gallery Link Modal (Available for photographers and managers) */}
      <Modal isOpen={isLinkModalOpen} onClose={() => setIsLinkModalOpen(false)} title="Add Photo Delivery Link" subtitle="Store external gallery or review link (raw proofs, selection, or final download).">
        <form onSubmit={handleAddLink} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Gallery Type *</label>
              <select value={linkForm.linkType} onChange={(e) => setLinkForm({ ...linkForm, linkType: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500">
                <option value="raw">RAW Photo Stash</option>
                <option value="selection">Client Selection Gallery</option>
                <option value="preview">Teaser / Sneak Peek</option>
                <option value="final">Final Edited Delivery</option>
                <option value="backup">Cloud Backup</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Label *</label>
              <input required placeholder="e.g. Haldi Selection Proofs" value={linkForm.label} onChange={(e) => setLinkForm({ ...linkForm, label: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"/>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Gallery Web URL *</label>
            <input type="url" required placeholder="https://proofs.mystudio.com/gallery/123" value={linkForm.url} onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"/>
          </div>

          {linkForm.linkType === 'selection' && (<div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Client Selection Deadline</label>
              <input type="date" value={linkForm.selectionDeadline} onChange={(e) => setLinkForm({ ...linkForm, selectionDeadline: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"/>
            </div>)}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button type="button" onClick={() => setIsLinkModalOpen(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20">
              Add Link
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT PROJECT MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Shoot Project"
        subtitle={`Update details and commercial parameters for "${project?.name || 'Project'}".`}
      >
        <form onSubmit={handleUpdateProject} className="space-y-4">
          {editError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
              {editError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Project Name *</label>
            <input
              required
              value={editFormData.name}
              onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Project Genre</label>
              <select
                value={editFormData.projectType}
                onChange={(e) => setEditFormData({ ...editFormData, projectType: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="wedding">Wedding</option>
                <option value="engagement">Pre-Wedding / Engagement</option>
                <option value="portrait">Editorial Portrait</option>
                <option value="corporate">Corporate / Commercial</option>
                <option value="fashion">Fashion & Lookbook</option>
                <option value="maternity">Maternity & Newborn</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Workflow Status</label>
              <select
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="enquiry">Enquiry</option>
                <option value="quoted">Quoted</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In Progress</option>
                <option value="editing">Editing</option>
                <option value="selection_pending">Selection Pending</option>
                <option value="final_delivered">Final Delivered</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Quoted Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={editFormData.quotedAmount}
                onChange={(e) => setEditFormData({ ...editFormData, quotedAmount: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Booking Date</label>
              <input
                type="date"
                value={editFormData.bookingDate}
                onChange={(e) => setEditFormData({ ...editFormData, bookingDate: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Notes & Scope</label>
            <textarea
              rows={3}
              value={editFormData.notes}
              onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSubmitting}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              {editSubmitting ? 'Saving...' : 'Save Changes'}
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
                <span className="text-rose-400 font-bold">"{project?.name}"</span>?
              </p>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                This will physically delete this project, its scheduled shoot events, crew assignments, equipment allocations, and invoices directly from the database.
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
    </div>);
};
