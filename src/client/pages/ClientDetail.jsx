'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '../api/client';
import { ArrowLeft, FolderKanban, Receipt, Phone, Mail, MapPin, ExternalLink, Archive, Handshake, Users, Camera, Edit, Trash2, AlertTriangle, AlertCircle } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { safeFormatDate } from '../utils/date';
export const ClientDetail = () => {
    const { id } = useParams();
    const router = useRouter();
    const [client, setClient] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('projects');
    const fetchClient = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/clients/${id}`);
            setClient(res);
        }
        catch (err) {
            console.error('Failed to load client:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchClient();
    }, [id]);

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editFormData, setEditFormData] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
        preferredContact: 'phone',
        clientType: 'direct',
        notes: '',
        status: 'active',
    });
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState(null);

    const handleOpenEdit = () => {
        if (!client) return;
        setEditFormData({
            name: client.name || '',
            phone: client.phone || '',
            email: client.email || '',
            address: client.address || '',
            preferredContact: client.preferredContact || 'phone',
            clientType: client.clientType || 'direct',
            notes: client.notes || '',
            status: client.status || 'active',
        });
        setEditError(null);
        setIsEditModalOpen(true);
    };

    const handleUpdateClient = async (e) => {
        e.preventDefault();
        setEditError(null);
        setEditSubmitting(true);
        try {
            await api.put(`/clients/${id}`, editFormData);
            setIsEditModalOpen(false);
            fetchClient();
        } catch (err) {
            setEditError(err.message || 'Failed to update client profile');
        } finally {
            setEditSubmitting(false);
        }
    };

    // Delete Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const handleConfirmDelete = async () => {
        try {
            setDeleteSubmitting(true);
            setDeleteError(null);
            await api.delete(`/clients/${id}`);
            setIsDeleteModalOpen(false);
            router.push('/clients');
        } catch (err) {
            setDeleteError(err.message || 'Failed to delete client');
        } finally {
            setDeleteSubmitting(false);
        }
    };
    if (loading) {
        return (<div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full"/>
      </div>);
    }
    if (!client) {
        return <div className="text-center py-12 text-slate-400">Client profile not found.</div>;
    }
    const { financialSummary, projects = [] } = client;
    return (<div className="space-y-6">
      {/* Back button */}
      <Link href="/clients" className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors">
        <ArrowLeft className="w-4 h-4"/> Back to Clients List
      </Link>

      {/* Header Profile Card */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-md">
              {client.clientCode}
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight">{client.name}</h1>
            <Badge variant={client.status === 'active' ? 'success' : 'neutral'} size="sm">
              {client.status}
            </Badge>
            {client.clientType === 'shared_resource' ? (
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-purple-500/15 text-purple-400 border border-purple-500/30">
                Shared Resource Client
              </span>
            ) : (
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                Direct Studio Client
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            {client.phone && (<span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-500"/> {client.phone} ({client.preferredContact})
              </span>)}
            {client.email && (<span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-500"/> {client.email}
              </span>)}
            {client.address && (<span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-500"/> {client.address}
              </span>)}
          </div>

          {client.notes && (<p className="mt-3 text-xs text-slate-300 bg-slate-900/60 p-3 rounded-xl border border-slate-800 max-w-2xl">
              {client.notes}
            </p>)}
        </div>

        {/* Financial Summary & Actions */}
        <div className="flex flex-col sm:items-end gap-3 shrink-0">
          <div className="flex items-center gap-3 text-right">
            <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
              <span className="text-[10px] text-slate-400 block uppercase">Total Billed</span>
              <span className="font-bold text-base text-white">
                ₹{(financialSummary?.totalBilled || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
              <span className="text-[10px] text-slate-400 block uppercase">Outstanding</span>
              <span className={`font-bold text-base ${financialSummary?.outstandingBalance > 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                ₹{(financialSummary?.outstandingBalance || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenEdit}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 transition-colors cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5"/>
              Edit Profile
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
              Delete Profile
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 overflow-x-auto">
        <button onClick={() => setActiveTab('projects')} className={`pb-3 px-4 text-xs font-semibold tracking-wider uppercase transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap ${activeTab === 'projects'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <FolderKanban className="w-4 h-4"/>
          Projects & Shoots ({projects.length})
        </button>

        <button onClick={() => setActiveTab('shared')} className={`pb-3 px-4 text-xs font-semibold tracking-wider uppercase transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap ${activeTab === 'shared'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <Handshake className="w-4 h-4"/>
          Shared Resource Shoots ({client.sharedResourceRequests?.length || 0})
        </button>

        <button onClick={() => setActiveTab('invoices')} className={`pb-3 px-4 text-xs font-semibold tracking-wider uppercase transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap ${activeTab === 'invoices'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <Receipt className="w-4 h-4"/>
          Invoices & Ledger
        </button>
      </div>

      {/* Tab 1: Projects & Shoot Timeline */}
      {activeTab === 'projects' && (<div className="space-y-4">
          {projects.length === 0 ? (<div className="glass-panel p-8 text-center rounded-2xl border border-slate-800">
              <p className="text-xs text-slate-400">No projects booked for this client yet.</p>
            </div>) : (projects.map((proj) => (<div key={proj.id} className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-mono text-indigo-400">{proj.projectCode}</span>
                    <h3 className="text-base font-bold text-white">{proj.name}</h3>
                    <p className="text-xs text-slate-400">{proj.packageName || proj.projectType}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="info" size="sm">
                      {proj.status.replace('_', ' ')}
                    </Badge>
                    <Link href={`/projects/${proj.id}`} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1">
                      View Details <ExternalLink className="w-3.5 h-3.5"/>
                    </Link>
                  </div>
                </div>

                {/* Shoot Events List */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Scheduled Events ({proj.projectEvents.length})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {proj.projectEvents.map((evt) => (<div key={evt.id} className="p-3 bg-slate-900/60 rounded-xl border border-slate-800/60 text-xs space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold text-white">{evt.eventType}</span>
                          <span className="text-indigo-400 font-medium">
                            {safeFormatDate(evt.eventDate, 'dd MMM yyyy')}
                          </span>
                        </div>
                        <p className="text-slate-400">{evt.venueName || 'Venue TBD'}</p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                          <span>Crew: {evt.projectTeam?.length || 0}</span>
                          <span>Galleries: {evt.projectLinks?.length || 0}</span>
                        </div>
                      </div>))}
                  </div>
                </div>
              </div>)))}
        </div>)}

      {/* Tab: Shared Resource Shoots & Outsourced Crew */}
      {activeTab === 'shared' && (<div className="space-y-4">
          {(client.sharedResourceRequests || []).length === 0 ? (
            <div className="glass-panel p-8 text-center rounded-2xl border border-slate-800">
              <Handshake className="w-8 h-8 text-slate-600 mx-auto mb-2"/>
              <p className="text-xs text-slate-400">No shared resource shoots recorded for this client yet.</p>
              <Link href="/shared-resources" className="mt-3 inline-block px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">
                + Add Shared Resource Shoot
              </Link>
            </div>
          ) : (
            (client.sharedResourceRequests || []).map((sr) => (
              <div key={sr.id} className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">{sr.title}</h3>
                      <Badge variant={sr.status === 'accepted' ? 'success' : 'info'} size="sm">
                        {sr.status === 'accepted' ? 'Confirmed' : sr.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Partner: <strong className="text-slate-200">{sr.partner?.name || 'Partner Studio'}</strong>
                      {sr.partner?.contactPerson && ` (${sr.partner.contactPerson})`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <div className="bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-800 text-xs">
                      <span className="text-[10px] text-slate-400 block uppercase">Agreed Total</span>
                      <span className="font-bold text-emerald-400">₹{Number(sr.totalAmount).toLocaleString('en-IN')}</span>
                    </div>
                    <Link href="/shared-resources" className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">
                      Manage Shoot
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-900/40 p-3 rounded-xl border border-slate-800 text-slate-300">
                  <div>
                    <span className="text-slate-500">Dates: </span>
                    <span className="font-semibold">{safeFormatDate(sr.startDate, 'dd MMM yyyy')} - {safeFormatDate(sr.endDate, 'dd MMM yyyy')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Call Time: </span>
                    <span className="font-semibold">{sr.callTime || 'Standard'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Venue: </span>
                    <span className="font-semibold">{sr.shootLocation || 'Studio Venue'}</span>
                  </div>
                </div>

                {sr.items?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Shared Resources ({sr.items.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {sr.items.map((it) => (
                        <div key={it.id} className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs flex items-center justify-between">
                          <span className="font-medium text-slate-200">{it.itemName} (x{it.quantity})</span>
                          <span className="font-bold text-emerald-400">₹{Number(it.agreedRate).toLocaleString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>)}

      {/* Tab 2: Invoices & Ledger */}
      {activeTab === 'invoices' && (<div className="space-y-4">
          {projects.flatMap((p) => p.invoices).length === 0 ? (<div className="glass-panel p-8 text-center rounded-2xl border border-slate-800">
              <p className="text-xs text-slate-400">No invoices issued for this client yet.</p>
            </div>) : (<div className="glass-panel overflow-hidden rounded-2xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Invoice #</th>
                    <th className="px-5 py-3">Issue Date</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {projects.flatMap((p) => p.invoices).map((inv) => (<tr key={inv.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-white">{inv.invoiceNumber}</td>
                      <td className="px-5 py-3.5 text-slate-400">{safeFormatDate(inv.issueDate, 'dd MMM yyyy')}</td>
                      <td className="px-5 py-3.5 text-slate-400">{safeFormatDate(inv.dueDate, 'dd MMM yyyy')}</td>
                      <td className="px-5 py-3.5 font-bold text-white">₹{Number(inv.totalAmount).toLocaleString('en-IN')}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={inv.status === 'paid' ? 'success' : inv.status === 'overdue' ? 'danger' : 'warning'} size="sm">
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link href={`/finance`} className="text-indigo-400 hover:underline">
                          View Invoices →
                        </Link>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>)}

      {/* EDIT CLIENT PROFILE MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Client Profile"
        subtitle={`Update details and contact info for ${client?.name || 'Client'}.`}
      >
        <form onSubmit={handleUpdateClient} className="space-y-4">
          {editError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
              {editError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Client Full Name *</label>
            <input
              required
              value={editFormData.name}
              onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Client Type</label>
              <select
                value={editFormData.clientType}
                onChange={(e) => setEditFormData({ ...editFormData, clientType: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="direct">Direct Studio Client</option>
                <option value="shared_resource">Shared Resource Client</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Account Status</label>
              <select
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Phone</label>
              <input
                value={editFormData.phone}
                onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={editFormData.email}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Address</label>
            <input
              value={editFormData.address}
              onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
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

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSubmitting}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 cursor-pointer"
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
                <span className="text-rose-400 font-bold">"{client?.name}"</span>?
              </p>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                This will physically remove this client and all associated project bookings, shoot events, allocations, and invoices directly from the database.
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
