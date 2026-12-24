import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { emailService } from '../services/emailService.js';
import { isValidEmail } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';
const addLinkSchema = z.object({
    projectEventId: z.string().min(1),
    linkType: z.enum(['raw', 'preview', 'selection', 'final', 'backup', 'other']),
    label: z.string().min(2),
    url: z.string().url('Must be a valid web URL'),
    selectionDeadline: z.string().optional(),
    status: z.enum(['active', 'selection_pending', 'selection_received', 'delivered']).default('active'),
});
const sendLinkEmailSchema = z.object({
    linkId: z.string().min(1),
    recipientEmail: z.string().trim().email().refine(isValidEmail, { message: 'Invalid recipient email format' }),
    customMessage: z.string().optional(),
});
export async function getLinksForEvent(req, res) {
    const studioId = req.studioId;
    const { eventId } = req.params;
    const links = await prisma.projectLink.findMany({
        where: {
            studioId,
            projectEventId: eventId,
        },
        orderBy: { createdAt: 'desc' },
    });
    return res.json(links);
}
export async function addProjectLink(req, res) {
    const studioId = req.studioId;
    const data = addLinkSchema.parse(req.body);
    const event = await prisma.projectEvent.findFirst({
        where: { id: data.projectEventId, studioId },
        include: { project: true },
    });
    if (!event) {
        return res.status(404).json({ error: 'Shoot event not found' });
    }
    const link = await prisma.projectLink.create({
        data: {
            studioId,
            projectEventId: data.projectEventId,
            linkType: data.linkType,
            label: data.label,
            url: data.url,
            selectionDeadline: data.selectionDeadline ? new Date(data.selectionDeadline) : null,
            status: data.status,
            addedBy: req.user?.name || 'Photographer',
        },
    });
    // Automatically update project workflow status if applicable
    if (data.linkType === 'selection') {
        await prisma.project.update({
            where: { id: event.projectId },
            data: { status: 'selection_pending' },
        });
    }
    else if (data.linkType === 'final') {
        await prisma.project.update({
            where: { id: event.projectId },
            data: { status: 'final_delivered' },
        });
    }
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PHOTO_LINK_ADDED',
        entityType: 'ProjectLink',
        entityId: link.id,
        after: { type: link.linkType, label: link.label, url: link.url },
    });
    appCache.invalidateStudio(studioId);
    return res.status(201).json(link);
}
/**
 * Quick helper to populate a set of realistic dummy photoshoot links for an event
 */
export async function addDemoLinksForEvent(req, res) {
    const studioId = req.studioId;
    const { projectEventId } = req.body;
    const event = await prisma.projectEvent.findFirst({
        where: { id: projectEventId, studioId },
        include: { project: true },
    });
    if (!event) {
        return res.status(404).json({ error: 'Event not found' });
    }
    const slug = event.project.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const eventSlug = event.eventType.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const userLabel = req.user?.name || 'Photographer';
    const createdLinks = await prisma.$transaction([
        prisma.projectLink.create({
            data: {
                studioId,
                projectEventId,
                linkType: 'raw',
                label: `RAW Photo Stash — ${event.eventType}`,
                url: `https://drive.google.com/drive/folders/demo-${slug}-${eventSlug}-raw`,
                status: 'active',
                addedBy: userLabel,
            },
        }),
        prisma.projectLink.create({
            data: {
                studioId,
                projectEventId,
                linkType: 'selection',
                label: `Client Proofing & Selection Gallery — ${event.eventType}`,
                url: `https://pixieset.com/proofing/demo/${slug}/${eventSlug}`,
                selectionDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
                status: 'selection_pending',
                addedBy: userLabel,
            },
        }),
        prisma.projectLink.create({
            data: {
                studioId,
                projectEventId,
                linkType: 'final',
                label: `Final Retouched & High-Res Photobook — ${event.eventType}`,
                url: `https://dropbox.com/sh/demo-delivery/${slug}/${eventSlug}-hires`,
                status: 'delivered',
                addedBy: userLabel,
            },
        }),
    ]);
    appCache.invalidateStudio(studioId);
    return res.status(201).json({
        message: 'Added 3 realistic demo photoshoot gallery links',
        links: createdLinks,
    });
}
export async function updateLinkStatus(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const { status, selectionDeadline } = req.body;
    const existing = await prisma.projectLink.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Photo link not found' });
    }
    const updated = await prisma.projectLink.update({
        where: { id },
        data: {
            ...(status ? { status } : {}),
            ...(selectionDeadline !== undefined ? { selectionDeadline: selectionDeadline ? new Date(selectionDeadline) : null } : {}),
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PHOTO_LINK_STATUS_UPDATED',
        entityType: 'ProjectLink',
        entityId: id,
        before: { status: existing.status },
        after: { status: updated.status },
    });
    appCache.invalidateStudio(studioId);
    return res.json(updated);
}
export async function deleteProjectLink(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const existing = await prisma.projectLink.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Link not found' });
    }
    await prisma.projectLink.delete({ where: { id } });
    appCache.invalidateStudio(studioId);
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PHOTO_LINK_DELETED',
        entityType: 'ProjectLink',
        entityId: id,
        before: { label: existing.label, url: existing.url },
    });
    return res.json({ message: 'Link deleted' });
}
export async function sendGalleryLinkEmail(req, res) {
    const studioId = req.studioId;
    const data = sendLinkEmailSchema.parse(req.body);
    const link = await prisma.projectLink.findFirst({
        where: { id: data.linkId, studioId },
        include: {
            projectEvent: {
                include: {
                    project: {
                        include: { client: true, studio: true },
                    },
                },
            },
        },
    });
    if (!link) {
        return res.status(404).json({ error: 'Link not found' });
    }
    const studio = link.projectEvent.project.studio;
    const client = link.projectEvent.project.client;
    const subject = `Your ${link.label} is Ready! — ${studio.name}`;
    const body = `Dear ${client.name},\n\nWe are pleased to share the gallery link for "${link.projectEvent.eventType}" (${link.projectEvent.project.name}).\n\nAccess Link: ${link.url}\n${data.customMessage ? `\nNote from studio:\n${data.customMessage}\n` : ''}\nThank you for choosing ${studio.name}!\nWarm regards,\n${studio.name}`;
    const sendResult = await emailService.sendEmail({
        to: data.recipientEmail,
        subject,
        body,
        metadata: {
            linkId: link.id,
            eventType: link.projectEvent.eventType,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'GALLERY_LINK_EMAILED',
        entityType: 'ProjectLink',
        entityId: link.id,
        after: { recipient: data.recipientEmail, messageId: sendResult.messageId },
    });
    return res.json({
        message: 'Gallery delivery email dispatched successfully',
        provider: sendResult.provider,
        messageId: sendResult.messageId,
        previewSubject: subject,
        previewBody: body,
    });
}
