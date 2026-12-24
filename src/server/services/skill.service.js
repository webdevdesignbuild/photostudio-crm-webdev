import { prisma } from '../prisma.js';

export const DEFAULT_STUDIO_SKILLS = [
    'Lead Candid Photographer',
    'Traditional Stage Photographer',
    'Cinematographer & DoP',
    'Licensed 4K/FPV Drone Pilot',
    'Gimbal & Steadicam Operator',
    'Senior Video Editor (Premiere/DaVinci)',
    'Creative Colorist & LUTs',
    'High-End Beauty & Skin Retoucher',
    'Album Designer & Layout Artist',
    'Studio Lighting & Strobe Technician',
    'Pre-Wedding Conceptualizer',
    'Bridal & Fashion Portraiture',
    'Live Streaming & ATEM Switcher',
    'Audio & Foley Specialist',
    'Product & Commercial Photography',
    'Behind-The-Scenes (BTS) Videography',
    'Crane & Jib Operator',
    'Assistant Photographer & Runner',
    'Maternity & Newborn Specialist',
    'Corporate & Headshot Photographer',
];

const SETTING_KEY = 'global_photography_skills';

/**
 * Normalizes a skill string for clean display and deduplication
 */
export function normalizeSkill(s) {
    if (!s || typeof s !== 'string') return '';
    return s.trim().replace(/\s+/g, ' ');
}

/**
 * Fetches the global skills list, merging default skills, stored PlatformSetting,
 * and any skills already recorded on existing StaffProfile records across all studios.
 */
export async function getGlobalSkills() {
    let storedList = [];

    try {
        const setting = await prisma.platformSetting.findUnique({
            where: { settingKey: SETTING_KEY },
        });

        if (setting?.settingValueJson) {
            try {
                storedList = JSON.parse(setting.settingValueJson);
            } catch {
                storedList = [];
            }
        }
    } catch (err) {
        // If DB query fails or table is inaccessible in isolated tests, use defaults
        console.warn('Could not read global_photography_skills platform setting:', err.message);
    }

    // Build unique case-insensitive map
    const skillMap = new Map();

    // 1. Add defaults
    for (const s of DEFAULT_STUDIO_SKILLS) {
        const norm = normalizeSkill(s);
        if (norm) skillMap.set(norm.toLowerCase(), norm);
    }

    // 2. Add stored skills from platform settings
    if (Array.isArray(storedList)) {
        for (const s of storedList) {
            const norm = normalizeSkill(s);
            if (norm) skillMap.set(norm.toLowerCase(), norm);
        }
    }

    // 3. Harvest any custom skills from all existing staff profiles
    try {
        const allStaff = await prisma.staffProfile.findMany({
            where: { skills: { not: null } },
            select: { skills: true },
        });

        for (const st of allStaff) {
            if (!st.skills) continue;
            const parts = st.skills.split(/[,;]+/).map(normalizeSkill).filter(Boolean);
            for (const p of parts) {
                if (p) skillMap.set(p.toLowerCase(), p);
            }
        }
    } catch {
        // Ignore in tests or if staff table query fails
    }

    const result = Array.from(skillMap.values()).sort((a, b) => a.localeCompare(b));
    return result;
}

/**
 * Adds new skills to the global database if not already present.
 * Returns the updated global skills array.
 */
export async function addGlobalSkills(newSkills = []) {
    const skillsToAdd = Array.isArray(newSkills)
        ? newSkills
        : String(newSkills).split(/[,;]+/);

    const currentSkills = await getGlobalSkills();
    const skillMap = new Map();

    for (const s of currentSkills) {
        skillMap.set(s.toLowerCase(), s);
    }

    let hasNew = false;
    for (const raw of skillsToAdd) {
        const norm = normalizeSkill(raw);
        if (!norm) continue;
        const key = norm.toLowerCase();
        if (!skillMap.has(key)) {
            skillMap.set(key, norm);
            hasNew = true;
        }
    }

    const updatedList = Array.from(skillMap.values()).sort((a, b) => a.localeCompare(b));

    if (hasNew) {
        try {
            await prisma.platformSetting.upsert({
                where: { settingKey: SETTING_KEY },
                update: {
                    settingValueJson: JSON.stringify(updatedList),
                    description: 'Global crowdsourced photography and videography skills directory',
                },
                create: {
                    settingKey: SETTING_KEY,
                    settingValueJson: JSON.stringify(updatedList),
                    description: 'Global crowdsourced photography and videography skills directory',
                },
            });
        } catch (err) {
            console.warn('Could not persist updated global skills:', err.message);
        }
    }

    return updatedList;
}
