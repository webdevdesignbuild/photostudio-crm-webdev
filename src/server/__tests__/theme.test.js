import { describe, it, expect } from 'vitest';
import {
    THEME_PRESETS,
    FONT_PRESETS,
    getFontPreset,
    resolveFontFamily,
    normalizeHex,
    hexToRgb,
    hexToRgba,
    getLuminance,
    isDarkColor,
    isVeryDarkColor,
    getContrastTextColor,
    adjustBrightness,
    getSmartHoverColor,
} from '../../client/context/ThemeContext.jsx';

describe('Studio Brand Color Themes & Customization System', () => {
    describe('1. Curated Photography Theme Presets', () => {
        it('provides all 12 signature photography theme presets plus custom option', () => {
            const expectedPresets = [
                'indigo',
                'emerald',
                'rose',
                'purple',
                'amber',
                'ocean',
                'charcoal',
                'sepia',
                'sage',
                'terracotta',
                'cyber',
                'champagne',
                'custom',
            ];
            expect(THEME_PRESETS.length).toBe(13);
            const presetIds = THEME_PRESETS.map((p) => p.id);
            for (const id of expectedPresets) {
                expect(presetIds).toContain(id);
            }
        });

        it('ensures each preset has valid HEX colors and required metadata', () => {
            const hexRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
            for (const preset of THEME_PRESETS) {
                expect(preset.name).toBeTypeOf('string');
                expect(preset.tagline).toBeTypeOf('string');
                expect(preset.primaryColor).toMatch(hexRegex);
                expect(preset.accentColor).toMatch(hexRegex);
                expect(preset.swatches).toBeInstanceOf(Array);
                expect(preset.swatches.length).toBeGreaterThanOrEqual(2);
            }
        });

        it('defaults to Golden Hour as the signature preset', () => {
            const defaultPreset = THEME_PRESETS.find((p) => p.id === 'amber');
            expect(defaultPreset).toBeDefined();
            expect(defaultPreset?.name).toBe('Golden Hour');
            expect(defaultPreset?.primaryColor).toBe('#d97706');
            expect(defaultPreset?.accentColor).toBe('#ea580c');
        });
    });

    describe('2. Color Conversion and Dynamic Hover Utilities', () => {
        it('hexToRgb converts standard 6-digit hex values to RGB components', () => {
            expect(hexToRgb('#4f46e5')).toBe('79, 70, 229');
            expect(hexToRgb('#059669')).toBe('5, 150, 105');
            expect(hexToRgb('#e11d48')).toBe('225, 29, 72');
            expect(hexToRgb('#ffffff')).toBe('255, 255, 255');
            expect(hexToRgb('#000000')).toBe('0, 0, 0');
        });

        it('hexToRgb converts 3-digit shorthand hex values correctly', () => {
            expect(hexToRgb('#fff')).toBe('255, 255, 255');
            expect(hexToRgb('#000')).toBe('0, 0, 0');
            expect(hexToRgb('#f00')).toBe('255, 0, 0');
        });

        it('hexToRgb gracefully falls back on invalid hex strings', () => {
            expect(hexToRgb('')).toBe('79, 70, 229');
            expect(hexToRgb(null)).toBe('79, 70, 229');
            expect(hexToRgb('invalid-hex')).toBe('79, 70, 229');
        });

        it('adjustBrightness darkens colors cleanly for hover button states', () => {
            const primary = '#4f46e5';
            const darkened = adjustBrightness(primary, -15);
            expect(darkened).toMatch(/^#[0-9a-f]{6}$/i);
            expect(darkened).not.toBe(primary);
        });

        it('adjustBrightness handles boundary conditions without overflowing 255 or underflowing 0', () => {
            expect(adjustBrightness('#ffffff', 20)).toBe('#ffffff');
            expect(adjustBrightness('#000000', -20)).toBe('#000000');
        });

        it('normalizeHex safely expands 3-digit shorthand and cleans non-hash inputs', () => {
            expect(normalizeHex('#000')).toBe('#000000');
            expect(normalizeHex('#fff')).toBe('#ffffff');
            expect(normalizeHex('4f46e5')).toBe('#4f46e5');
            expect(normalizeHex('000')).toBe('#000000');
            expect(normalizeHex('invalid', '#4f46e5')).toBe('#4f46e5');
        });

        it('hexToRgba produces valid CSS rgba strings for standard and 3-digit hex', () => {
            expect(hexToRgba('#000', 0.2)).toBe('rgba(0, 0, 0, 0.2)');
            expect(hexToRgba('#4f46e5', 0.5)).toBe('rgba(79, 70, 229, 0.5)');
        });

        it('getLuminance correctly computes BT.601 luminance across light and dark shades', () => {
            expect(getLuminance('#000000')).toBe(0);
            expect(getLuminance('#ffffff')).toBe(255);
            expect(getLuminance('#18181b')).toBeLessThan(30);
            expect(getLuminance('#f8fafc')).toBeGreaterThan(240);
        });

        it('isDarkColor and isVeryDarkColor accurately categorize dark brand colors', () => {
            expect(isDarkColor('#000000')).toBe(true);
            expect(isDarkColor('#18181b')).toBe(true);
            expect(isDarkColor('#ffffff')).toBe(false);

            // Very dark threshold (< 55) for pitch black and deep obsidian
            expect(isVeryDarkColor('#000000')).toBe(true);
            expect(isVeryDarkColor('#000')).toBe(true);
            expect(isVeryDarkColor('#111827')).toBe(true); // deep slate-900
            expect(isVeryDarkColor('#4f46e5')).toBe(false); // vibrant indigo
            expect(isVeryDarkColor('#ffffff')).toBe(false);
        });

        it('getContrastTextColor guarantees accessible WCAG contrast for dark and light backgrounds', () => {
            // Pitch black or dark charcoal requires high-contrast pure white text
            expect(getContrastTextColor('#000000')).toBe('#ffffff');
            expect(getContrastTextColor('#000')).toBe('#ffffff');
            expect(getContrastTextColor('#18181b')).toBe('#ffffff');
            expect(getContrastTextColor('#4f46e5')).toBe('#ffffff');

            // Light backgrounds require dark slate text
            expect(getContrastTextColor('#ffffff')).toBe('#0f172a');
            expect(getContrastTextColor('#fef08a')).toBe('#0f172a');
        });

        it('getSmartHoverColor elevates pitch black by brightening (+22%) instead of darkening to black', () => {
            const blackHover = getSmartHoverColor('#000000');
            expect(blackHover).toBe('#383838');
            expect(blackHover).not.toBe('#000000');
            expect(getLuminance(blackHover)).toBeGreaterThan(getLuminance('#000000'));

            // Vibrant colors deepen on hover
            const indigoHover = getSmartHoverColor('#4f46e5');
            expect(getLuminance(indigoHover)).toBeLessThan(getLuminance('#4f46e5'));
        });
    });

    describe('3. Multi-Tenant Studio Theme Isolation Mock', () => {
        const mockStudios = [
            {
                studioId: 'studio-lumina-blr',
                name: 'Aura Lumina Photography',
                customSettings: {
                    themePreset: 'rose',
                    primaryColor: '#e11d48',
                    accentColor: '#f59e0b',
                    themeModePreference: 'light',
                },
            },
            {
                studioId: 'studio-noir-delhi',
                name: 'Monochrome Delhi Studio',
                customSettings: {
                    themePreset: 'charcoal',
                    primaryColor: '#334155',
                    accentColor: '#64748b',
                    themeModePreference: 'dark',
                },
            },
        ];

        function getStudioTheme(studioId) {
            const studio = mockStudios.find((s) => s.studioId === studioId);
            return studio?.customSettings || {
                themePreset: 'amber',
                primaryColor: '#d97706',
                accentColor: '#ea580c',
                themeModePreference: 'light',
                fontFamily: 'poppins',
            };
        }

        it('preserves distinct themes for distinct photography studios', () => {
            const themeA = getStudioTheme('studio-lumina-blr');
            const themeB = getStudioTheme('studio-noir-delhi');

            expect(themeA.themePreset).toBe('rose');
            expect(themeA.primaryColor).toBe('#e11d48');
            expect(themeA.themeModePreference).toBe('light');

            expect(themeB.themePreset).toBe('charcoal');
            expect(themeB.primaryColor).toBe('#334155');
            expect(themeB.themeModePreference).toBe('dark');

            expect(themeA.primaryColor).not.toBe(themeB.primaryColor);
        });

        it('returns default Golden Hour theme and Poppins font if studio has not configured custom theme', () => {
            const themeUnknown = getStudioTheme('studio-non-existent');
            expect(themeUnknown.themePreset).toBe('amber');
            expect(themeUnknown.primaryColor).toBe('#d97706');
            expect(themeUnknown.fontFamily).toBe('poppins');
        });
    });

    describe('4. Studio Font Family Customization System', () => {
        it('provides 10 curated studio font presets including sans-serif and serif options', () => {
            expect(FONT_PRESETS.length).toBe(10);
            const ids = FONT_PRESETS.map((f) => f.id);
            expect(ids).toContain('plus-jakarta');
            expect(ids).toContain('inter');
            expect(ids).toContain('poppins');
            expect(ids).toContain('dm-sans');
            expect(ids).toContain('montserrat');
            expect(ids).toContain('manrope');
            expect(ids).toContain('nunito-sans');
            expect(ids).toContain('playfair-display');
            expect(ids).toContain('lora');
            expect(ids).toContain('cormorant-garamond');
        });

        it('ensures every font preset has valid metadata, CSS variable, and fontFamily stack', () => {
            for (const font of FONT_PRESETS) {
                expect(font.id).toBeTypeOf('string');
                expect(font.name).toBeTypeOf('string');
                expect(font.category).toBeTypeOf('string');
                expect(font.tagline).toBeTypeOf('string');
                expect(font.recommendedFor).toBeTypeOf('string');
                expect(font.sampleText).toBeTypeOf('string');
                expect(font.cssVar).toMatch(/^--font-[a-z-]+$/);
                expect(font.fontFamily).toContain(`var(${font.cssVar})`);
            }
        });

        it('resolves valid font IDs and safely falls back to Poppins for invalid/missing values', () => {
            expect(getFontPreset('playfair-display').name).toBe('Playfair Display');
            expect(getFontPreset('inter').cssVar).toBe('--font-inter');
            expect(getFontPreset(null).id).toBe('poppins');
            expect(getFontPreset(undefined).id).toBe('poppins');
            expect(getFontPreset('non-existent-font').id).toBe('poppins');
            expect(resolveFontFamily('lora')).toContain('--font-lora');
            expect(resolveFontFamily('invalid')).toContain('--font-poppins');
        });
    });
});

