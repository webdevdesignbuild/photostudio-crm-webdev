import cron from 'node-cron';
import { prisma } from '../prisma.js';
import { emailService } from './emailService.js';
import { format, startOfDay, addDays, subDays, isSameDay } from 'date-fns';
import { config } from '../config/index.js';
export class ReminderScheduler {
    static instance;
    cronJob = null;
    isProcessing = false;
    static getInstance() {
        if (!ReminderScheduler.instance) {
            ReminderScheduler.instance = new ReminderScheduler();
        }
        return ReminderScheduler.instance;
    }
    /**
     * Initializes the cron worker
     */
    start() {
        console.log(`⏰ Initializing Reminder Worker with schedule: "${config.reminders.cronSchedule}"`);
        this.cronJob = cron.schedule(config.reminders.cronSchedule, async () => {
            console.log('⏰ Running automated payment reminder evaluation cycle...');
            await this.evaluateAndDispatchReminders();
        });
        // Also run a cycle shortly after startup in development to verify
        setTimeout(() => {
            this.evaluateAndDispatchReminders().catch((err) => {
                console.error('Error in initial reminder evaluation cycle:', err);
            });
        }, 5000);
    }
    stop() {
        if (this.cronJob) {
            this.cronJob.stop();
            console.log('🛑 Reminder Worker stopped.');
        }
    }
    /**
     * Core logic to evaluate rules and dispatch due reminders
     */
    async evaluateAndDispatchReminders(targetStudioId) {
        if (this.isProcessing) {
            console.log('Reminder evaluation cycle already in progress, skipping duplicate run.');
            return {
                processedInvoices: 0,
                sentReminders: 0,
                skippedReminders: 0,
                errors: 0,
                details: [],
            };
        }
        this.isProcessing = true;
        const result = {
            processedInvoices: 0,
            sentReminders: 0,
            skippedReminders: 0,
            errors: 0,
            details: [],
        };
        try {
            const today = startOfDay(new Date());
            const todayStr = format(today, 'yyyy-MM-dd');
            // 1. Fetch enabled reminder rules (scoped to studio if specified)
            const rules = await prisma.reminderRule.findMany({
                where: {
                    enabled: true,
                    ...(targetStudioId ? { studioId: targetStudioId } : {}),
                },
                include: {
                    studio: true,
                },
            });
            if (rules.length === 0) {
                return result;
            }
            // Group rules by studio
            const rulesByStudio = new Map();
            for (const rule of rules) {
                const list = rulesByStudio.get(rule.studioId) || [];
                list.push(rule);
                rulesByStudio.set(rule.studioId, list);
            }
            for (const [studioId, studioRules] of rulesByStudio.entries()) {
                // 2. Fetch invoices for this studio that are NOT paid and NOT cancelled
                const invoices = await prisma.invoice.findMany({
                    where: {
                        studioId,
                        status: { notIn: ['paid', 'cancelled', 'draft'] },
                    },
                    include: {
                        project: {
                            include: {
                                client: true,
                            },
                        },
                        clientPayments: {
                            where: { status: 'confirmed' },
                        },
                    },
                });
                for (const invoice of invoices) {
                    result.processedInvoices++;
                    // Calculate current outstanding balance
                    const confirmedPaid = invoice.clientPayments.reduce((sum, p) => sum + Number(p.amount), 0);
                    const totalAmount = Number(invoice.totalAmount);
                    const outstanding = totalAmount - confirmedPaid;
                    // If fully paid or credit, skip
                    if (outstanding <= 0.001) {
                        continue;
                    }
                    const dueDate = startOfDay(new Date(invoice.dueDate));
                    const client = invoice.project.client;
                    if (!client.email) {
                        continue;
                    }
                    for (const rule of studioRules) {
                        // Check if this rule matches today
                        let ruleTargetDate;
                        if (rule.triggerType === 'before_due') {
                            ruleTargetDate = subDays(dueDate, rule.offsetDays);
                        }
                        else if (rule.triggerType === 'after_due') {
                            ruleTargetDate = addDays(dueDate, rule.offsetDays);
                        }
                        else {
                            // 'on_due'
                            ruleTargetDate = dueDate;
                        }
                        if (!isSameDay(ruleTargetDate, today)) {
                            // Rule date is not today
                            continue;
                        }
                        // Create deterministic idempotency key
                        // format: invoiceId_ruleId_scheduledDateStr
                        const idempotencyKey = `${invoice.id}_${rule.id}_${todayStr}`;
                        // Check if this reminder was already processed or sent
                        const existingLog = await prisma.reminderLog.findUnique({
                            where: { idempotencyKey },
                        });
                        if (existingLog) {
                            result.skippedReminders++;
                            result.details.push({
                                invoiceNumber: invoice.invoiceNumber,
                                ruleName: rule.name,
                                status: 'skipped',
                                reason: `Already recorded in status: ${existingLog.status}`,
                            });
                            continue;
                        }
                        // Prepare template replacements
                        const subject = this.renderTemplate(rule.templateSubject, {
                            invoiceNumber: invoice.invoiceNumber,
                            clientName: client.name,
                            projectName: invoice.project.name,
                            studioName: rule.studio.name,
                            studioPhone: rule.studio.phone || '',
                            totalAmount: `₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                            outstandingBalance: `₹${outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                            dueDate: format(dueDate, 'dd MMM yyyy'),
                        });
                        const body = this.renderTemplate(rule.templateBody, {
                            invoiceNumber: invoice.invoiceNumber,
                            clientName: client.name,
                            projectName: invoice.project.name,
                            studioName: rule.studio.name,
                            studioPhone: rule.studio.phone || '',
                            totalAmount: `₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                            outstandingBalance: `₹${outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                            dueDate: format(dueDate, 'dd MMM yyyy'),
                        });
                        // Create pending reminder log entry first
                        const reminderLog = await prisma.reminderLog.create({
                            data: {
                                studioId,
                                invoiceId: invoice.id,
                                reminderRuleId: rule.id,
                                scheduledAt: today,
                                channel: rule.channel,
                                destination: client.email,
                                status: 'scheduled',
                                idempotencyKey,
                            },
                        });
                        // Dispatch notification
                        try {
                            const sendRes = await emailService.sendEmail({
                                to: client.email,
                                subject,
                                body,
                                metadata: {
                                    invoiceId: invoice.id,
                                    invoiceNumber: invoice.invoiceNumber,
                                    ruleId: rule.id,
                                    outstanding,
                                },
                            });
                            if (sendRes.success) {
                                await prisma.reminderLog.update({
                                    where: { id: reminderLog.id },
                                    data: {
                                        status: 'sent',
                                        sentAt: new Date(),
                                        providerReference: sendRes.messageId,
                                    },
                                });
                                result.sentReminders++;
                                result.details.push({
                                    invoiceNumber: invoice.invoiceNumber,
                                    ruleName: rule.name,
                                    status: 'sent',
                                });
                            }
                            else {
                                await prisma.reminderLog.update({
                                    where: { id: reminderLog.id },
                                    data: {
                                        status: 'failed',
                                        errorMessage: sendRes.error || 'Provider rejected email',
                                        retryCount: { increment: 1 },
                                    },
                                });
                                result.errors++;
                                result.details.push({
                                    invoiceNumber: invoice.invoiceNumber,
                                    ruleName: rule.name,
                                    status: 'failed',
                                    reason: sendRes.error,
                                });
                            }
                        }
                        catch (dispatchErr) {
                            await prisma.reminderLog.update({
                                where: { id: reminderLog.id },
                                data: {
                                    status: 'failed',
                                    errorMessage: dispatchErr.message || 'Dispatch exception',
                                    retryCount: { increment: 1 },
                                },
                            });
                            result.errors++;
                            result.details.push({
                                invoiceNumber: invoice.invoiceNumber,
                                ruleName: rule.name,
                                status: 'failed',
                                reason: dispatchErr.message,
                            });
                        }
                    }
                }
            }
        }
        catch (err) {
            console.error('Error during reminder cycle:', err);
        }
        finally {
            this.isProcessing = false;
        }
        return result;
    }
    /**
     * Helper to replace placeholders like {clientName}, {outstandingBalance}
     */
    renderTemplate(template, vars) {
        let result = template;
        for (const [key, val] of Object.entries(vars)) {
            result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), val);
        }
        return result;
    }
    /**
     * Trigger a single test reminder for an invoice to a custom or client email
     */
    async sendTestReminder(invoiceId, customEmail) {
        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: {
                studio: true,
                project: { include: { client: true } },
                clientPayments: { where: { status: 'confirmed' } },
            },
        });
        if (!invoice) {
            throw new Error('Invoice not found');
        }
        const confirmedPaid = invoice.clientPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const totalAmount = Number(invoice.totalAmount);
        const outstanding = totalAmount - confirmedPaid;
        const recipient = customEmail || invoice.project.client.email || 'test@example.com';
        const dueDate = startOfDay(new Date(invoice.dueDate));
        const subject = `[TEST REMINDER] Invoice #${invoice.invoiceNumber} for ${invoice.project.name}`;
        const body = `[THIS IS A TEST REMINDER PREVIEW]\n\nDear ${invoice.project.client.name},\n\nThis is a test payment reminder for invoice #${invoice.invoiceNumber}.\n\nTotal: ₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\nPaid to date: ₹${confirmedPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\nOutstanding: ₹${outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\nDue Date: ${format(dueDate, 'dd MMM yyyy')}\n\nStudio: ${invoice.studio.name}`;
        const sendRes = await emailService.sendEmail({
            to: recipient,
            subject,
            body,
            metadata: { isTest: true, invoiceId },
        });
        return {
            success: sendRes.success,
            recipient,
            messageId: sendRes.messageId,
            previewSubject: subject,
            previewBody: body,
        };
    }
}
export const reminderScheduler = ReminderScheduler.getInstance();
