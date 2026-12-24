import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { appCache } from '../utils/cache.js';
import {
    DEFAULT_PHOTOGRAPHY_PACKAGES,
    DEFAULT_PHOTOGRAPHY_ADDONS,
    PHOTOGRAPHY_CATEGORIES,
    getStudioAddons,
    saveStudioAddons,
    resetStudioAddons,
} from '../services/package.service.js';

const packageSchema = z.object({
    name: z.string().min(2, 'Package name must be at least 2 characters'),
    description: z.string().optional().nullable(),
    price: z.number().min(0, 'Price must be a positive number'),
    currency: z.string().default('INR'),
    projectType: z.string().default('wedding'),
    durationDays: z.number().int().min(1).default(1),
    deliverables: z.string().optional().nullable(),
    features: z.string().optional().nullable(),
    isActive: z.boolean().default(true),
});

const updatePackageSchema = packageSchema.partial();

/**
 * Get all photography categories
 */
export async function getCategories(req, res) {
    res.json(PHOTOGRAPHY_CATEGORIES);
}

/**
 * Get all packages for the authenticated studio
 * STRICTLY ISOLATED to req.studioId
 * If studio has 0 packages, auto-seeds default 20-category packages
 */
export async function getPackages(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const { projectType, isActive, search } = req.query;

    const cacheKey = `packages:${studioId}:${projectType || 'all'}:${isActive || 'all'}:${search || ''}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    // Check if studio has any packages at all; if 0, auto-seed defaults
    const totalCount = await prisma.package.count({
        where: { studioId },
    });

    if (totalCount === 0) {
        const toCreate = DEFAULT_PHOTOGRAPHY_PACKAGES.map((pkg) => ({
            ...pkg,
            studioId,
            createdBy: req.user?.id || 'system_seed',
        }));

        await prisma.package.createMany({
            data: toCreate,
        });
    }

    const whereClause = { studioId };

    if (isActive !== undefined && isActive !== 'all') {
        whereClause.isActive = isActive === 'true';
    }

    if (projectType && projectType !== 'all') {
        whereClause.projectType = projectType;
    }

    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { name: { contains: q } },
            { description: { contains: q } },
            { deliverables: { contains: q } },
        ];
    }

    const packages = await prisma.package.findMany({
        where: whereClause,
        include: {
            _count: {
                select: { projects: true },
            },
        },
        orderBy: [{ isActive: 'desc' }, { price: 'asc' }],
    });

    const formatted = packages.map((pkg) => ({
        ...pkg,
        price: Number(pkg.price),
        projectsCount: pkg._count.projects,
    }));

    appCache.set(cacheKey, formatted, 120);
    res.json(formatted);
}

/**
 * Get a single package by ID (strictly within the studio)
 */
export async function getPackageById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const pkg = await prisma.package.findFirst({
        where: { id, studioId },
        include: {
            _count: {
                select: { projects: true },
            },
        },
    });

    if (!pkg) {
        return res.status(404).json({ error: 'Package not found for this studio' });
    }

    res.json({
        ...pkg,
        price: Number(pkg.price),
        projectsCount: pkg._count.projects,
    });
}

/**
 * Create a new package for the studio (Owner / Admin / Manager)
 * STRICTLY ISOLATED to req.studioId
 */
export async function createPackage(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const parsed = packageSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten().fieldErrors,
        });
    }

    const data = parsed.data;

    const created = await prisma.package.create({
        data: {
            studioId,
            name: data.name,
            description: data.description || null,
            price: data.price,
            currency: data.currency || 'INR',
            projectType: data.projectType || 'wedding',
            durationDays: data.durationDays || 1,
            deliverables: data.deliverables || null,
            features: data.features || null,
            isActive: data.isActive ?? true,
            createdBy: req.user?.id || null,
        },
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'CREATE',
        entityType: 'Package',
        entityId: created.id,
        afterJson: JSON.stringify(created),
    });

    appCache.invalidate(`packages:${studioId}`);

    res.status(201).json({
        ...created,
        price: Number(created.price),
    });
}

/**
 * Update an existing package (Owner / Admin / Manager)
 * STRICTLY ISOLATED to req.studioId
 */
export async function updatePackage(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const existing = await prisma.package.findFirst({
        where: { id, studioId },
    });

    if (!existing) {
        return res.status(404).json({ error: 'Package not found for this studio' });
    }

    const parsed = updatePackageSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten().fieldErrors,
        });
    }

    const data = parsed.data;

    const updated = await prisma.package.update({
        where: { id },
        data: {
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.description !== undefined ? { description: data.description } : {}),
            ...(data.price !== undefined ? { price: data.price } : {}),
            ...(data.currency !== undefined ? { currency: data.currency } : {}),
            ...(data.projectType !== undefined ? { projectType: data.projectType } : {}),
            ...(data.durationDays !== undefined ? { durationDays: data.durationDays } : {}),
            ...(data.deliverables !== undefined ? { deliverables: data.deliverables } : {}),
            ...(data.features !== undefined ? { features: data.features } : {}),
            ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'UPDATE',
        entityType: 'Package',
        entityId: updated.id,
        beforeJson: JSON.stringify(existing),
        afterJson: JSON.stringify(updated),
    });

    appCache.invalidate(`packages:${studioId}`);

    res.json({
        ...updated,
        price: Number(updated.price),
    });
}

/**
 * Delete or deactivate a package (Owner / Admin)
 * STRICTLY ISOLATED to req.studioId
 */
export async function deletePackage(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const existing = await prisma.package.findFirst({
        where: { id, studioId },
        include: {
            _count: {
                select: { projects: true },
            },
        },
    });

    if (!existing) {
        return res.status(404).json({ error: 'Package not found for this studio' });
    }

    // Hard delete package: unlink from projects and delete package from MySQL
    await prisma.$transaction(async (tx) => {
        await tx.project.updateMany({
            where: { packageId: id },
            data: { packageId: null },
        });
        await tx.package.delete({
            where: { id },
        });
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'DELETE',
        entityType: 'Package',
        entityId: id,
        beforeJson: JSON.stringify(existing),
    });

    appCache.invalidate(`packages:${studioId}`);
    res.json({ message: 'Package deleted successfully' });
}

/**
 * Seed or reset all 20 categories of standard photography packages
 */
export async function seedRecommendedPackages(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const { forceReset } = req.body || {};

    if (forceReset) {
        // Delete all packages that have no projects linked
        await prisma.package.deleteMany({
            where: {
                studioId,
                projects: { none: {} },
            },
        });
        // Deactivate packages with projects linked so history is preserved
        await prisma.package.updateMany({
            where: {
                studioId,
                projects: { some: {} },
            },
            data: { isActive: false },
        });
    } else {
        const existingCount = await prisma.package.count({
            where: { studioId },
        });

        if (existingCount > 0) {
            return res.status(400).json({
                error: 'Studio already has packages configured. Use force reset to reload standard catalog.',
            });
        }
    }

    const toCreate = DEFAULT_PHOTOGRAPHY_PACKAGES.map((pkg) => ({
        ...pkg,
        studioId,
        createdBy: req.user?.id || 'standard_seed',
    }));

    await prisma.package.createMany({
        data: toCreate,
    });

    const seeded = await prisma.package.findMany({
        where: { studioId, isActive: true },
        orderBy: [{ projectType: 'asc' }, { price: 'asc' }],
    });

    appCache.invalidate(`packages:${studioId}`);

    res.status(201).json({
        message: 'All 20 photography categories seeded successfully',
        count: seeded.length,
        packages: seeded.map((p) => ({ ...p, price: Number(p.price) })),
    });
}

/**
 * Get studio's add-on services list
 */
export async function getAddonsController(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const cached = appCache.get(`addons:${studioId}`);
    if (cached) {
        return res.json(cached);
    }

    const addons = await getStudioAddons(studioId);
    appCache.set(`addons:${studioId}`, addons, 180);
    res.json(addons);
}

/**
 * Update studio's add-on services list
 */
export async function updateAddonsController(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const { addons } = req.body;
    if (!Array.isArray(addons)) {
        return res.status(400).json({ error: 'Add-ons array is required' });
    }

    const saved = await saveStudioAddons(studioId, addons);
    appCache.invalidate(`addons:${studioId}`);

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'UPDATE_ADDONS',
        entityType: 'StudioSetting',
        entityId: 'studio_photography_addons',
        afterJson: JSON.stringify(saved),
    });

    res.json(saved);
}

/**
 * Reset studio's add-on services to standard defaults
 */
export async function resetAddonsController(req, res) {
    const studioId = req.studioId;
    if (!studioId) {
        return res.status(400).json({ error: 'Studio ID is required' });
    }

    const reset = await resetStudioAddons(studioId);
    appCache.invalidate(`addons:${studioId}`);

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'RESET_ADDONS',
        entityType: 'StudioSetting',
        entityId: 'studio_photography_addons',
        afterJson: JSON.stringify(reset),
    });

    res.json(reset);
}
