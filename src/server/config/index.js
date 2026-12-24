import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from root or server folder
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const config = {
    port: parseInt(process.env.PORT || '5000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    databaseUrl: process.env.DATABASE_URL || 'mysql://root:admin@localhost:3306/photostudio_crm',
    jwt: {
        secret: process.env.JWT_SECRET || 'photostudio_super_secure_jwt_secret_key_change_in_production',
        refreshSecret: process.env.JWT_REFRESH_SECRET || 'photostudio_super_secure_refresh_secret_key_change_in_production',
        expiresIn: process.env.JWT_EXPIRES_IN || '15d',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
    },
    reminders: {
        cronSchedule: process.env.REMINDER_CRON_SCHEDULE || '0 9 * * *',
        emailProvider: process.env.EMAIL_PROVIDER || 'console',
        smtp: {
            host: process.env.SMTP_HOST || '',
            port: parseInt(process.env.SMTP_PORT || '587', 10),
            user: process.env.SMTP_USER || '',
            pass: process.env.SMTP_PASS || '',
            from: process.env.SMTP_FROM || 'reminders@photostudiocrm.local',
        },
    },
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5000',
};
