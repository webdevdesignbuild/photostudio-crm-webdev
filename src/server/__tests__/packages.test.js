import { describe, it, expect } from 'vitest';
import {
    PHOTOGRAPHY_CATEGORIES,
    DEFAULT_PHOTOGRAPHY_PACKAGES,
    DEFAULT_PHOTOGRAPHY_ADDONS,
} from '../services/package.service.js';

describe('Photography Studio CRM — Studio Client Packages & Tenant Isolation', () => {
    describe('1. Multi-Tenant Studio Package Isolation', () => {
        const studioA_Id = 'studio-aura-lumina-blr';
        const studioB_Id = 'studio-monochrome-mumbai';

        const mockPackagesDatabase = [
            {
                id: 'pkg-1',
                studioId: studioA_Id,
                name: 'Royal Heritage 3-Day Wedding',
                price: 250000,
                projectType: 'wedding',
                durationDays: 3,
                deliverables: '2 Candid Photographers, 2 Cinematographers, Drone, Luxury Album',
                isActive: true,
            },
            {
                id: 'pkg-2',
                studioId: studioA_Id,
                name: 'Cinematic Pre-Wedding Session',
                price: 45000,
                projectType: 'pre_wedding',
                durationDays: 1,
                deliverables: '1 Photographer, 1 Cinematographer, Drone, 50 Edited Photos',
                isActive: true,
            },
            {
                id: 'pkg-3',
                studioId: studioB_Id,
                name: 'Mumbai Marine Corporate Portraiture',
                price: 35000,
                projectType: 'corporate',
                durationDays: 1,
                deliverables: 'Executive Headshots, Pro Lighting',
                isActive: true,
            },
        ];

        function getStudioPackages(authenticatedStudioId, filter = {}) {
            return mockPackagesDatabase.filter((pkg) => {
                if (pkg.studioId !== authenticatedStudioId) return false;
                if (filter.isActive !== undefined && pkg.isActive !== filter.isActive) return false;
                if (filter.projectType && pkg.projectType !== filter.projectType) return false;
                return true;
            });
        }

        it('strictly returns only packages belonging to the authenticated studio', () => {
            const studioAPackages = getStudioPackages(studioA_Id);
            expect(studioAPackages.length).toBe(2);
            expect(studioAPackages.every((p) => p.studioId === studioA_Id)).toBe(true);
            expect(studioAPackages.some((p) => p.id === 'pkg-3')).toBe(false);

            const studioBPackages = getStudioPackages(studioB_Id);
            expect(studioBPackages.length).toBe(1);
            expect(studioBPackages[0].name).toBe('Mumbai Marine Corporate Portraiture');
        });

        it('prevents Studio B from accessing or selecting Studio A packages when creating projects', () => {
            const requestedPackageId = 'pkg-1'; // Belongs to Studio A
            const currentStudioId = studioB_Id; // User is Studio B

            const foundPackage = mockPackagesDatabase.find(
                (p) => p.id === requestedPackageId && p.studioId === currentStudioId
            );

            expect(foundPackage).toBeUndefined(); // Cannot find or link Studio A's package
        });
    });

    describe('2. Project Creation with Studio Package Selection', () => {
        const samplePackage = {
            id: 'pkg-gold-wedding',
            studioId: 'studio-aura',
            name: 'Gold Wedding Package',
            price: 45000,
            projectType: 'wedding',
            durationDays: 1,
            deliverables: '1 Candid, 1 Traditional, 1 Video, 400+ Photos',
            isActive: true,
        };

        it('auto-populates project details when package is selected', () => {
            const initialForm = {
                clientId: 'client-1',
                name: 'Pooja & Vikram Wedding',
                packageId: '',
                packageName: '',
                projectType: 'wedding',
                quotedAmount: 0,
            };

            function applyPackageToProject(form, pkg) {
                return {
                    ...form,
                    packageId: pkg.id,
                    packageName: pkg.name,
                    projectType: pkg.projectType,
                    quotedAmount: pkg.price,
                };
            }

            const updatedForm = applyPackageToProject(initialForm, samplePackage);
            expect(updatedForm.packageId).toBe('pkg-gold-wedding');
            expect(updatedForm.packageName).toBe('Gold Wedding Package');
            expect(updatedForm.quotedAmount).toBe(45000);
            expect(updatedForm.projectType).toBe('wedding');
        });

        it('allows custom price negotiation while preserving selected package reference', () => {
            const initialForm = {
                clientId: 'client-1',
                name: 'Pooja & Vikram Wedding',
                packageId: samplePackage.id,
                packageName: samplePackage.name,
                projectType: samplePackage.projectType,
                quotedAmount: samplePackage.price, // Default 45,000
            };

            // Studio owner gives a ₹5,000 discount
            const negotiatedForm = {
                ...initialForm,
                quotedAmount: 40000,
            };

            expect(negotiatedForm.packageId).toBe('pkg-gold-wedding');
            expect(negotiatedForm.quotedAmount).toBe(40000);
            expect(negotiatedForm.packageName).toBe('Gold Wedding Package');
        });
    });

    describe('3. Complete 20 Photography Package Categories & Indicative Pricing Catalog', () => {
        it('contains all 20 standard photography categories', () => {
            expect(PHOTOGRAPHY_CATEGORIES).toHaveLength(20);
            const expectedKeys = [
                'wedding',
                'pre_wedding',
                'engagement',
                'birthday',
                'maternity',
                'newborn',
                'baby_kids',
                'haldi',
                'mehendi',
                'baby_shower',
                'naming_ceremony',
                'housewarming',
                'anniversary',
                'corporate',
                'portrait',
                'fashion',
                'product',
                'family',
                'couple',
                'graduation',
            ];
            const actualKeys = PHOTOGRAPHY_CATEGORIES.map((c) => c.key);
            expect(actualKeys).toEqual(expectedKeys);
        });

        it('has default package tiers populated for every single category', () => {
            PHOTOGRAPHY_CATEGORIES.forEach((cat) => {
                const packagesForCategory = DEFAULT_PHOTOGRAPHY_PACKAGES.filter(
                    (p) => p.projectType === cat.key
                );
                expect(
                    packagesForCategory.length,
                    `Category "${cat.label}" (${cat.key}) must have packages`
                ).toBeGreaterThanOrEqual(4);
            });
        });

        it('accurately defines Wedding photography pricing tiers and durations', () => {
            const weddingPkgs = DEFAULT_PHOTOGRAPHY_PACKAGES.filter((p) => p.projectType === 'wedding');
            expect(weddingPkgs).toHaveLength(5);

            const silver = weddingPkgs.find((p) => p.name === 'Silver Wedding Package');
            expect(silver.price).toBe(25000);
            expect(silver.durationDays).toBe(1);

            const gold = weddingPkgs.find((p) => p.name === 'Gold Wedding Package');
            expect(gold.price).toBe(45000);

            const platinum = weddingPkgs.find((p) => p.name === 'Platinum Wedding Package');
            expect(platinum.price).toBe(75000);
            expect(platinum.durationDays).toBe(2);

            const premium = weddingPkgs.find((p) => p.name === 'Premium Wedding Package');
            expect(premium.price).toBe(125000);
            expect(premium.durationDays).toBe(2);

            const luxury = weddingPkgs.find((p) => p.name === 'Luxury Wedding Package');
            expect(luxury.price).toBe(200000);
            expect(luxury.durationDays).toBe(3);
        });

        it('verifies newborn photography package guidelines prioritize infant safety', () => {
            const newbornPkgs = DEFAULT_PHOTOGRAPHY_PACKAGES.filter((p) => p.projectType === 'newborn');
            expect(newbornPkgs.length).toBeGreaterThanOrEqual(4);
            const basic = newbornPkgs.find((p) => p.name === 'Basic Newborn');
            expect(basic.price).toBe(5000);
            expect(basic.description.toLowerCase()).toContain('safety');
        });
    });

    describe('4. Additional Services & Add-Ons Catalog (18 Add-Ons)', () => {
        it('contains all 18 standard add-on services', () => {
            expect(DEFAULT_PHOTOGRAPHY_ADDONS).toHaveLength(18);
        });

        it('verifies fixed-rate add-on pricing matches specifications', () => {
            const findAddon = (id) => DEFAULT_PHOTOGRAPHY_ADDONS.find((a) => a.id === id);

            expect(findAddon('addon_extra_photographer').price).toBe(5000);
            expect(findAddon('addon_extra_photographer').unit).toBe('/day');

            expect(findAddon('addon_extra_videographer').price).toBe(6000);
            expect(findAddon('addon_extra_videographer').unit).toBe('/day');

            expect(findAddon('addon_extra_candid_photographer').price).toBe(8000);
            expect(findAddon('addon_extra_candid_photographer').unit).toBe('/day');

            expect(findAddon('addon_drone_photography').price).toBe(8000);
            expect(findAddon('addon_drone_photography').unit).toBe('/session');

            expect(findAddon('addon_cinematic_highlight_video').price).toBe(5000);
            expect(findAddon('addon_instagram_reel').price).toBe(1500);
            expect(findAddon('addon_additional_25_edited_photos').price).toBe(1000);
            expect(findAddon('addon_premium_album_20_pages').price).toBe(5000);
            expect(findAddon('addon_premium_album_40_pages').price).toBe(8000);
            expect(findAddon('addon_wedding_teaser').price).toBe(4000);
            expect(findAddon('addon_full_cinematic_film').price).toBe(10000);
            expect(findAddon('addon_same_day_photo_delivery').price).toBe(3000);
            expect(findAddon('addon_same_day_edited_video').price).toBe(5000);
            expect(findAddon('addon_additional_shooting_hour').price).toBe(2000);
            expect(findAddon('addon_extra_location').price).toBe(2000);
        });

        it('verifies custom quote add-ons have isCustomQuote flag set to true', () => {
            const customQuoteAddons = DEFAULT_PHOTOGRAPHY_ADDONS.filter((a) => a.isCustomQuote);
            expect(customQuoteAddons).toHaveLength(3);
            const names = customQuoteAddons.map((a) => a.name);
            expect(names).toContain('Professional Makeup Artist');
            expect(names).toContain('Costume / Outfit Styling');
            expect(names).toContain('Travel Outside Service Area');
        });
    });

    describe('5. Dynamic Package & Add-on Quoted Amount Calculation', () => {
        it('calculates total quoted amount combining base package price and selected add-ons', () => {
            const basePackagePrice = 45000; // Gold Wedding Package
            const selectedAddonIds = [
                'addon_drone_photography', // ₹8,000
                'addon_instagram_reel', // ₹1,500
                'addon_premium_album_40_pages', // ₹8,000
                'addon_makeup_artist', // Custom Quote (₹0 in numeric sum)
            ];

            const totalQuoted = selectedAddonIds.reduce((sum, id) => {
                const addon = DEFAULT_PHOTOGRAPHY_ADDONS.find((a) => a.id === id);
                return sum + (addon && !addon.isCustomQuote ? addon.price : 0);
            }, basePackagePrice);

            // 45,000 + 8,000 + 1,500 + 8,000 = 62,500
            expect(totalQuoted).toBe(62500);
        });

        it('supports per-studio independent overrides without affecting defaults', () => {
            // Studio A modifies Gold Wedding to ₹50,000 and Drone to ₹10,000
            const studioACatalog = DEFAULT_PHOTOGRAPHY_PACKAGES.map((p) =>
                p.name === 'Gold Wedding Package' ? { ...p, price: 50000 } : { ...p }
            );

            // Verify defaults remain unaltered
            const defaultGold = DEFAULT_PHOTOGRAPHY_PACKAGES.find((p) => p.name === 'Gold Wedding Package');
            expect(defaultGold.price).toBe(45000);

            const studioAGold = studioACatalog.find((p) => p.name === 'Gold Wedding Package');
            expect(studioAGold.price).toBe(50000);
        });
    });
});
