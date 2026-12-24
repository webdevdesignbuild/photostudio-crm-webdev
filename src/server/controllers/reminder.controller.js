import { z } from 'zod';
import { prisma } from '../prisma.js';
import { reminderScheduler } from '../services/reminderScheduler.js';
import { logAudit } from '../utils/auditLogger.js';
import { isValidEmail } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';
const ruleSchema = z.object({
    name: z.string().min(2),
    triggerType: z.enum(['before_due', 'on_due', 'after_due']),
    offsetDays: z.number().int().min(0),
    channel: z.enum(['email']).default('email'),
    templateSubject: z.string().min(3),
    templateBody: z.string().min(10),
    enabled: z.boolean().default(true),
    maxAttempts: z.number().int().min(1).default(3),
});
export async function getReminderRules(req, res) {
    const studioId = req.studioId;
    const cacheKey = `reminder-rules:${studioId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const rules = await prisma.reminderRule.findMany({
        where: { studioId },
        orderBy: { createdAt: 'asc' },
    });
    appCache.set(cacheKey, rules, 600);
    return res.json(rules);
}
export async function createReminderRule(req, res) {
    const studioId = req.studioId;
    const data = ruleSchema.parse(req.body);
    const rule = await prisma.reminderRule.create({
        data: {
            studioId,
            name: data.name,
            triggerType: data.triggerType,
            offsetDays: data.offsetDays,
            channel: data.channel,
            templateSubject: data.templateSubject,
            templateBody: data.templateBody,
            enabled: data.enabled,
            maxAttempts: data.maxAttempts,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'REMINDER_RULE_CREATED',
        entityType: 'ReminderRule',
        entityId: rule.id,
        after: { name: rule.name, triggerType: rule.triggerType },
    });
    appCache.invalidate(`reminder-rules:${studioId}`);
    return res.status(201).json(rule);
}
export async function updateReminderRule(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const data = ruleSchema.partial().parse(req.body);
    const existing = await prisma.reminderRule.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Reminder rule not found' });
    }
    const updated = await prisma.reminderRule.update({
        where: { id },
        data: {
            ...(data.name ? { name: data.name } : {}),
            ...(data.triggerType ? { triggerType: data.triggerType } : {}),
            ...(data.offsetDays !== undefined ? { offsetDays: data.offsetDays } : {}),
            ...(data.templateSubject ? { templateSubject: data.templateSubject } : {}),
            ...(data.templateBody ? { templateBody: data.templateBody } : {}),
            ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
            ...(data.maxAttempts ? { maxAttempts: data.maxAttempts } : {}),
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'REMINDER_RULE_UPDATED',
        entityType: 'ReminderRule',
        entityId: id,
        before: existing,
        after: updated,
    });
    appCache.invalidate(`reminder-rules:${studioId}`);
    return res.json(updated);
}
export async function deleteReminderRule(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const existing = await prisma.reminderRule.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Reminder rule not found' });
    }
    await prisma.reminderRule.delete({ where: { id } });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'REMINDER_RULE_DELETED',
        entityType: 'ReminderRule',
        entityId: id,
    });
    appCache.invalidate(`reminder-rules:${studioId}`);
    return res.json({ message: 'Reminder rule deleted' });
}
export async function getReminderLogs(req, res) {
    const studioId = req.studioId;
    const { status, limit = '100' } = req.query;
    const whereClause = { studioId };
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    const logs = await prisma.reminderLog.findMany({
        where: whereClause,
        include: {
            invoice: {
                include: {
                    project: {
                        include: { client: true },
                    },
                },
            },
            reminderRule: true,
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit, 10),
    });
    return res.json(logs);
}
export async function triggerManualReminderRun(req, res) {
    const studioId = req.studioId;
    const result = await reminderScheduler.evaluateAndDispatchReminders(studioId);
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'REMINDER_EVALUATION_TRIGGERED',
        entityType: 'ReminderScheduler',
        entityId: 'manual-run',
        after: result,
    });
    return res.json({
        message: 'Manual reminder evaluation cycle completed',
        result,
    });
}
export async function sendTestReminder(req, res) {
    const { invoiceId, testEmail } = req.body;
    if (!invoiceId) {
        return res.status(400).json({ error: 'invoiceId is required' });
    }
    if (testEmail && !isValidEmail(testEmail)) {
        return res.status(400).json({ error: 'Invalid destination email address format' });
        return res.status(400).json({ error: 'invoiceId is required' });
    }
    const result = await reminderScheduler.sendTestReminder(invoiceId, testEmail);
    return res.json({
        message: 'Test reminder dispatched successfully',
        ...result,
    });
}
