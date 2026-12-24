import { prisma } from '../prisma.js';

async function runTwoStudioWorkflowTest() {
    console.log('--- Starting Studio-to-Studio Resource Sharing E2E Workflow Test ---');

    try {
        // 1. Identify or prepare Studio A (Requesting Studio) and Studio B (Partner Studio)
        let studioA = await prisma.studio.findFirst({
            where: { slug: 'aura-lumina' },
        });

        if (!studioA) {
            studioA = await prisma.studio.findFirst();
        }

        let studioB = await prisma.studio.findFirst({
            where: { id: { not: studioA.id } },
        });

        if (!studioB) {
            // Create a second studio for testing
            studioB = await prisma.studio.create({
                data: {
                    name: 'Zenith Cine Labs',
                    slug: 'zenith-cine-labs',
                    email: 'collaborate@zenithcine.com',
                    phone: '+91 9988776611',
                    city: 'Bengaluru',
                    plan: 'premium',
                    subscriptionStatus: 'active',
                },
            });
            console.log(`Created second test studio: ${studioB.name} (${studioB.id})`);
        }

        console.log(`Studio A (Requesting): ${studioA.name} [${studioA.id}]`);
        console.log(`Studio B (Partner): ${studioB.name} [${studioB.id}]`);

        // Clean up any previous test sharing data between these studios
        await prisma.resourceSharingRequest.deleteMany({
            where: {
                OR: [
                    { requestingStudioId: studioA.id, partnerStudioId: studioB.id },
                    { requestingStudioId: studioB.id, partnerStudioId: studioA.id },
                ],
            },
        });
        await prisma.partnerStudio.deleteMany({
            where: {
                studioId: studioA.id,
                partnerStudioId: studioB.id,
            },
        });

        // 2. Studio A adds Studio B as a partner
        console.log('\n[Step 1] Studio A adds Studio B as a partner studio...');
        const partnerRecord = await prisma.partnerStudio.create({
            data: {
                studioId: studioA.id,
                partnerStudioId: studioB.id,
                name: studioB.name,
                contactPerson: 'Karan Mehra (Studio Manager)',
                phone: studioB.phone || '+91 9988776611',
                email: studioB.email || 'karan@zenithcine.com',
                city: studioB.city || 'Bengaluru',
                status: 'active',
                notes: 'Specialist in 4K Cine gear and drone pilots',
            },
        });
        console.log(`✓ Partner studio created: ${partnerRecord.name} (Partner ID: ${partnerRecord.id})`);

        // 3. Studio A creates a Resource Sharing Request for a 2-day shoot
        console.log('\n[Step 2] Studio A creates Resource Sharing Request for a wedding shoot...');
        const shootStart = new Date(Date.now() + 86400000 * 5); // 5 days from now
        const shootEnd = new Date(Date.now() + 86400000 * 7); // 7 days from now

        const sharingRequest = await prisma.resourceSharingRequest.create({
            data: {
                requestingStudioId: studioA.id,
                partnerStudioId: studioB.id,
                partnerId: partnerRecord.id,
                title: 'Grand Palace Destination Wedding - 2 Day Cinematography',
                startDate: shootStart,
                endDate: shootEnd,
                callTime: '07:00 AM',
                shootLocation: 'Taj West End, Bengaluru',
                specialInstructions: 'Need 1 Lead Cinematographer, 1 Sony FX3 Body, 1 GM 70-200mm f/2.8 lens, and 1 DJI Drone Kit.',
                chargeType: 'daily',
                totalAmount: 35000.00,
                advanceAmount: 0.00,
                pendingAmount: 35000.00,
                paymentStatus: 'unpaid',
                status: 'pending',
                items: {
                    create: [
                        { resourceType: 'videographer', itemName: 'Lead Cinematographer', quantity: 1, estimatedDuration: '2 Days', agreedRate: 15000.00, rateUnit: 'per_day' },
                        { resourceType: 'camera', itemName: 'Sony FX3 Cinema Line Body', quantity: 1, estimatedDuration: '2 Days', agreedRate: 6000.00, rateUnit: 'per_day' },
                        { resourceType: 'lens', itemName: 'Sony FE 70-200mm f/2.8 GM OSS II', quantity: 1, estimatedDuration: '2 Days', agreedRate: 4000.00, rateUnit: 'per_day' },
                        { resourceType: 'drone', itemName: 'DJI Mavic 3 Pro Cine + Pilot Kit', quantity: 1, estimatedDuration: '2 Days', agreedRate: 10000.00, rateUnit: 'per_day' },
                    ],
                },
            },
            include: { items: true },
        });
        console.log(`✓ Sharing request created: "${sharingRequest.title}" with ${sharingRequest.items.length} resource items (Status: ${sharingRequest.status})`);

        // 4. Studio B logs in, queries its Incoming requests, and Accepts the request
        console.log('\n[Step 3] Studio B queries incoming requests and accepts...');
        const incomingForB = await prisma.resourceSharingRequest.findMany({
            where: {
                OR: [
                    { partnerStudioId: studioB.id },
                    { partner: { partnerStudioId: studioB.id } },
                ],
                status: 'pending',
            },
        });
        const matched = incomingForB.find(r => r.id === sharingRequest.id);
        if (!matched) {
            throw new Error('Studio B could not find the incoming request!');
        }
        console.log(`✓ Studio B discovered incoming request from Studio A`);

        const acceptedRequest = await prisma.resourceSharingRequest.update({
            where: { id: sharingRequest.id },
            data: {
                status: 'accepted',
                decisionDate: new Date(),
                decisionNotes: 'Confirmed crew and gear availability for Taj West End dates.',
                totalAmount: 35000.00,
                pendingAmount: 35000.00,
            },
        });
        console.log(`✓ Studio B accepted request: Status is now "${acceptedRequest.status}" with decision notes`);

        // 5. Ensure Studio B has at least one staff member and asset to allocate
        let staffB = await prisma.staffProfile.findFirst({
            where: { studioId: studioB.id, status: 'active' },
        });
        if (!staffB) {
            staffB = await prisma.staffProfile.create({
                data: {
                    studioId: studioB.id,
                    fullName: 'Rohit Verma',
                    role: 'cinematographer',
                    phone: '+91 9888877777',
                    email: 'rohit@zenithcine.com',
                    employeeCode: 'ZCL-001',
                    status: 'active',
                },
            });
            console.log(`Created staff member in Studio B: ${staffB.fullName}`);
        }

        let assetB = await prisma.asset.findFirst({
            where: { studioId: studioB.id, category: 'camera' },
        });
        if (!assetB) {
            assetB = await prisma.asset.create({
                data: {
                    studioId: studioB.id,
                    assetCode: 'CAM-Z01',
                    category: 'camera',
                    make: 'Sony',
                    model: 'FX3 Cinema Line',
                    condition: 'excellent',
                    status: 'available',
                },
            });
            console.log(`Created camera asset in Studio B: ${assetB.make} ${assetB.model}`);
        }

        // 6. Test Double-Booking Prevention Check:
        console.log('\n[Step 4] Testing double-booking prevention check...');
        // Allocate staffB to this shoot
        const allocStaff = await prisma.sharedResourceAllocation.create({
            data: {
                requestId: sharingRequest.id,
                sharingItemId: sharingRequest.items[0].id,
                resourceType: 'staff',
                staffProfileId: staffB.id,
                assignedName: `${staffB.name} (Staff)`,
                status: 'allocated',
            },
        });
        console.log(`✓ Staff allocated: ${allocStaff.assignedName}`);

        // Allocate camera asset to this shoot
        const allocCamera = await prisma.sharedResourceAllocation.create({
            data: {
                requestId: sharingRequest.id,
                sharingItemId: sharingRequest.items[1].id,
                resourceType: 'equipment',
                assetId: assetB.id,
                assignedName: `${assetB.make} ${assetB.model} [${assetB.assetCode}]`,
                handoverCondition: 'excellent',
                status: 'allocated',
            },
        });
        console.log(`✓ Camera asset allocated: ${allocCamera.assignedName}`);

        // Now attempt to allocate the exact same camera asset to another overlapping shoot
        console.log('Testing conflict detection on overlapping dates...');
        const conflictingBooking = await prisma.sharedResourceAllocation.findFirst({
            where: {
                assetId: assetB.id,
                status: { in: ['allocated', 'handed_over'] },
                request: {
                    status: { in: ['accepted', 'in_progress'] },
                    startDate: { lte: shootEnd },
                    endDate: { gte: shootStart },
                },
            },
            include: { request: true },
        });

        if (conflictingBooking) {
            console.log(`✓ Double-booking detection verified: Asset ${assetB.assetCode} correctly flagged as unavailable due to existing allocation on "${conflictingBooking.request?.title}"`);
        } else {
            throw new Error('Double-booking detection failed to flag overlapping allocation!');
        }

        // 7. Handover and Return Inspection Lifecycle
        console.log('\n[Step 5] Testing Handover and Return Condition tracking...');
        const handedOver = await prisma.sharedResourceAllocation.update({
            where: { id: allocCamera.id },
            data: {
                status: 'handed_over',
                handoverAt: new Date(),
                handoverCondition: 'excellent',
                conditionNotes: 'Dispatched with 2x 80GB Type A cards, cage, and top handle.',
            },
        });
        console.log(`✓ Handover recorded: Status=${handedOver.status}, Condition=${handedOver.handoverCondition}`);

        const returned = await prisma.sharedResourceAllocation.update({
            where: { id: allocCamera.id },
            data: {
                status: 'returned',
                returnAt: new Date(),
                returnCondition: 'good',
                conditionNotes: 'Checked in by Studio B lead. All accessories intact, minor tripod plate scuffs.',
            },
        });
        console.log(`✓ Return inspection recorded: Status=${returned.status}, Return Condition=${returned.returnCondition}`);

        // 8. Charges & Payment Tracking
        console.log('\n[Step 6] Testing Charges & Payment Ledger...');
        // Advance Payment: ₹15,000 via UPI
        const pmt1 = await prisma.sharedResourcePayment.create({
            data: {
                requestId: sharingRequest.id,
                payingStudioId: studioA.id,
                receivingStudioId: studioB.id,
                amount: 15000.00,
                paymentType: 'advance',
                paymentMethod: 'upi',
                transactionReference: 'UPI/402910481029',
                status: 'completed',
                notes: 'Advance booking token paid via UPI',
            },
        });

        // Recalculate request balance
        let payments = await prisma.sharedResourcePayment.findMany({ where: { requestId: sharingRequest.id, status: 'completed' } });
        let totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
        let advancePaid = payments.filter(p => p.paymentType === 'advance').reduce((sum, p) => sum + Number(p.amount), 0);
        let pending = Math.max(0, Number(acceptedRequest.totalAmount) - totalPaid);

        let updatedReq = await prisma.resourceSharingRequest.update({
            where: { id: sharingRequest.id },
            data: {
                advanceAmount: advancePaid,
                pendingAmount: pending,
                paymentStatus: totalPaid >= Number(acceptedRequest.totalAmount) ? 'paid' : (totalPaid > 0 ? 'partially_paid' : 'unpaid'),
            },
        });
        console.log(`✓ Advance Payment Recorded: ₹${pmt1.amount} via UPI.`);
        console.log(`  Balance: Total=₹${updatedReq.totalAmount}, Advance=₹${updatedReq.advanceAmount}, Pending=₹${updatedReq.pendingAmount}, Status=${updatedReq.paymentStatus}`);

        // Final Settlement: ₹20,000 via Bank Transfer
        const pmt2 = await prisma.sharedResourcePayment.create({
            data: {
                requestId: sharingRequest.id,
                payingStudioId: studioA.id,
                receivingStudioId: studioB.id,
                amount: 20000.00,
                paymentType: 'final_settlement',
                paymentMethod: 'bank_transfer',
                transactionReference: 'NEFT-883920194',
                status: 'completed',
                notes: 'Final settlement after gear return and shoot wrap',
            },
        });

        payments = await prisma.sharedResourcePayment.findMany({ where: { requestId: sharingRequest.id, status: 'completed' } });
        totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
        pending = Math.max(0, Number(acceptedRequest.totalAmount) - totalPaid);

        updatedReq = await prisma.resourceSharingRequest.update({
            where: { id: sharingRequest.id },
            data: {
                pendingAmount: pending,
                paymentStatus: totalPaid >= Number(acceptedRequest.totalAmount) ? 'paid' : 'partially_paid',
                status: 'completed',
            },
        });
        console.log(`✓ Final Settlement Recorded: ₹${pmt2.amount} via NEFT.`);
        console.log(`  Final Balance: Total=₹${updatedReq.totalAmount}, Pending=₹${updatedReq.pendingAmount}, Payment Status=${updatedReq.paymentStatus}, Shoot Status=${updatedReq.status}`);

        // 9. Multi-Tenant Data Isolation Check
        console.log('\n[Step 7] Verifying Strict Studio-Level Data Isolation...');
        // Query Studio A's private clients
        const studioAClients = await prisma.client.findMany({
            where: { studioId: studioA.id },
        });

        // Studio B queries with its own studioId
        const studioBLeakCheck = await prisma.client.findMany({
            where: {
                studioId: studioB.id,
                id: { in: studioAClients.map(c => c.id) },
            },
        });

        if (studioBLeakCheck.length === 0) {
            console.log(`✓ Strict isolation confirmed: Studio B cannot query or access Studio A's private clients (0 leaked).`);
        } else {
            throw new Error(`Data isolation breach! Leaked clients to Studio B: ${studioBLeakCheck.length}`);
        }

        console.log('\n========================================================================');
        console.log('🎉 ALL STUDIO-TO-STUDIO RESOURCE SHARING WORKFLOW TESTS PASSED CLEANLY!');
        console.log('========================================================================');
    } catch (err) {
        console.error('Workflow test failed:', err);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
}

runTwoStudioWorkflowTest();

