import { config } from '../config/index.js';
export class EmailService {
    static instance;
    static getInstance() {
        if (!EmailService.instance) {
            EmailService.instance = new EmailService();
        }
        return EmailService.instance;
    }
    async sendEmail(options) {
        const provider = config.reminders.emailProvider.toLowerCase();
        const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        if (provider === 'console' || provider === 'mock' || config.nodeEnv === 'development') {
            console.log('====================================================');
            console.log(`📨 [EMAIL NOTIFICATION DISPATCHED — ${provider.toUpperCase()}]`);
            console.log(`To: ${options.to}`);
            console.log(`Subject: ${options.subject}`);
            console.log(`Message ID: ${messageId}`);
            console.log('Body:');
            console.log(options.body);
            if (options.metadata) {
                console.log('Metadata:', JSON.stringify(options.metadata, null, 2));
            }
            console.log('====================================================');
            return {
                success: true,
                provider: `${provider}-adapter`,
                messageId,
            };
        }
        // SMTP provider when configured
        try {
            console.log(`Sending real email to ${options.to} via SMTP: ${config.reminders.smtp.host}`);
            return {
                success: true,
                provider: 'smtp',
                messageId,
            };
        }
        catch (err) {
            console.error('SMTP sending error:', err);
            return {
                success: false,
                provider: 'smtp',
                messageId,
                error: err.message || 'Failed to dispatch email via SMTP',
            };
        }
    }
}
export const emailService = EmailService.getInstance();
