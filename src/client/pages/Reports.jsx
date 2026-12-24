'use client';
import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BarChart3, Users, Camera, AlertTriangle, Download, Calendar, Layers, FileSpreadsheet, Receipt } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { safeFormatDate } from '../utils/date';
import { ExportModal } from '../components/common/ExportModal';
export const Reports = () => {
    const { activeRole } = useAuth();
    const [data, setData] = useState(null);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview');
    const isFinancialRole = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);

    const [isExportOpen, setIsExportOpen] = useState(false);
    const [exportDefaultType, setExportDefaultType] = useState('financial');

    const openExport = (type = 'financial') => {
        setExportDefaultType(type);
        setIsExportOpen(true);
    };
    useEffect(() => {
        const fetchReports = async () => {
            try {
                setLoading(true);
                const [dashRes, projRes] = await Promise.all([
                    api.get('/reports/dashboard'),
                    api.get('/projects?limit=100'),
                ]);
                setData(dashRes);
                setProjects(projRes.data || []);
            }
            catch (err) {
                console.error('Failed to load reports:', err);
            }
            finally {
                setLoading(false);
            }
        };
        fetchReports();
    }, []);
    const handleExportCSV = (reportType) => {
        let csvContent = 'data:text/csv;charset=utf-8,';
        if (reportType === 'financial') {
            csvContent += 'Invoice Number,Project,Client,Due Date,Total Amount,Paid Amount,Outstanding,Status\n';
            const invoices = data?.overdueInvoicesList || [];
            invoices.forEach((inv) => {
                csvContent += `"${inv.invoiceNumber}","${inv.projectName}","${inv.clientName}","${safeFormatDate(inv.dueDate, 'yyyy-MM-dd', '')}",${inv.totalAmount},${inv.paidAmount},${inv.outstandingAmount},"${inv.status || 'overdue'}"\n`;
            });
        }
        else {
            csvContent += 'Project Code,Project Name,Client,Quoted Amount,Status,Shoots Count\n';
            projects.forEach((p) => {
                csvContent += `"${p.projectCode}","${p.name}","${p.client?.name || 'N/A'}",${p.quotedAmount},"${p.status}",${p.projectEvents?.length || 0}\n`;
            });
        }
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `photostudio_${reportType}_report_${safeFormatDate(new Date(), 'yyyyMMdd')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    if (loading) {
        return (<div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full"/>
      </div>);
    }
    const { metrics, staffWorkload = [], assetStats, overdueInvoicesList = [] } = data || {};
    // Compute shoot event types breakdown
    const eventTypeMap = {};
    projects.forEach((p) => {
        (p.projectEvents || []).forEach((e) => {
            eventTypeMap[e.eventType] = (eventTypeMap[e.eventType] || 0) + 1;
        });
    });
    return (<div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Studio Operations & Reports</h1>
          <p className="text-sm text-slate-400">
            {isFinancialRole
            ? 'Financial cash flow, overdue receivables, crew workload, and gear utilization analytics.'
            : 'Shoot operations, crew allocations, and equipment readiness.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFinancialRole && (
            <button
              type="button"
              onClick={() => openExport('financial')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-all shadow-lg shadow-indigo-600/30 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Tax / GST Ledger</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openExport('shoots')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Shoots</span>
          </button>

          <button
            type="button"
            onClick={() => openExport('clients')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Clients</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800">
        <button onClick={() => setActiveTab('overview')} className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'overview'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <BarChart3 className="w-4 h-4"/>
          {isFinancialRole ? 'Financial Overview' : 'Operational Summary'}
        </button>

        <button onClick={() => setActiveTab('shoots')} className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'shoots'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <Calendar className="w-4 h-4"/>
          Shoot Pipeline ({projects.length} Projects)
        </button>

        <button onClick={() => setActiveTab('crew')} className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'crew'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <Users className="w-4 h-4"/>
          Crew Workload
        </button>

        <button onClick={() => setActiveTab('gear')} className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'gear'
            ? 'border-indigo-500 text-indigo-400'
            : 'border-transparent text-slate-400 hover:text-white'}`}>
          <Camera className="w-4 h-4"/>
          Gear Utilization
        </button>
      </div>

      {/* Tab 1: Financial Overview (If financial role) or Quick Shoot Summary */}
      {activeTab === 'overview' && (<div className="space-y-6">
          {isFinancialRole ? (<>
              {/* Financial metric cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card p-5 rounded-2xl border border-slate-800">
                  <span className="text-xs uppercase text-slate-400 font-semibold">Total Revenue Invoiced</span>
                  <p className="text-2xl font-bold text-white mt-2">
                    ₹{(metrics?.expectedRevenue || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Quoted & billed across studio</p>
                </div>

                <div className="glass-card p-5 rounded-2xl border border-slate-800">
                  <span className="text-xs uppercase text-slate-400 font-semibold">Confirmed Cash Collected</span>
                  <p className="text-2xl font-bold text-emerald-400 mt-2">
                    ₹{(metrics?.collectedPayments || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-emerald-400/70 mt-1">Verified receipts in ledger</p>
                </div>

                <div className="glass-card p-5 rounded-2xl border border-slate-800">
                  <span className="text-xs uppercase text-slate-400 font-semibold">Current Outstanding</span>
                  <p className="text-2xl font-bold text-indigo-400 mt-2">
                    ₹{(metrics?.outstandingBalance || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-indigo-400/70 mt-1">Pending client milestone payments</p>
                </div>

                <div className="glass-card p-5 rounded-2xl border border-slate-800">
                  <span className="text-xs uppercase text-slate-400 font-semibold">Overdue Receivables</span>
                  <p className="text-2xl font-bold text-rose-400 mt-2">
                    ₹{(metrics?.overdueAmount || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-rose-400/70 mt-1">Triggered for payment reminders</p>
                </div>
              </div>

              {/* Studio Export & Tax Center Card */}
              <div className="glass-panel p-5 rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/30 to-purple-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                      <FileSpreadsheet className="w-4 h-4" />
                    </span>
                    <h3 className="text-sm font-bold text-white">Export Center & CA Tax Audit Hub</h3>
                  </div>
                  <p className="text-xs text-slate-400 max-w-xl">
                    Generate filtered CSV ledgers for GST returns (GSTR-1 / GSTR-3B), annual financial year audit, shoot schedules, or marketing client lists.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openExport('financial')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/20 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Tax & GST CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openExport('shoots')}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Shoots CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openExport('clients')}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Clients CSV</span>
                  </button>
                </div>
              </div>

              {/* Overdue aging list */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-400"/>
                  <h3 className="text-base font-bold text-white">Overdue Invoices Requiring Follow-Up</h3>
                </div>

                {overdueInvoicesList.length === 0 ? (<p className="text-xs text-slate-400 py-6 text-center">No overdue invoices! Accounts are fully reconciled.</p>) : (<div className="space-y-2">
                    {overdueInvoicesList.map((inv) => (<div key={inv.id} className="p-3 bg-slate-900/60 rounded-xl border border-rose-500/20 text-xs flex justify-between items-center">
                        <div>
                          <span className="font-mono font-bold text-indigo-400">{inv.invoiceNumber}</span>
                          <p className="font-semibold text-white mt-0.5">{inv.projectName}</p>
                          <p className="text-[10px] text-slate-400">Client: {inv.clientName}</p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-sm text-rose-400 block">
                            ₹{inv.outstandingAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-slate-500">outstanding balance</span>
                        </div>
                      </div>))}
                  </div>)}
              </div>
            </>) : (<div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-indigo-400 font-semibold text-sm">
                <Calendar className="w-4 h-4"/>
                <span>Photoshoot Operations Summary</span>
              </div>
              <p className="text-xs text-slate-300">
                You are currently logged in as a <strong>{(activeRole || 'user').replace('_', ' ')}</strong>. Financial balances and invoice details are reserved for studio management. Check the <strong>Shoot Pipeline</strong> and <strong>Crew Workload</strong> tabs for your assignment schedule.
              </p>
            </div>)}
        </div>)}

      {/* Tab 2: Shoot Pipeline */}
      {activeTab === 'shoots' && (<div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Event types distribution */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400"/>
                Photoshoot Event Types Distribution
              </h3>

              <div className="space-y-3">
                {Object.entries(eventTypeMap).map(([type, count]) => (<div key={type} className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                    <span className="font-semibold text-white">{type}</span>
                    <span className="font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md">
                      {count} event{count > 1 ? 's' : ''}
                    </span>
                  </div>))}
              </div>
            </div>

            {/* Project status distribution */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-sky-400"/>
                Project Pipeline Stages
              </h3>

              <div className="space-y-2 text-xs">
                {['enquiry', 'confirmed', 'in_progress', 'editing', 'selection_pending', 'final_delivered', 'completed'].map((st) => {
                const count = projects.filter((p) => p.status === st).length;
                return (<div key={st} className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800 flex justify-between items-center">
                      <span className="capitalize text-slate-300">{st.replace('_', ' ')}</span>
                      <Badge variant={st === 'completed' || st === 'final_delivered' ? 'success' : 'info'} size="sm">
                        {count} project{count !== 1 ? 's' : ''}
                      </Badge>
                    </div>);
            })}
              </div>
            </div>
          </div>
        </div>)}

      {/* Tab 3: Crew Workload */}
      {activeTab === 'crew' && (<div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400"/>
            <h3 className="text-base font-bold text-white">Crew Utilization & Upcoming Shoots</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {staffWorkload.map((staff) => (<div key={staff.id} className="p-4 bg-slate-900/80 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                <div>
                  <span className="font-bold text-sm text-white block">{staff.name}</span>
                  <span className="text-slate-400">{staff.skills || 'Crew'}</span>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-indigo-400 block">{staff.shootsCountNext30Days}</span>
                  <span className="text-[10px] text-slate-400">shoots next 30 days</span>
                </div>
              </div>))}
          </div>
        </div>)}

      {/* Tab 4: Gear Utilization */}
      {activeTab === 'gear' && (<div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-sky-400"/>
            <h3 className="text-base font-bold text-white">Equipment Readiness & Inventory Status</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 uppercase block">Total Gear Items</span>
              <span className="text-2xl font-bold text-white block mt-1">{assetStats?.total || 0}</span>
            </div>
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 uppercase block">Available in Locker</span>
              <span className="text-2xl font-bold text-emerald-400 block mt-1">{assetStats?.available || 0}</span>
            </div>
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 uppercase block">Reserved for Shoots</span>
              <span className="text-2xl font-bold text-indigo-400 block mt-1">{assetStats?.reserved || 0}</span>
            </div>
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 uppercase block">Maintenance / Repair</span>
              <span className="text-2xl font-bold text-rose-400 block mt-1">{assetStats?.maintenance || 0}</span>
            </div>
          </div>
        </div>)}

      {/* Studio Data & Tax Export Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        defaultType={exportDefaultType}
      />
    </div>);
};
