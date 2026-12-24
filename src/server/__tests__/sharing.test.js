import { describe, it, expect } from 'vitest';

describe('PhotoStudio OS — Studio-to-Studio Resource Sharing & B2B Collaboration', () => {
    const studioAlpha = 'studio_alpha_001';
    const studioBeta = 'studio_beta_002';

    // Mock multi-tenant database state for sharing
    const mockPartners = [
        {
            id: 'partner_01',
            studioId: studioAlpha,
            partnerStudioId: studioBeta,
            name: 'Beta Cine Works',
            contactPerson: 'Karan Mehra',
            phone: '+91 9876543210',
            email: 'karan@betacine.com',
            address: '100 Feet Rd, Indiranagar',
            city: 'Bengaluru',
            status: 'active',
        },
        {
            id: 'partner_02',
            studioId: studioBeta,
            partnerStudioId: studioAlpha,
            name: 'Alpha Lumina Studios',
            contactPerson: 'Aarav Patel',
            phone: '+91 9123456780',
            email: 'aarav@alphalumina.com',
            address: 'MG Road',
            city: 'Bengaluru',
            status: 'active',
        },
    ];

    describe('1. Partner Studio Management & Cross-Tenant Data Isolation', () => {
        function getStudioPartners(authenticatedStudioId) {
            return mockPartners.filter(p => p.studioId === authenticatedStudioId);
        }

        it('strictly returns only partners registered by the authenticated studio', () => {
            const alphaPartners = getStudioPartners(studioAlpha);
            expect(alphaPartners).toHaveLength(1);
            expect(alphaPartners[0].name).toBe('Beta Cine Works');

            const betaPartners = getStudioPartners(studioBeta);
            expect(betaPartners).toHaveLength(1);
            expect(betaPartners[0].name).toBe('Alpha Lumina Studios');
        });

        it('prohibits Studio Alpha from viewing unshared internal records of Studio Beta', () => {
            const betaInternalStaff = [
                { id: 'stf_b1', studioId: studioBeta, name: 'Siddharth (Cinematographer)', salary: 75000 },
                { id: 'stf_b2', studioId: studioBeta, name: 'Pooja (Editor)', salary: 60000 },
            ];

            function getInternalStaff(authenticatedStudioId) {
                return betaInternalStaff.filter(s => s.studioId === authenticatedStudioId);
            }

            const leakedToAlpha = getInternalStaff(studioAlpha);
            expect(leakedToAlpha).toHaveLength(0);
        });
    });

    describe('2. Resource Sharing Request Creation & Structure', () => {
        it('creates a resource sharing request with itemized resource specifications', () => {
            const request = {
                id: 'req_001',
                requestingStudioId: studioAlpha,
                partnerStudioId: studioBeta,
                partnerId: 'partner_01',
                title: 'Royal Palace Destination Wedding - 3 Day Shoot',
                startDate: new Date('2026-11-20T08:00:00Z'),
                endDate: new Date('2026-11-22T22:00:00Z'),
                shootLocation: 'Umaid Bhawan Palace, Jodhpur',
                callTime: '07:30 AM',
                specialInstructions: 'Need 4K 10-bit S-Log3 footage with gimbal operation and backup lenses.',
                status: 'pending',
                chargeType: 'daily',
                totalAmount: 45000.00,
                advanceAmount: 0.00,
                pendingAmount: 45000.00,
                paymentStatus: 'unpaid',
                items: [
                    { resourceType: 'videographer', itemName: 'Lead Wedding Cinematographer', quantity: 1, agreedRate: 15000, rateUnit: 'per_day' },
                    { resourceType: 'camera', itemName: 'Sony FX3 Cinema Line Full Frame', quantity: 1, agreedRate: 5000, rateUnit: 'per_day' },
                    { resourceType: 'lens', itemName: 'Sony GM 24-70mm f/2.8 & 70-200mm f/2.8', quantity: 2, agreedRate: 3000, rateUnit: 'per_day' },
                    { resourceType: 'drone', itemName: 'DJI Mavic 3 Pro Cine + Pilot', quantity: 1, agreedRate: 12000, rateUnit: 'per_day' },
                ],
            };

            expect(request.status).toBe('pending');
            expect(request.items).toHaveLength(4);
            expect(request.pendingAmount).toBe(45000.00);
            expect(request.paymentStatus).toBe('unpaid');
        });
    });

    describe('3. Request Approval Lifecycle & State Transitions', () => {
        it('allows fulfilling partner studio to accept or reject with decision notes', () => {
            let request = {
                id: 'req_001',
                requestingStudioId: studioAlpha,
                partnerStudioId: studioBeta,
                status: 'pending',
                decisionDate: null,
                decisionNotes: null,
            };

            function processApproval(requestItem, actingStudioId, newStatus, notes) {
                if (actingStudioId !== requestItem.partnerStudioId) {
                    throw new Error('Only the partner studio can accept or reject requests');
                }
                if (!['accepted', 'rejected'].includes(newStatus)) {
                    throw new Error('Invalid status transition');
                }
                return {
                    ...requestItem,
                    status: newStatus,
                    decisionDate: new Date(),
                    decisionNotes: notes,
                };
            }

            // Alpha tries to accept its own outgoing request -> fails
            expect(() => processApproval(request, studioAlpha, 'accepted', 'Self approval'))
                .toThrow('Only the partner studio can accept or reject requests');

            // Beta accepts the request
            request = processApproval(request, studioBeta, 'accepted', 'Crew and FX3 kit confirmed available for Jodhpur shoot.');
            expect(request.status).toBe('accepted');
            expect(request.decisionNotes).toContain('Crew and FX3 kit confirmed');
            expect(request.decisionDate).toBeInstanceOf(Date);
        });

        it('transitions through in_progress to completed', () => {
            let request = {
                id: 'req_001',
                status: 'accepted',
            };

            function updateLifecycle(requestItem, targetStatus) {
                const validTransitions = {
                    pending: ['accepted', 'rejected', 'cancelled'],
                    accepted: ['in_progress', 'cancelled'],
                    in_progress: ['completed', 'cancelled'],
                    completed: [],
                    rejected: [],
                    cancelled: [],
                };

                if (!validTransitions[requestItem.status]?.includes(targetStatus)) {
                    throw new Error(`Invalid transition from ${requestItem.status} to ${targetStatus}`);
                }
                return { ...requestItem, status: targetStatus };
            }

            request = updateLifecycle(request, 'in_progress');
            expect(request.status).toBe('in_progress');

            request = updateLifecycle(request, 'completed');
            expect(request.status).toBe('completed');
        });
    });

    describe('4. Resource Allocation & Double-Booking Prevention', () => {
        const bookedCrew = [
            {
                staffId: 'stf_01',
                staffName: 'Vikram Sharma (Lead Drone Pilot)',
                assignedShoot: 'Internal Bangalore Fashion Week',
                start: new Date('2026-11-20T09:00:00Z'),
                end: new Date('2026-11-21T18:00:00Z'),
            },
        ];

        const bookedEquipment = [
            {
                assetId: 'ast_fx3',
                assetCode: 'CAM-004',
                model: 'Sony FX3',
                assignedShoot: 'Corporate Gala Shoot',
                start: new Date('2026-11-21T14:00:00Z'),
                end: new Date('2026-11-22T23:00:00Z'),
            },
        ];

        function checkDoubleBooking(resourceId, type, requestedStart, requestedEnd) {
            if (type === 'staff') {
                const conflict = bookedCrew.find(b =>
                    b.staffId === resourceId &&
                    b.start <= requestedEnd &&
                    b.end >= requestedStart
                );
                if (conflict) {
                    return { hasConflict: true, reason: `Staff ${conflict.staffName} is already assigned to "${conflict.assignedShoot}"` };
                }
            } else if (type === 'equipment') {
                const conflict = bookedEquipment.find(b =>
                    b.assetId === resourceId &&
                    b.start <= requestedEnd &&
                    b.end >= requestedStart
                );
                if (conflict) {
                    return { hasConflict: true, reason: `Equipment ${conflict.model} (${conflict.assetCode}) is already reserved for "${conflict.assignedShoot}"` };
                }
            }
            return { hasConflict: false };
        }

        it('detects overlapping dates and prevents double-booking of staff', () => {
            const conflict = checkDoubleBooking(
                'stf_01',
                'staff',
                new Date('2026-11-20T08:00:00Z'),
                new Date('2026-11-22T20:00:00Z')
            );
            expect(conflict.hasConflict).toBe(true);
            expect(conflict.reason).toContain('Lead Drone Pilot');
        });

        it('detects overlapping dates and prevents double-booking of equipment', () => {
            const conflict = checkDoubleBooking(
                'ast_fx3',
                'equipment',
                new Date('2026-11-20T08:00:00Z'),
                new Date('2026-11-22T20:00:00Z')
            );
            expect(conflict.hasConflict).toBe(true);
            expect(conflict.reason).toContain('Sony FX3');
        });

        it('permits allocation when date ranges do not overlap', () => {
            const freeStaff = checkDoubleBooking(
                'stf_01',
                'staff',
                new Date('2026-11-25T08:00:00Z'),
                new Date('2026-11-26T20:00:00Z')
            );
            expect(freeStaff.hasConflict).toBe(false);

            const freeGear = checkDoubleBooking(
                'ast_fx3',
                'equipment',
                new Date('2026-11-25T08:00:00Z'),
                new Date('2026-11-26T20:00:00Z')
            );
            expect(freeGear.hasConflict).toBe(false);
        });

        it('tracks resource handover condition and updates asset condition on damaged return', () => {
            const allocation = {
                id: 'alloc_001',
                assetId: 'ast_lens_70200',
                handoverCondition: 'excellent',
                handoverAt: new Date('2026-11-20T07:00:00Z'),
                status: 'handed_over',
                returnCondition: null,
                returnAt: null,
                conditionNotes: null,
            };

            expect(allocation.status).toBe('handed_over');
            expect(allocation.handoverCondition).toBe('excellent');

            // Return with damage
            function recordReturn(alloc, returnCondition, notes) {
                return {
                    ...alloc,
                    returnCondition,
                    returnAt: new Date(),
                    conditionNotes: notes,
                    status: returnCondition === 'damaged' ? 'damaged' : 'returned',
                };
            }

            const returned = recordReturn(allocation, 'damaged', 'Front element scratched during sandy outdoor reception.');
            expect(returned.status).toBe('damaged');
            expect(returned.returnCondition).toBe('damaged');
            expect(returned.conditionNotes).toContain('scratched');
        });
    });

    describe('5. Shared Resource Charges & Payment Ledger Invariants', () => {
        it('tracks advance and final payments, calculating pending balances accurately', () => {
            const totalAmount = 50000.00;
            const payments = [];

            function applyPayment(amount, type, method, ref) {
                payments.push({ id: `pay_${payments.length + 1}`, amount, type, method, ref, date: new Date() });
                const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
                const advancePaid = payments.filter(p => p.type === 'advance').reduce((sum, p) => sum + p.amount, 0);
                const pending = Math.max(0, totalAmount - totalPaid);
                const paymentStatus = totalPaid >= totalAmount ? 'paid' : (totalPaid > 0 ? 'partially_paid' : 'unpaid');

                return { totalPaid, advancePaid, pending, paymentStatus };
            }

            // Step 1: 50% Advance paid via Bank Transfer
            const step1 = applyPayment(25000.00, 'advance', 'bank_transfer', 'NEFT-8839210');
            expect(step1.advancePaid).toBe(25000.00);
            expect(step1.pending).toBe(25000.00);
            expect(step1.paymentStatus).toBe('partially_paid');

            // Step 2: Final settlement via UPI
            const step2 = applyPayment(25000.00, 'final_settlement', 'upi', 'UPI/382910481029');
            expect(step2.totalPaid).toBe(50000.00);
            expect(step2.pending).toBe(0.00);
            expect(step2.paymentStatus).toBe('paid');
        });
    });

    describe('6. Data Privacy & Isolation Invariants', () => {
        it('sanitizes project data so fulfilling partner cannot access client personal info', () => {
            const fullInternalProject = {
                id: 'proj_alpha_99',
                studioId: studioAlpha,
                name: 'Kashyap-Singhania Wedding',
                client: {
                    fullName: 'Rajesh Singhania',
                    phone: '+91 9988776655',
                    email: 'rajesh.singhania@privatecorp.com',
                    homeAddress: 'Villa 14, Palm Meadows, Bangalore',
                },
                financialSummary: {
                    agreedContractValue: 850000.00,
                    receivedPayments: 500000.00,
                },
                shootDates: '2026-11-20 to 2026-11-22',
                location: 'Umaid Bhawan Palace, Jodhpur',
            };

            function sanitizeForPartner(project, requestingStudioId, currentViewerStudioId) {
                if (currentViewerStudioId === requestingStudioId) {
                    return project; // Requesting studio sees everything
                }
                // Partner studio only gets shoot logistical context
                return {
                    id: project.id,
                    name: project.name,
                    shootDates: project.shootDates,
                    location: project.location,
                };
            }

            const partnerView = sanitizeForPartner(fullInternalProject, studioAlpha, studioBeta);
            expect(partnerView.client).toBeUndefined();
            expect(partnerView.financialSummary).toBeUndefined();
            expect(partnerView.name).toBe('Kashyap-Singhania Wedding');
            expect(partnerView.location).toBe('Umaid Bhawan Palace, Jodhpur');
        });
    });
});

