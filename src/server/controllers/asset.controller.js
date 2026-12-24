import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { Prisma } from '@prisma/client';
import { appCache } from '../utils/cache.js';
const createAssetSchema = z.object({
    assetCode: z.string().optional(),
    category: z.enum(['camera', 'lens', 'lighting', 'audio', 'tripod', 'drone', 'memory_card', 'computer', 'other']).default('camera'),
    make: z.string().min(1, 'Make is required'),
    model: z.string().min(1, 'Model is required'),
    serialNumber: z.string().optional(),
    purchaseDate: z.string().optional(),
    purchaseCost: z.number().min(0).optional(),
    condition: z.enum(['new', 'excellent', 'good', 'fair', 'damaged']).default('good'),
    status: z.enum(['available', 'reserved', 'checked_out', 'maintenance', 'damaged', 'retired']).default('available'),
    location: z.string().optional(),
    maintenanceDueAt: z.string().optional(),
    notes: z.string().optional(),
});
const updateAssetSchema = createAssetSchema.partial();
const returnAssetSchema = z.object({
    allocationId: z.string().min(1),
    conditionIn: z.string().default('good'),
    notes: z.string().optional(),
});
export async function getAssets(req, res) {
    const studioId = req.studioId;
    const { category, status, search } = req.query;
    const cacheKey = `assets:${studioId}:${category || 'all'}:${status || 'all'}:${search || ''}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const whereClause = { studioId };
    if (category && category !== 'all') {
        whereClause.category = category;
    }
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { assetCode: { contains: q } },
            { make: { contains: q } },
            { model: { contains: q } },
            { serialNumber: { contains: q } },
        ];
    }
    const assets = await prisma.asset.findMany({
        where: whereClause,
        include: {
            assetAllocations: {
                where: { status: { in: ['reserved', 'checked_out'] } },
                include: {
                    projectEvent: {
                        include: { project: true },
                    },
                    staffProfile: true,
                },
            },
        },
        orderBy: { assetCode: 'asc' },
    });
    appCache.set(cacheKey, assets, 600);
    return res.json(assets);
}
export async function getAssetById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const asset = await prisma.asset.findFirst({
        where: { id, studioId },
        include: {
            assetAllocations: {
                include: {
                    projectEvent: {
                        include: { project: true },
                    },
                    staffProfile: true,
                },
                orderBy: { checkoutAt: 'desc' },
            },
        },
    });
    if (!asset) {
        return res.status(404).json({ error: 'Asset not found in this studio' });
    }
    return res.json(asset);
}
export async function createAsset(req, res) {
    const studioId = req.studioId;
    const data = createAssetSchema.parse(req.body);
    let assetCode = data.assetCode?.trim();
    if (!assetCode) {
        const prefix = data.category.substring(0, 3).toUpperCase();
        const count = await prisma.asset.count({ where: { studioId, category: data.category } });
        assetCode = `${prefix}-${String(count + 1).padStart(2, '0')}`;
    }
    const existing = await prisma.asset.findFirst({
        where: { studioId, assetCode },
    });
    if (existing) {
        return res.status(400).json({ error: `Asset code "${assetCode}" already exists.` });
    }
    const asset = await prisma.asset.create({
        data: {
            studioId,
            assetCode,
            category: data.category,
            make: data.make,
            model: data.model,
            serialNumber: data.serialNumber || null,
            purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
            purchaseCost: data.purchaseCost !== undefined ? new Prisma.Decimal(data.purchaseCost) : null,
            condition: data.condition,
            status: data.status,
            location: data.location || null,
            maintenanceDueAt: data.maintenanceDueAt ? new Date(data.maintenanceDueAt) : null,
            notes: data.notes || null,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'ASSET_CREATED',
        entityType: 'Asset',
        entityId: asset.id,
        after: { code: asset.assetCode, make: asset.make, model: asset.model },
    });
    appCache.invalidateStudio(studioId);
    appCache.invalidate(`assets:${studioId}`);
    return res.status(201).json(asset);
}
export async function updateAsset(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const data = updateAssetSchema.parse(req.body);
    const existing = await prisma.asset.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Asset not found' });
    }
    const updated = await prisma.asset.update({
        where: { id },
        data: {
            make: data.make ?? existing.make,
            model: data.model ?? existing.model,
            category: data.category ?? existing.category,
            serialNumber: data.serialNumber ?? existing.serialNumber,
            condition: data.condition ?? existing.condition,
            status: data.status ?? existing.status,
            location: data.location ?? existing.location,
            notes: data.notes ?? existing.notes,
            maintenanceDueAt: data.maintenanceDueAt ? new Date(data.maintenanceDueAt) : existing.maintenanceDueAt,
        },
    });
    logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'ASSET_UPDATED',
        entityType: 'Asset',
        entityId: updated.id,
        before: existing,
        after: updated,
    }).catch((err) => console.error('Failed to log asset update audit:', err));
    appCache.invalidateStudio(studioId);
    appCache.invalidate(`assets:${studioId}`);
    return res.json(updated);
}
export async function returnAsset(req, res) {
    const studioId = req.studioId;
    const data = returnAssetSchema.parse(req.body);
    const alloc = await prisma.assetAllocation.findFirst({
        where: { id: data.allocationId, studioId },
        include: { asset: true },
    });
    if (!alloc) {
        return res.status(404).json({ error: 'Asset allocation not found' });
    }
    const result = await prisma.$transaction(async (tx) => {
        const updatedAlloc = await tx.assetAllocation.update({
            where: { id: alloc.id },
            data: {
                returnedAt: new Date(),
                conditionIn: data.conditionIn,
                status: 'returned',
                notes: data.notes ? `${alloc.notes || ''}\nReturn note: ${data.notes}`.trim() : alloc.notes,
            },
        });
        // Check if asset has damaged condition
        const newAssetStatus = data.conditionIn === 'damaged' ? 'damaged' : 'available';
        await tx.asset.update({
            where: { id: alloc.assetId },
            data: {
                status: newAssetStatus,
                condition: data.conditionIn,
            },
        });
        return updatedAlloc;
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'ASSET_RETURNED',
        entityType: 'AssetAllocation',
        entityId: alloc.id,
        after: { conditionIn: data.conditionIn },
    });
    appCache.invalidateStudio(studioId);
    appCache.invalidate(`assets:${studioId}`);
    return res.json({ message: 'Equipment returned successfully', allocation: result });
}

export async function deleteAsset(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const existing = await prisma.asset.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Asset not found' });
    }

    // Cascading hard delete: unlink shared resource allocations, delete internal allocations, delete asset from MySQL
    await prisma.$transaction(async (tx) => {
        // 1. Unlink shared resource allocations
        await tx.sharedResourceAllocation.updateMany({
            where: { assetId: id },
            data: { assetId: null },
        });

        // 2. Delete internal asset allocations
        await tx.assetAllocation.deleteMany({
            where: { assetId: id },
        });

        // 3. Hard delete the asset record
        await tx.asset.delete({
            where: { id },
        });
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'ASSET_DELETED',
        entityType: 'Asset',
        entityId: id,
        before: { make: existing.make, model: existing.model, assetCode: existing.assetCode },
    });

    appCache.invalidateStudio(studioId);
    appCache.invalidate(`assets:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    return res.json({ message: 'Asset deleted permanently from database' });
}
