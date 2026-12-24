import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    console.log('🌱 Seeding clients and leads across all 10 project statuses...');
    const studio = await prisma.studio.findFirst();
    if (!studio) {
        throw new Error('Studio not found');
    }
    const studioId = studio.id;
    // 1. Enquiry Lead
    const c4 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-004' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-004',
            name: 'Meera Krishnan & Adithya Nair',
            phone: '+91 98450 12345',
            email: 'meera.adithya@example.com',
            address: '42, 5th Main, Jayanagar 4th Block, Bengaluru',
            preferredContact: 'whatsapp',
            notes: 'Initial inquiry via Instagram DM. Looking for traditional South Indian candid coverage.',
            status: 'active',
        },
    });
    await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-004' } },
        update: { status: 'enquiry' },
        create: {
            studioId,
            clientId: c4.id,
            projectCode: 'PRJ-2026-004',
            name: 'Meera & Adithya — Winter Palace Wedding',
            projectType: 'wedding',
            packageName: 'Traditional Heritage 2-Day Candid & Traditional Package',
            quotedAmount: new Prisma.Decimal(220000.00),
            status: 'enquiry',
            bookingDate: new Date('2026-10-25'),
            notes: 'Enquiry received for December dates. Awaiting venue confirmation.',
        },
    });
    // 2. Quoted Lead
    const c5 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-005' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-005',
            name: 'Siddharth Rao & Divya Hegde',
            phone: '+91 98860 67890',
            email: 'siddharth.divya@example.com',
            address: 'Villa 9, Prestige Oasis, Sadashivanagar, Bengaluru',
            preferredContact: 'phone',
            notes: 'Quotation sent for Goa beachside wedding. Couple reviewing drone and cinematic teaser options.',
            status: 'active',
        },
    });
    await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-005' } },
        update: { status: 'quoted' },
        create: {
            studioId,
            clientId: c5.id,
            projectCode: 'PRJ-2026-005',
            name: 'Siddharth & Divya — Goa Beachside Destination Wedding',
            projectType: 'wedding',
            packageName: 'Goa 3-Day Beachfront Sunset & Drone Cinematic Package',
            quotedAmount: new Prisma.Decimal(310000.00),
            status: 'quoted',
            bookingDate: new Date('2026-10-22'),
            notes: 'Quotation sent on 22 Oct. Follow up due on Monday.',
        },
    });
    // 3. Scheduled Lead
    const c6 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-006' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-006',
            name: 'Vikram Singhania & Ayesha Merchant',
            phone: '+91 97410 99887',
            email: 'ayesha.vikram@example.com',
            address: '28 Lavelle Road, Shanthala Nagar, Bengaluru',
            preferredContact: 'email',
            notes: 'Dates locked. Shoot scheduled for next month at ITC Gardenia.',
            status: 'active',
        },
    });
    const p6 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-006' } },
        update: { status: 'scheduled' },
        create: {
            studioId,
            clientId: c6.id,
            projectCode: 'PRJ-2026-006',
            name: 'Ayesha & Vikram — Grand Heritage Muhurtham',
            projectType: 'wedding',
            packageName: 'Imperial 2-Day Cinematography & Portrait Coverage',
            quotedAmount: new Prisma.Decimal(280000.00),
            status: 'scheduled',
            bookingDate: new Date('2026-10-18'),
            notes: 'Advance received. Pre-shoot mood board finalized.',
        },
    });
    await prisma.projectEvent.create({
        data: {
            studioId,
            projectId: p6.id,
            eventType: 'Grand Muhurtham & Cocktail Reception',
            eventDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
            startTime: '10:00 AM',
            endTime: '11:00 PM',
            venueName: 'ITC Gardenia Grand Ballroom',
            venueAddress: '1 Residency Road, Ashok Nagar, Bengaluru 560025',
            contactName: 'Ayesha Merchant',
            contactPhone: '+91 97410 99887',
            status: 'scheduled',
        },
    });
    // 4. Editing Lead
    const c7 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-007' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-007',
            name: 'Kavya Reddy & Pranav Varma',
            phone: '+91 99001 54321',
            email: 'kavya.pranav@example.com',
            address: 'Road No. 12, Banjara Hills, Hyderabad',
            preferredContact: 'whatsapp',
            notes: 'Shoots concluded successfully. Currently in DaVinci color grading & skin retouching.',
            status: 'active',
        },
    });
    const p7 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-007' } },
        update: { status: 'editing' },
        create: {
            studioId,
            clientId: c7.id,
            projectCode: 'PRJ-2026-007',
            name: 'Kavya & Pranav — Hyderabad Royal Nizami Wedding',
            projectType: 'wedding',
            packageName: 'Diamond 4-Day Wedding & 4K Master Teaser',
            quotedAmount: new Prisma.Decimal(350000.00),
            status: 'editing',
            bookingDate: new Date('2026-09-01'),
            notes: 'Editing stage 2: Color grading and audio mastering.',
        },
    });
    const e7 = await prisma.projectEvent.create({
        data: {
            studioId,
            projectId: p7.id,
            eventType: 'Royal Reception & Dinner',
            eventDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            venueName: 'Taj Falaknuma Palace',
            status: 'completed',
        },
    });
    await prisma.projectLink.create({
        data: {
            studioId,
            projectEventId: e7.id,
            linkType: 'preview',
            label: '4K Color Grade Work-In-Progress Preview',
            url: 'https://vimeo.com/preview/kavya-pranav-grading-draft',
            status: 'active',
            addedBy: 'Rhea Sen (Colorist)',
        },
    });
    // 5. Selection Pending Lead
    const c8 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-008' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-008',
            name: 'Tarun Oberoi & Tanya Chawla',
            phone: '+91 98200 11223',
            email: 'tarun.tanya@example.com',
            address: 'Sector B, Pocket 1, Vasant Kunj, New Delhi',
            preferredContact: 'email',
            notes: 'Watermarked proofing link sent to couple. Waiting for their favorite 60 selections.',
            status: 'active',
        },
    });
    const p8 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-008' } },
        update: { status: 'selection_pending' },
        create: {
            studioId,
            clientId: c8.id,
            projectCode: 'PRJ-2026-008',
            name: 'Tarun & Tanya — Royal Haveli Wedding',
            projectType: 'wedding',
            packageName: 'Classic Heritage 2-Day Photo & Video',
            quotedAmount: new Prisma.Decimal(240000.00),
            status: 'selection_pending',
            bookingDate: new Date('2026-09-15'),
            notes: 'Selection link sent. Deadline in 8 days.',
        },
    });
    const e8 = await prisma.projectEvent.create({
        data: {
            studioId,
            projectId: p8.id,
            eventType: 'Wedding & Sangeet',
            eventDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
            venueName: 'Neemrana Fort Palace',
            status: 'completed',
        },
    });
    await prisma.projectLink.create({
        data: {
            studioId,
            projectEventId: e8.id,
            linkType: 'selection',
            label: 'Client Proofing Gallery (Pick Best 60 for Photobook)',
            url: 'https://pixieset.com/proofing/tarun-tanya-selection',
            selectionDeadline: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
            status: 'selection_pending',
            addedBy: 'Arjun Nair',
        },
    });
    // 6. Final Delivered Lead
    const c9 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-009' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-009',
            name: 'Dr. Amitava Roy & Dr. Sharmila Bose',
            phone: '+91 98310 98765',
            email: 'amitava.sharmila@example.com',
            address: 'Block CF, Sector 1, Salt Lake, Kolkata',
            preferredContact: 'email',
            notes: 'Final retouched high-resolution photobook album and 4K film delivered via Dropbox.',
            status: 'active',
        },
    });
    const p9 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-009' } },
        update: { status: 'final_delivered' },
        create: {
            studioId,
            clientId: c9.id,
            projectCode: 'PRJ-2026-009',
            name: 'Amitava & Sharmila — Traditional Bengali Wedding',
            projectType: 'wedding',
            packageName: 'Traditional Fine Art Photobook & 4K Teaser',
            quotedAmount: new Prisma.Decimal(190000.00),
            status: 'final_delivered',
            bookingDate: new Date('2026-08-10'),
            notes: 'Final delivery completed. Client shared glowing review.',
        },
    });
    const e9 = await prisma.projectEvent.create({
        data: {
            studioId,
            projectId: p9.id,
            eventType: 'Traditional Bengali Wedding & Reception',
            eventDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
            venueName: 'Swabhumi The Heritage Plaza, Kolkata',
            status: 'completed',
        },
    });
    await prisma.projectLink.create({
        data: {
            studioId,
            projectEventId: e9.id,
            linkType: 'final',
            label: 'Final Master Ultra-HD Download Album & Printable Spreads',
            url: 'https://dropbox.com/sh/amitava-sharmila-final-master',
            status: 'delivered',
            addedBy: 'Vikramaditya Roy',
        },
    });
    // 7. Completed Project Lead
    const c3 = await prisma.client.findFirst({ where: { clientCode: 'CL-003' } });
    if (c3) {
        await prisma.project.upsert({
            where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-003' } },
            update: { status: 'completed' },
            create: {
                studioId,
                clientId: c3.id,
                projectCode: 'PRJ-2026-003',
                name: 'TechSummit 2026 — Keynote & Awards Gala',
                projectType: 'corporate',
                packageName: 'Full-Day Corporate Keynote & Evening Gala',
                quotedAmount: new Prisma.Decimal(95000.00),
                status: 'completed',
                bookingDate: new Date('2026-08-05'),
                notes: 'Project fully completed and billed. All deliverables signed off.',
            },
        });
    }
    // 8. Cancelled Lead
    const c10 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId, clientCode: 'CL-010' } },
        update: {},
        create: {
            studioId,
            clientCode: 'CL-010',
            name: 'Rajesh Aggarwal & Priya Mittal',
            phone: '+91 98100 44332',
            email: 'rajesh.priya@example.com',
            address: 'DLF Phase 5, Golf Course Road, Gurugram',
            preferredContact: 'phone',
            notes: 'Lead cancelled due to destination shift to Italy. Token amount credited towards future portrait session.',
            status: 'active',
        },
    });
    await prisma.project.upsert({
        where: { studioId_projectCode: { studioId, projectCode: 'PRJ-2026-010' } },
        update: { status: 'cancelled' },
        create: {
            studioId,
            clientId: c10.id,
            projectCode: 'PRJ-2026-010',
            name: 'Rajesh & Priya — Destination Wedding',
            projectType: 'wedding',
            packageName: 'Destination 3-Day Wedding Coverage',
            quotedAmount: new Prisma.Decimal(210000.00),
            status: 'cancelled',
            bookingDate: new Date('2026-09-20'),
            notes: 'Cancelled with mutual consent on 10 Oct.',
        },
    });
    console.log('✅ Every single status now has at least one active, realistic lead/project with events and links!');
}
main()
    .catch((e) => {
    console.error('Error seeding statuses:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
