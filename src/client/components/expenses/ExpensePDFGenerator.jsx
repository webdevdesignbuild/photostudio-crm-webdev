'use client';
import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';
import { formatINR, buildUpiPaymentUri, isValidUpiId } from '../../utils/currency';
import { safeFormatDate } from '../../utils/date';

export function buildStatementFileName(projectName) {
    const slug = String(projectName || 'event-expense-statement')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return `${slug || 'expense-statement'}-statement.pdf`;
}

export const ExpensePDFGenerator = ({
    studio,
    project,
    expenses = [],
    summary,
    publicShareUrl = '',
    paymentRequest = null,
    showProfitOnPdf = false,
}) => {
    const sheetRef = useRef(null);
    const [downloading, setDownloading] = useState(false);
    const [shareQrDataUrl, setShareQrDataUrl] = useState('');
    const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');

    const primaryEvent = project?.projectEvents?.[0] || null;
    const upiAmount = paymentRequest?.amount || summary?.paymentPending || summary?.totalExpenses || 0;
    const upiId = paymentRequest?.upiId || studio?.upiId || '';
    const payeeName = paymentRequest?.payeeName || studio?.upiPayeeName || studio?.name || '';
    const upiUri = isValidUpiId(upiId) && Number(upiAmount) > 0
        ? buildUpiPaymentUri({
              upiId,
              payeeName,
              amount: upiAmount,
              description: `${project?.name || 'Event'} Payment`,
          })
        : '';

    useEffect(() => {
        if (publicShareUrl) {
            QRCode.toDataURL(publicShareUrl, { width: 180, margin: 1 })
                .then(setShareQrDataUrl)
                .catch(() => setShareQrDataUrl(''));
        } else {
            setShareQrDataUrl('');
        }
    }, [publicShareUrl]);

    useEffect(() => {
        if (upiUri) {
            QRCode.toDataURL(upiUri, { width: 180, margin: 1 })
                .then(setPaymentQrDataUrl)
                .catch(() => setPaymentQrDataUrl(''));
        } else {
            setPaymentQrDataUrl('');
        }
    }, [upiUri]);

    const handleDownloadPdf = async () => {
        if (!sheetRef.current) return;
        try {
            setDownloading(true);
            const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
                import('html2canvas'),
                import('jspdf'),
            ]);

            const canvas = await html2canvas(sheetRef.current, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const imgProps = pdf.getImageProperties(imgData);
            const pdfHeight = (imgProps.height * pageWidth) / imgProps.width;

            let heightLeft = pdfHeight;
            let position = 0;

            pdf.addImage(imgData, 'PNG', 0, position, pageWidth, pdfHeight);
            heightLeft -= pageHeight;

            while (heightLeft > 0) {
                position = heightLeft - pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, pageWidth, pdfHeight);
                heightLeft -= pageHeight;
            }

            pdf.save(buildStatementFileName(project?.name));
        } catch (err) {
            console.error('PDF generation failed:', err);
            alert('Unable to generate PDF automatically. Please use Print Statement instead.');
        } finally {
            setDownloading(false);
        }
    };

    const generatedDate = safeFormatDate(new Date(), 'dd MMM yyyy, hh:mm a');

    return (
        <div className="space-y-4">
            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 cursor-pointer"
                >
                    <Printer className="w-4 h-4" />
                    <span>Print Statement</span>
                </button>
                <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadPdf}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer disabled:opacity-50"
                >
                    <Download className="w-4 h-4" />
                    <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
                </button>
            </div>

            {/* A4 Printable / Exportable White Paper Statement */}
            <div
                id="printable-statement"
                ref={sheetRef}
                className="bg-white text-slate-900 p-6 sm:p-10 rounded-2xl border border-slate-200 shadow-xl space-y-6 font-sans"
            >
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-slate-200 pb-5">
                    <div className="flex items-start gap-3">
                        {studio?.logoUrl && (
                            <img
                                src={studio.logoUrl}
                                alt={studio.name}
                                className="h-14 w-14 object-contain rounded-xl border border-slate-200 p-1 bg-white shrink-0"
                            />
                        )}
                        <div className="space-y-1">
                            <h2 className="font-extrabold text-xl text-slate-950 tracking-tight">
                                {studio?.name || 'Photography Studio'}
                            </h2>
                            <p className="text-xs text-slate-600">
                                {[studio?.address, studio?.city].filter(Boolean).join(', ') || 'India'}
                            </p>
                            <p className="text-xs text-slate-600">
                                {[studio?.phone, studio?.email].filter(Boolean).join(' • ')}
                            </p>
                        </div>
                    </div>

                    <div className="sm:text-right space-y-1">
                        <span className="inline-block px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase tracking-wider">
                            Event Expense Statement
                        </span>
                        <h3 className="font-bold text-base text-slate-900">{project?.name}</h3>
                        <p className="text-xs text-slate-600">
                            Generated: <strong>{generatedDate}</strong>
                        </p>
                    </div>
                </div>

                {/* Event & Client Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Event Details
                        </span>
                        <p className="font-bold text-slate-900">{project?.name}</p>
                        <p className="text-slate-600">
                            Date:{' '}
                            <strong>
                                {safeFormatDate(primaryEvent?.eventDate || project?.bookingDate || project?.createdAt, 'dd MMMM yyyy')}
                            </strong>
                        </p>
                        {primaryEvent?.venueName && (
                            <p className="text-slate-600">Venue: {primaryEvent.venueName}</p>
                        )}
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Client Details
                        </span>
                        <p className="font-bold text-slate-900">{project?.client?.name || 'Client'}</p>
                        {project?.client?.phone && <p className="text-slate-600">Phone: {project.client.phone}</p>}
                        {project?.client?.email && <p className="text-slate-600">Email: {project.client.email}</p>}
                    </div>
                </div>

                {/* Itemized Expense Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                            <tr>
                                <th className="py-2.5 px-3 w-10 text-center">#</th>
                                <th className="py-2.5 px-3">Category</th>
                                <th className="py-2.5 px-3">Description</th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-slate-800">
                            {expenses.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                                        No expenses itemized for this event.
                                    </td>
                                </tr>
                            ) : (
                                expenses.map((exp, idx) => (
                                    <tr key={exp.id || idx}>
                                        <td className="py-2.5 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                                            {exp.category?.name || exp.categoryName || 'Other'}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-700">
                                            <span className="font-medium text-slate-900">{exp.title}</span>
                                            {exp.description && (
                                                <span className="text-slate-500 block text-[11px]">{exp.description}</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                            {safeFormatDate(exp.expenseDate, 'dd MMM yyyy')}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                            {formatINR(exp.amount)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                            <tr>
                                <td colSpan={4} className="py-3 px-3 text-right uppercase text-[11px] tracking-wider">
                                    Total Expenses
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-sm text-slate-950">
                                    {formatINR(summary?.totalExpenses || 0)}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Payment & Totals + QR Codes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 items-start">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Client Payment Details
                        </h4>
                        <div className="flex justify-between">
                            <span className="text-slate-600">Total Package / Billed Amount:</span>
                            <span className="font-mono font-bold text-slate-900">
                                {formatINR(summary?.totalRevenue || 0)}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-600">Amount Received:</span>
                            <span className="font-mono font-bold text-emerald-700">
                                {formatINR(summary?.paymentReceived || 0)}
                            </span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-slate-200">
                            <span className="font-bold text-slate-800">Pending Amount:</span>
                            <span className="font-mono font-bold text-amber-700">
                                {formatINR(summary?.paymentPending || 0)}
                            </span>
                        </div>

                        {showProfitOnPdf && (
                            <div className="flex justify-between pt-2 mt-2 border-t-2 border-slate-300">
                                <span className="font-bold text-slate-900">Net Profit:</span>
                                <span className="font-mono font-black text-emerald-700">
                                    {formatINR(summary?.netProfit || 0)}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-4">
                        {paymentQrDataUrl && (
                            <div className="text-center p-3 rounded-xl border border-slate-200 bg-white">
                                <img src={paymentQrDataUrl} alt="UPI Payment QR" className="w-24 h-24 mx-auto" />
                                <p className="text-[10px] font-bold text-slate-800 mt-1">Scan to Pay via UPI</p>
                                <p className="text-[9px] font-mono text-slate-500">{upiId}</p>
                            </div>
                        )}
                        {shareQrDataUrl && (
                            <div className="text-center p-3 rounded-xl border border-slate-200 bg-white">
                                <img src={shareQrDataUrl} alt="Public Statement QR" className="w-24 h-24 mx-auto" />
                                <p className="text-[10px] font-bold text-slate-800 mt-1">View Online Statement</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Public URL & Footer */}
                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[11px] text-slate-500">
                    <div>
                        {publicShareUrl && (
                            <p className="break-all">
                                Public Statement URL: <span className="font-mono text-indigo-700">{publicShareUrl}</span>
                            </p>
                        )}
                        <p className="text-[10px] text-slate-400 mt-0.5">
                            Generated via PhotoStudio OS • {studio?.name}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
