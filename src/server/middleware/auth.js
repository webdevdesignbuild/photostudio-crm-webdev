import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { prisma } from '../prisma.js';
import { appCache } from '../utils/cache.js';

export async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
        }
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, config.jwt.secret);

        // High-performance session caching: avoids 2 remote database roundtrips (600ms+) on EVERY single API call
        const authCacheKey = `auth:session:${decoded.userId}`;
        let cachedAuth = appCache.get(authCacheKey);

        if (!cachedAuth) {
            const userRecord = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    systemRole: true,
                    status: true,
                    studioUsers: {
                        where: { status: 'active' },
                        include: {
                            studio: {
                                include: { studioSettings: true },
                            },
                        },
                    },
                },
            });
            if (!userRecord || userRecord.status !== 'active') {
                return res.status(401).json({ error: 'Unauthorized: User not found or inactive' });
            }

            const memberships = userRecord.systemRole !== 'saas_admin'
                ? (userRecord.studioUsers || [])
                : [];
            if (userRecord.systemRole !== 'saas_admin' && memberships.length === 0) {
                return res.status(403).json({ error: 'Access denied: No active studio membership found' });
            }

            const user = {
                id: userRecord.id,
                name: userRecord.name,
                email: userRecord.email,
                systemRole: userRecord.systemRole,
                status: userRecord.status,
            };

            cachedAuth = { user, memberships };
            appCache.set(authCacheKey, cachedAuth, 600); // Cache for 10 minutes
        }

        const { user, memberships } = cachedAuth;
        req.user = user;
        req.authMemberships = memberships;

        // Check studio scoping from header or query or active studio
        const requestedStudioId = req.headers['x-studio-id'] || req.query.studioId;
        if (user.systemRole === 'saas_admin') {
            // SaaS admin can access any studio if specified
            if (requestedStudioId) {
                req.studioId = requestedStudioId;
                req.studioRole = 'owner';
            }
            return next();
        }

        let activeMembership = memberships[0];
        if (requestedStudioId) {
            const matched = memberships.find((m) => m.studioId === requestedStudioId);
            if (matched) {
                activeMembership = matched;
            } else {
                return res.status(403).json({ error: 'Forbidden: You do not have access to this studio' });
            }
        }
        req.studioId = activeMembership.studioId;
        req.studioRole = activeMembership.role;
        return next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expired. Please refresh your session.' });
        }
        return res.status(401).json({ error: 'Invalid authentication token.' });
    }
}
/**
 * Ensures that req.studioId is present and enforced
 */
export function requireStudio(req, res, next) {
    if (!req.studioId) {
        return res.status(400).json({ error: 'Studio context required. Pass x-studio-id header or select a studio.' });
    }
    next();
}
/**
 * Enforces role-based permissions (owner, admin, manager, etc.)
 */
export function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (req.user?.systemRole === 'saas_admin') {
            return next();
        }
        if (!req.studioRole || !allowedRoles.includes(req.studioRole)) {
            return res.status(403).json({
                error: `Forbidden: This action requires one of the following roles: [${allowedRoles.join(', ')}]. Your role: ${req.studioRole || 'none'}`,
            });
        }
        next();
    };
}
/**
 * Enforces SaaS platform admin role
 */
export function requireSaasAdmin(req, res, next) {
    if (req.user?.systemRole !== 'saas_admin') {
        return res.status(403).json({ error: 'Forbidden: Requires SaaS Super Admin role' });
    }
    next();
}

/**
 * Enforces active studio subscription status (blocks mutations if expired or suspended)
 */
export async function requireActiveSubscription(req, res, next) {
    if (req.user?.systemRole === 'saas_admin') {
        return next();
    }
    if (!req.studioId) {
        return next();
    }

    try {
        const { getStudioSubscriptionWithStatus } = await import('../services/subscription.service.js');
        const subInfo = await getStudioSubscriptionWithStatus(req.studioId);
        if (!subInfo || !subInfo.subscription) {
            return res.status(403).json({ error: 'Studio subscription not found.', code: 'SUBSCRIPTION_NOT_FOUND' });
        }

        req.subscriptionInfo = subInfo;

        if (subInfo.effectiveStatus === 'suspended') {
            return res.status(403).json({
                error: 'This studio account has been suspended by the platform administrator. Please contact support.',
                code: 'STUDIO_SUSPENDED',
            });
        }

        if (subInfo.effectiveStatus === 'expired') {
            const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
            const isBillingRoute = req.originalUrl.includes('/subscription');

            if (isMutation && !isBillingRoute) {
                return res.status(403).json({
                    error: 'Your studio subscription has expired. Creation and edits are locked in read-only mode. Please renew your subscription to continue.',
                    code: 'SUBSCRIPTION_EXPIRED',
                    expiresAt: subInfo.subscription?.endsAt,
                    gracePeriodEndsAt: subInfo.subscription?.gracePeriodEndsAt,
                });
            }
        }

        next();
    } catch (err) {
        console.error('Subscription check error:', err);
        next();
    }
}

