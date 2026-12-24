'use client';
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, Share2, QrCode } from 'lucide-react';

export const QRCodeGenerator = ({
    value,
    title = 'Scan QR Code',
    subtitle = '',
    fileName = 'photostudio-qr',
    whatsappText = '',
    size = 200,
    compact = false,
}) => {
    const [pngUrl, setPngUrl] = useState('');
    const [svgString, setSvgString] = useState('');

    useEffect(() => {
        let active = true;
        if (!value) {
            setPngUrl('');
            setSvgString('');
            return;
        }
        Promise.all([
            QRCode.toDataURL(value, {
                errorCorrectionLevel: 'M',
                margin: 2,
                width: Math.max(240, size),
                color: { dark: '#0f172a', light: '#ffffff' },
            }),
            QRCode.toString(value, {
                type: 'svg',
                errorCorrectionLevel: 'M',
                margin: 2,
                width: Math.max(240, size),
                color: { dark: '#0f172a', light: '#ffffff' },
            }),
        ])
            .then(([png, svg]) => {
                if (!active) return;
                setPngUrl(png);
                setSvgString(svg);
            })
            .catch((err) => console.error('QR generation failed:', err));

        return () => {
            active = false;
        };
    }, [value, size]);

    const handleDownloadPng = () => {
        if (!pngUrl) return;
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${fileName}.png`;
        link.click();
    };

    const handleDownloadSvg = () => {
        if (!svgString) return;
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileName}.svg`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handlePrintQr = () => {
        if (!pngUrl) return;
        const win = window.open('', '_blank', 'width=480,height=560');
        if (!win) return;
        win.document.write(`
            <html>
                <head><title>${title}</title></head>
                <body style="font-family: sans-serif; text-align: center; padding: 32px;">
                    <h2 style="margin-bottom: 6px; color: #0f172a;">${title}</h2>
                    ${subtitle ? `<p style="margin-bottom: 18px; color: #475569; font-size: 13px;">${subtitle}</p>` : ''}
                    <img src="${pngUrl}" style="width: 260px; height: 260px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 8px;" />
                    <p style="margin-top: 16px; color: #64748b; font-size: 11px; word-break: break-all;">${value}</p>
                    <script>window.onload = function() { window.print(); }</script>
                </body>
            </html>
        `);
        win.document.close();
    };

    const handleShareWhatsApp = () => {
        const text = whatsappText || `${title}\n${value}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    if (!value) {
        return (
            <div className="p-4 rounded-xl border border-dashed border-slate-700 text-center text-xs text-slate-500">
                <QrCode className="w-6 h-6 mx-auto mb-1 opacity-50" />
                QR code will appear once a link or UPI URI is generated.
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center gap-3">
            {pngUrl && (
                <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shadow-sm inline-block">
                    <img
                        src={pngUrl}
                        alt={title}
                        style={{ width: compact ? 140 : size, height: compact ? 140 : size }}
                        className="block rounded-lg"
                    />
                </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 print:hidden">
                <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                    <Download className="w-3 h-3" /> PNG
                </button>
                <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                    <Download className="w-3 h-3" /> SVG
                </button>
                <button
                    type="button"
                    onClick={handlePrintQr}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                    <Printer className="w-3 h-3" /> Print QR
                </button>
                <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 flex items-center gap-1 cursor-pointer"
                >
                    <Share2 className="w-3 h-3" /> WhatsApp
                </button>
            </div>
        </div>
    );
};
