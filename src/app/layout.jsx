import React from 'react';
import {
    Plus_Jakarta_Sans,
    Inter,
    Poppins,
    DM_Sans,
    Montserrat,
    Manrope,
    Nunito_Sans,
    Playfair_Display,
    Lora,
    Cormorant_Garamond,
} from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const plusJakartaSans = Plus_Jakarta_Sans({
    subsets: ['latin'],
    weight: ['300', '400', '500', '600', '700', '800'],
    variable: '--font-plus-jakarta',
    display: 'swap',
    preload: false,
});

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
    preload: false,
});

const poppins = Poppins({
    subsets: ['latin'],
    weight: ['300', '400', '500', '600', '700', '800'],
    variable: '--font-poppins',
    display: 'swap',
});

const dmSans = DM_Sans({
    subsets: ['latin'],
    variable: '--font-dm-sans',
    display: 'swap',
    preload: false,
});

const montserrat = Montserrat({
    subsets: ['latin'],
    variable: '--font-montserrat',
    display: 'swap',
    preload: false,
});

const manrope = Manrope({
    subsets: ['latin'],
    variable: '--font-manrope',
    display: 'swap',
    preload: false,
});

const nunitoSans = Nunito_Sans({
    subsets: ['latin'],
    variable: '--font-nunito-sans',
    display: 'swap',
    preload: false,
    adjustFontFallback: false,
});

const playfairDisplay = Playfair_Display({
    subsets: ['latin'],
    variable: '--font-playfair-display',
    display: 'swap',
    preload: false,
});

const lora = Lora({
    subsets: ['latin'],
    variable: '--font-lora',
    display: 'swap',
    preload: false,
});

const cormorantGaramond = Cormorant_Garamond({
    subsets: ['latin'],
    weight: ['300', '400', '500', '600', '700'],
    variable: '--font-cormorant-garamond',
    display: 'swap',
    preload: false,
});

const fontVariables = [
    plusJakartaSans.variable,
    inter.variable,
    poppins.variable,
    dmSans.variable,
    montserrat.variable,
    manrope.variable,
    nunitoSans.variable,
    playfairDisplay.variable,
    lora.variable,
    cormorantGaramond.variable,
].join(' ');

export const metadata = {
    title: 'PhotoStudio OS — Photography Studio Management & Operations Platform',
    description:
        'SaaS CRM and operations platform for professional photography studios and freelancers. Manage clients, shoots, expenses, crew, gear, galleries, invoices and UPI payments.',
    icons: {
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236366f1' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'/><circle cx='12' cy='13' r='3'/></svg>",
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={`light ${fontVariables}`} data-studio-theme="amber" data-studio-font="poppins" suppressHydrationWarning>
            <head>
                <script
                    dangerouslySetInnerHTML={{
                        __html: `(function(){try{var saved=localStorage.getItem('photostudio_theme');if(saved==='dark'){document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}else{document.documentElement.classList.remove('dark');document.documentElement.classList.add('light');}var fontMap={'plus-jakarta':"var(--font-plus-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",'inter':"var(--font-inter), 'Inter', system-ui, sans-serif",'poppins':"var(--font-poppins), 'Poppins', system-ui, sans-serif",'dm-sans':"var(--font-dm-sans), 'DM Sans', system-ui, sans-serif",'montserrat':"var(--font-montserrat), 'Montserrat', system-ui, sans-serif",'manrope':"var(--font-manrope), 'Manrope', system-ui, sans-serif",'nunito-sans':"var(--font-nunito-sans), 'Nunito Sans', system-ui, sans-serif",'playfair-display':"var(--font-playfair-display), 'Playfair Display', Georgia, serif",'lora':"var(--font-lora), 'Lora', Georgia, serif",'cormorant-garamond':"var(--font-cormorant-garamond), 'Cormorant Garamond', Georgia, serif"};var fid='poppins';var stRaw=localStorage.getItem('photostudio_current_studio_theme');if(stRaw){var st=JSON.parse(stRaw);if(st&&st.fontFamily&&fontMap[st.fontFamily]){fid=st.fontFamily;}}document.documentElement.style.setProperty('--studio-font-family',fontMap[fid]);document.documentElement.setAttribute('data-studio-font',fid);}catch(e){}})();`,
                    }}
                />
            </head>
            <body className="font-sans bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased">
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
