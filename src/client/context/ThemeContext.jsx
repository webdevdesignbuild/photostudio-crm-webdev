'use client';
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export const THEME_PRESETS = [
    {
        id: 'indigo',
        name: 'Indigo Luxe',
        tagline: 'Modern & High-End Editorial Studio',
        category: 'Editorial & Contemporary',
        primaryColor: '#4f46e5',
        accentColor: '#7c3aed',
        lightBg: '#eef2ff',
        previewGradient: 'from-indigo-600 to-purple-600',
        swatches: ['#4f46e5', '#7c3aed', '#eef2ff'],
    },
    {
        id: 'emerald',
        name: 'Emerald Velvet',
        tagline: 'Fine Art, Nature & Destination Weddings',
        category: 'Fine Art & Outdoor',
        primaryColor: '#059669',
        accentColor: '#0d9488',
        lightBg: '#ecfdf5',
        previewGradient: 'from-emerald-600 to-teal-600',
        swatches: ['#059669', '#0d9488', '#ecfdf5'],
    },
    {
        id: 'rose',
        name: 'Rose Gold & Crimson',
        tagline: 'Luxury Weddings, Bridal & Romantic Portraits',
        category: 'Luxury Bridal & Weddings',
        primaryColor: '#e11d48',
        accentColor: '#f59e0b',
        lightBg: '#fff1f2',
        previewGradient: 'from-rose-600 to-amber-500',
        swatches: ['#e11d48', '#f59e0b', '#fff1f2'],
    },
    {
        id: 'purple',
        name: 'Royal Amethyst',
        tagline: 'Cinematic Film, Fashion & Editorial Glamour',
        category: 'Cinematic & Fashion',
        primaryColor: '#9333ea',
        accentColor: '#ec4899',
        lightBg: '#faf5ff',
        previewGradient: 'from-purple-600 to-pink-500',
        swatches: ['#9333ea', '#ec4899', '#faf5ff'],
    },
    {
        id: 'amber',
        name: 'Golden Hour',
        tagline: 'Sunset Shoots, Boho Weddings & Warm Hues (Default)',
        category: 'Warm Film & Boho',
        primaryColor: '#d97706',
        accentColor: '#ea580c',
        lightBg: '#fffbeb',
        previewGradient: 'from-amber-600 to-orange-600',
        swatches: ['#d97706', '#ea580c', '#fffbeb'],
    },
    {
        id: 'ocean',
        name: 'Sapphire Ocean',
        tagline: 'Commercial Corporate, Maritime & Architecture',
        category: 'Commercial & Maritime',
        primaryColor: '#0284c7',
        accentColor: '#2563eb',
        lightBg: '#f0f9ff',
        previewGradient: 'from-sky-600 to-blue-600',
        swatches: ['#0284c7', '#2563eb', '#f0f9ff'],
    },
    {
        id: 'charcoal',
        name: 'Monochrome Noir',
        tagline: 'Minimalist B&W, High-Contrast & Sleek Titanium',
        category: 'Minimalist & Monochrome',
        primaryColor: '#334155',
        accentColor: '#64748b',
        lightBg: '#f8fafc',
        previewGradient: 'from-slate-700 to-slate-500',
        swatches: ['#334155', '#64748b', '#f8fafc'],
    },
    {
        id: 'sepia',
        name: 'Vintage Darkroom',
        tagline: '35mm Film Grain, Warm Sepia & Analog Heritage',
        category: 'Analog & Heritage',
        primaryColor: '#92400e',
        accentColor: '#d97706',
        lightBg: '#fefce8',
        previewGradient: 'from-amber-800 to-amber-600',
        swatches: ['#92400e', '#d97706', '#fefce8'],
    },
    {
        id: 'sage',
        name: 'Nordic Sage & Olive',
        tagline: 'Earthy Lifestyle, Maternity & Organic Newborn',
        category: 'Organic Lifestyle & Newborn',
        primaryColor: '#4d7c0f',
        accentColor: '#15803d',
        lightBg: '#f7fee7',
        previewGradient: 'from-lime-700 to-green-700',
        swatches: ['#4d7c0f', '#15803d', '#f7fee7'],
    },
    {
        id: 'terracotta',
        name: 'Terracotta Rust',
        tagline: 'Sun-Drenched Clay, Boho Portraits & Travel Shoots',
        category: 'Bohemian & Travel',
        primaryColor: '#c2410c',
        accentColor: '#b45309',
        lightBg: '#fff7ed',
        previewGradient: 'from-orange-700 to-amber-700',
        swatches: ['#c2410c', '#b45309', '#fff7ed'],
    },
    {
        id: 'cyber',
        name: 'Cyber Neon & Cyan',
        tagline: 'Electric Gel Lighting, Night City & Creative Pop',
        category: 'Creative Lighting & Night',
        primaryColor: '#0891b2',
        accentColor: '#6366f1',
        lightBg: '#ecfeff',
        previewGradient: 'from-cyan-600 to-indigo-500',
        swatches: ['#0891b2', '#6366f1', '#ecfeff'],
    },
    {
        id: 'champagne',
        name: 'Champagne & Truffle',
        tagline: 'Warm Cashmere, Polished Champagne & Timeless Grace',
        category: 'Boutique Luxury & Haute Elegance',
        primaryColor: '#78350f',
        accentColor: '#d97706',
        lightBg: '#fafaf9',
        previewGradient: 'from-amber-900 to-amber-600',
        swatches: ['#78350f', '#d97706', '#fafaf9'],
    },
    {
        id: 'custom',
        name: 'Bespoke Studio Palette',
        tagline: 'Tailor your own custom brand primary & accent colors',
        category: 'Custom Brand Identity',
        primaryColor: '#6366f1',
        accentColor: '#8b5cf6',
        lightBg: '#f8fafc',
        previewGradient: 'from-indigo-500 to-violet-500',
        swatches: ['#6366f1', '#8b5cf6', '#f8fafc'],
    },
];

export const FONT_PRESETS = [
    {
        id: 'plus-jakarta',
        name: 'Plus Jakarta Sans',
        category: 'Sans-Serif',
        tagline: 'Modern & clean editorial studio sans',
        recommendedFor: 'All-Purpose & Editorial Studios',
        cssVar: '--font-plus-jakarta',
        fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",
        sampleText: 'Royal Heritage Wedding — ₹2,50,000',
    },
    {
        id: 'inter',
        name: 'Inter',
        category: 'Sans-Serif',
        tagline: 'Ultra-crisp & legible minimalist interface',
        recommendedFor: 'Commercial & Product Studios',
        cssVar: '--font-inter',
        fontFamily: "var(--font-inter), 'Inter', system-ui, sans-serif",
        sampleText: 'Commercial Lookbook Shoot — ₹1,80,000',
    },
    {
        id: 'poppins',
        name: 'Poppins',
        category: 'Geometric Sans',
        tagline: 'Rounded, friendly & energetic studio vibe (Default)',
        recommendedFor: 'Lifestyle, Kids & Event Photography',
        cssVar: '--font-poppins',
        fontFamily: "var(--font-poppins), 'Poppins', system-ui, sans-serif",
        sampleText: 'Family Portrait Session — ₹45,000',
    },
    {
        id: 'dm-sans',
        name: 'DM Sans',
        category: 'Geometric Sans',
        tagline: 'Sleek contemporary low-contrast geometry',
        recommendedFor: 'Modern Brand & Architecture Studios',
        cssVar: '--font-dm-sans',
        fontFamily: "var(--font-dm-sans), 'DM Sans', system-ui, sans-serif",
        sampleText: 'Architectural Editorial — ₹1,20,000',
    },
    {
        id: 'montserrat',
        name: 'Montserrat',
        category: 'Display Sans',
        tagline: 'Bold, structured & fashion-forward elegance',
        recommendedFor: 'Fashion, Glamour & Magazine Shoots',
        cssVar: '--font-montserrat',
        fontFamily: "var(--font-montserrat), 'Montserrat', system-ui, sans-serif",
        sampleText: 'Autumn Fashion Campaign — ₹3,10,000',
    },
    {
        id: 'manrope',
        name: 'Manrope',
        category: 'Sans-Serif',
        tagline: 'Refined semi-geometric clarity & balance',
        recommendedFor: 'Corporate & Documentary Teams',
        cssVar: '--font-manrope',
        fontFamily: "var(--font-manrope), 'Manrope', system-ui, sans-serif",
        sampleText: 'Annual Summit Coverage — ₹95,000',
    },
    {
        id: 'nunito-sans',
        name: 'Nunito Sans',
        category: 'Humanist Sans',
        tagline: 'Warm, inviting & effortlessly readable',
        recommendedFor: 'Maternity, Newborn & Portrait Studios',
        cssVar: '--font-nunito-sans',
        fontFamily: "var(--font-nunito-sans), 'Nunito Sans', system-ui, sans-serif",
        sampleText: 'Maternity & Newborn Story — ₹55,000',
    },
    {
        id: 'playfair-display',
        name: 'Playfair Display',
        category: 'Editorial Serif',
        tagline: 'Timeless luxury wedding & high-fashion serif',
        recommendedFor: 'Luxury Bridal & Destination Weddings',
        cssVar: '--font-playfair-display',
        fontFamily: "var(--font-playfair-display), 'Playfair Display', Georgia, serif",
        sampleText: 'Palace Wedding Collection — ₹4,50,000',
    },
    {
        id: 'lora',
        name: 'Lora',
        category: 'Classic Serif',
        tagline: 'Balanced, poetic fine-art editorial serif',
        recommendedFor: 'Fine Art Film & Analog Heritage',
        cssVar: '--font-lora',
        fontFamily: "var(--font-lora), 'Lora', Georgia, serif",
        sampleText: 'Analog 35mm Love Story — ₹2,10,000',
    },
    {
        id: 'cormorant-garamond',
        name: 'Cormorant Garamond',
        category: 'Luxury Serif',
        tagline: 'Haute couture grace with refined thin strokes',
        recommendedFor: 'Boutique Luxury & Fine Art Portraits',
        cssVar: '--font-cormorant-garamond',
        fontFamily: "var(--font-cormorant-garamond), 'Cormorant Garamond', Georgia, serif",
        sampleText: 'Couture Portrait Atelier — ₹3,75,000',
    },
];

const DEFAULT_FONT_ID = 'poppins';

export function getFontPreset(fontId) {
    const defaultFont = FONT_PRESETS.find((f) => f.id === DEFAULT_FONT_ID) || FONT_PRESETS[0];
    if (!fontId || typeof fontId !== 'string') return defaultFont;
    return FONT_PRESETS.find((f) => f.id === fontId) || defaultFont;
}

export function resolveFontFamily(fontId) {
    return getFontPreset(fontId).fontFamily;
}

export function normalizeHex(hex, fallback = '#4f46e5') {
    if (!hex || typeof hex !== 'string') return fallback;
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
        clean = clean.split('').map((c) => c + c).join('');
    }
    if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
        return fallback;
    }
    return `#${clean.toLowerCase()}`;
}

export function hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return '79, 70, 229';
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
        clean = clean.split('').map((c) => c + c).join('');
    }
    const num = parseInt(clean, 16);
    if (isNaN(num) || clean.length !== 6) return '79, 70, 229';
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `${r}, ${g}, ${b}`;
}

export function hexToRgba(hex, alpha = 1) {
    const rgb = hexToRgb(hex);
    return `rgba(${rgb}, ${alpha})`;
}

/**
 * Calculates standard ITU-R BT.601 relative luminance (0 to 255).
 * 0 is pitch black (#000000), 255 is pure white (#ffffff).
 */
export function getLuminance(hex) {
    const rgb = hexToRgb(hex).split(',').map((n) => parseInt(n.trim(), 10));
    return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

/**
 * Checks if a color is considered dark (luminance < 145)
 */
export function isDarkColor(hex) {
    return getLuminance(hex) < 145;
}

/**
 * Checks if a color is very dark (pitch black, deep charcoal, dark navy; luminance < 55)
 * Very dark colors require elevated brightening on hover and visible rim borders.
 */
export function isVeryDarkColor(hex) {
    return getLuminance(hex) < 55;
}

/**
 * Returns accessible, high-contrast foreground text color (#ffffff or #0f172a)
 * to ensure WCAG AA readability against any custom brand color.
 */
export function getContrastTextColor(hex) {
    return getLuminance(hex) > 145 ? '#0f172a' : '#ffffff';
}

/**
 * Adjusts brightness:
 * - Positive percent: lightens color (correctly elevates black/dark colors)
 * - Negative percent: darkens color (clamped safely at 0)
 */
export function adjustBrightness(hex, percent) {
    if (!hex || typeof hex !== 'string') return hex;
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
        clean = clean.split('').map((c) => c + c).join('');
    }
    const num = parseInt(clean, 16);
    if (isNaN(num) || clean.length !== 6) return hex;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;

    let nr, ng, nb;
    if (percent >= 0) {
        nr = Math.min(255, Math.max(0, Math.round(r + (255 - r) * (percent / 100))));
        ng = Math.min(255, Math.max(0, Math.round(g + (255 - g) * (percent / 100))));
        nb = Math.min(255, Math.max(0, Math.round(b + (255 - b) * (percent / 100))));
    } else {
        nr = Math.min(255, Math.max(0, Math.round(r * (1 + percent / 100))));
        ng = Math.min(255, Math.max(0, Math.round(g * (1 + percent / 100))));
        nb = Math.min(255, Math.max(0, Math.round(b * (1 + percent / 100))));
    }
    return `#${((1 << 24) + (nr << 16) + (ng << 8) + nb).toString(16).slice(1)}`;
}

/**
 * Smart hover calculator:
 * - For very dark colors (e.g. #000000, #18181b), dark hover would be pitch black.
 *   Instead, elevate by lightening +22% for an elegant charcoal/slate hover state.
 * - For ultra bright colors (> 215), deepen by -15%.
 * - Standard vibrant colors deepen by -12%.
 */
export function getSmartHoverColor(hex) {
    const lum = getLuminance(hex);
    if (lum < 55) {
        return adjustBrightness(hex, 22);
    }
    if (lum > 215) {
        return adjustBrightness(hex, -15);
    }
    return adjustBrightness(hex, -12);
}

export function applyThemeToDOM(themeConfig) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const primary = normalizeHex(themeConfig?.primaryColor, '#d97706');
    const accent = normalizeHex(themeConfig?.accentColor, '#ea580c');
    const primaryRgb = hexToRgb(primary);
    const accentRgb = hexToRgb(accent);
    const primaryHover = getSmartHoverColor(primary);
    const accentHover = getSmartHoverColor(accent);
    const primaryContrast = getContrastTextColor(primary);
    const accentContrast = getContrastTextColor(accent);
    const isVeryDarkPrimary = isVeryDarkColor(primary);
    const primaryBorder = isVeryDarkPrimary ? 'rgba(255, 255, 255, 0.22)' : 'transparent';
    const primaryHoverBorder = isVeryDarkPrimary ? 'rgba(255, 255, 255, 0.38)' : 'transparent';
    const lightBg = themeConfig?.lightBg || '#fffbeb';

    root.style.setProperty('--studio-primary', primary);
    root.style.setProperty('--studio-primary-hover', primaryHover);
    root.style.setProperty('--studio-primary-rgb', primaryRgb);
    root.style.setProperty('--studio-primary-contrast', primaryContrast);
    root.style.setProperty('--studio-primary-border', primaryBorder);
    root.style.setProperty('--studio-primary-hover-border', primaryHoverBorder);

    root.style.setProperty('--studio-accent', accent);
    root.style.setProperty('--studio-accent-hover', accentHover);
    root.style.setProperty('--studio-accent-rgb', accentRgb);
    root.style.setProperty('--studio-accent-contrast', accentContrast);

    root.style.setProperty('--studio-gradient', `linear-gradient(135deg, ${primary}, ${accent})`);
    root.style.setProperty('--studio-light-bg', lightBg);

    const presetId = themeConfig?.preset || 'amber';
    root.setAttribute('data-studio-theme', presetId);

    const fontPreset = getFontPreset(themeConfig?.fontFamily);
    root.style.setProperty('--studio-font-family', fontPreset.fontFamily);
    root.setAttribute('data-studio-font', fontPreset.id);
}

const DEFAULT_STUDIO_THEME = {
    preset: 'amber',
    primaryColor: '#d97706',
    accentColor: '#ea580c',
    lightBg: '#fffbeb',
    themeModePreference: 'light',
    fontFamily: 'poppins',
};

const ThemeContext = createContext(undefined);

export const ThemeProvider = ({ children }) => {
    // 1. Dark/Light mode state
    const [theme, setThemeState] = useState(() => {
        try {
            const savedTheme = localStorage.getItem('photostudio_theme');
            if (savedTheme === 'light' || savedTheme === 'dark') {
                return savedTheme;
            }
        } catch {
            // ignore localStorage errors in sandboxed contexts
        }
        return 'light';
    });

    // 2. Studio color theme state
    const [studioTheme, setStudioThemeState] = useState(() => {
        try {
            const savedStudioTheme = localStorage.getItem('photostudio_current_studio_theme');
            if (savedStudioTheme) {
                const parsed = JSON.parse(savedStudioTheme);
                if (parsed && parsed.primaryColor) {
                    return parsed;
                }
            }
        } catch {
            // ignore localStorage parse errors
        }
        return DEFAULT_STUDIO_THEME;
    });

    // Apply dark/light class to <html>
    useEffect(() => {
        const root = document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
            root.classList.remove('light');
        } else {
            root.classList.add('light');
            root.classList.remove('dark');
        }
        try {
            localStorage.setItem('photostudio_theme', theme);
        } catch {
            // ignore localStorage write errors
        }
    }, [theme]);

    // Apply studio color theme variables to DOM
    useEffect(() => {
        applyThemeToDOM(studioTheme);
    }, [studioTheme]);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    }, []);

    const setTheme = useCallback((newTheme) => {
        setThemeState(newTheme);
    }, []);

    // Set and persist studio color theme
    const setStudioTheme = useCallback((newThemeConfig) => {
        const merged = {
            ...DEFAULT_STUDIO_THEME,
            ...newThemeConfig,
        };
        setStudioThemeState(merged);
        applyThemeToDOM(merged);
        try {
            localStorage.setItem('photostudio_current_studio_theme', JSON.stringify(merged));
        } catch {
            // ignore storage errors
        }
    }, []);

    // Immediately apply without saving to localStorage if needed (e.g. live preview)
    const applyStudioTheme = useCallback((themeConfig) => {
        if (!themeConfig) return;
        const merged = {
            ...DEFAULT_STUDIO_THEME,
            ...themeConfig,
        };
        setStudioThemeState(merged);
        applyThemeToDOM(merged);
    }, []);

    const resetStudioTheme = useCallback(() => {
        setStudioTheme(DEFAULT_STUDIO_THEME);
    }, [setStudioTheme]);

    return (
        <ThemeContext.Provider
            value={{
                theme,
                toggleTheme,
                setTheme,
                studioTheme,
                setStudioTheme,
                applyStudioTheme,
                resetStudioTheme,
                themePresets: THEME_PRESETS,
                fontPresets: FONT_PRESETS,
                resolveFontFamily,
                hexToRgb,
                adjustBrightness,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
