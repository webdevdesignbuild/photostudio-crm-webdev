import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
async function main() {
    console.log('🌱 Starting database seeding for Photography Studio CRM...');
    const passwordHash = await bcrypt.hash('Password@123', 10);
    // 1. Subscription Plans
    console.log('Creating configurable subscription plans (INR yearly/monthly)...');
    const premiumPlan = await prisma.subscriptionPlan.upsert({
        where: { id: 'plan-premium' },
        update: {
            name: 'Premium Studio',
            slug: 'premium',
            description: 'Full CRM operating system with 14-day free trial, unlimited photographers & crew, and unlimited shoots & clients.',
            price: new Prisma.Decimal(5000.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 999,
            maxProjects: 9999,
            maxStorageLinks: 9999,
            featuresJson: JSON.stringify([
                '14-Day Free Trial (Full Access, No Card Required)',
                'Unlimited Photographers & Team Members (No Limit)',
                'Unlimited Shoots & Client Projects (No Limit)',
                'Unlimited Client Gallery Delivery Links',
                'Multi-Event Wedding Shoot Coordination (Haldi, Sangeet, Wedding, Reception)',
                'Gear & Serialized Equipment Tracking',
                'Automated WhatsApp & Email Payment Reminders',
                'Client Photo Proofing & Selection Galleries',
                'Invoicing, GST Quotations & Financial Analytics',
                'Full Multi-Tenant Data Isolation & Security'
            ]),
            sortOrder: 1,
            isActive: true,
            isArchived: false,
        },
        create: {
            id: 'plan-premium',
            name: 'Premium Studio',
            slug: 'premium',
            description: 'Full CRM operating system with 14-day free trial, unlimited photographers & crew, and unlimited shoots & clients.',
            price: new Prisma.Decimal(5000.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 999,
            maxProjects: 9999,
            maxStorageLinks: 9999,
            featuresJson: JSON.stringify([
                '14-Day Free Trial (Full Access, No Card Required)',
                'Unlimited Photographers & Team Members (No Limit)',
                'Unlimited Shoots & Client Projects (No Limit)',
                'Unlimited Client Gallery Delivery Links',
                'Multi-Event Wedding Shoot Coordination (Haldi, Sangeet, Wedding, Reception)',
                'Gear & Serialized Equipment Tracking',
                'Automated WhatsApp & Email Payment Reminders',
                'Client Photo Proofing & Selection Galleries',
                'Invoicing, GST Quotations & Financial Analytics',
                'Full Multi-Tenant Data Isolation & Security'
            ]),
            sortOrder: 1,
            isActive: true,
            isArchived: false,
        },
    });
    const starterPlan = await prisma.subscriptionPlan.upsert({
        where: { id: 'plan-starter' },
        update: {
            slug: 'starter',
            description: 'Essential toolkit for boutique photography studios and solo creators',
            price: new Prisma.Decimal(19999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 3,
            maxProjects: 25,
            maxStorageLinks: 50,
            featuresJson: JSON.stringify(['Up to 3 Team Members', '25 Shoots & Projects', 'Client Gallery Link Delivery', 'Email Payment Reminders', 'Basic Reports & Invoicing']),
            sortOrder: 2,
            isActive: false,
        },
        create: {
            id: 'plan-starter',
            name: 'Starter Studio',
            slug: 'starter',
            description: 'Essential toolkit for boutique photography studios and solo creators',
            price: new Prisma.Decimal(19999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 3,
            maxProjects: 25,
            maxStorageLinks: 50,
            featuresJson: JSON.stringify(['Up to 3 Team Members', '25 Shoots & Projects', 'Client Gallery Link Delivery', 'Email Payment Reminders', 'Basic Reports & Invoicing']),
            sortOrder: 2,
            isActive: false,
        },
    });
    const proPlan = await prisma.subscriptionPlan.upsert({
        where: { id: 'plan-pro' },
        update: {
            slug: 'pro',
            description: 'Complete operating system for growing wedding & commercial studios',
            price: new Prisma.Decimal(49999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 10,
            maxProjects: 150,
            maxStorageLinks: 500,
            featuresJson: JSON.stringify(['Up to 10 Team Members', '150 Shoots & Projects', 'Asset & Gear Tracking', 'Multi-Event Shoots (Haldi, Sangeet, Wedding)', 'Automated Payment Reminders', 'Client Galleries & Selections', 'Financial Analytics']),
            sortOrder: 3,
            isActive: false,
        },
        create: {
            id: 'plan-pro',
            name: 'Pro Studio',
            slug: 'pro',
            description: 'Complete operating system for growing wedding & commercial studios',
            price: new Prisma.Decimal(49999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 14,
            maxStaff: 10,
            maxProjects: 150,
            maxStorageLinks: 500,
            featuresJson: JSON.stringify(['Up to 10 Team Members', '150 Shoots & Projects', 'Asset & Gear Tracking', 'Multi-Event Shoots (Haldi, Sangeet, Wedding)', 'Automated Payment Reminders', 'Client Galleries & Selections', 'Financial Analytics']),
            sortOrder: 3,
            isActive: false,
        },
    });
    const enterprisePlan = await prisma.subscriptionPlan.upsert({
        where: { id: 'plan-enterprise' },
        update: {
            slug: 'enterprise',
            description: 'Unlimited capacity, customized terms, dedicated account manager',
            price: new Prisma.Decimal(99999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 30,
            maxStaff: 999,
            maxProjects: 9999,
            maxStorageLinks: 9999,
            featuresJson: JSON.stringify(['Unlimited Crew & Photographers', 'Unlimited Projects & Events', 'Full Asset & Serial Tracking', 'Custom Domain & Branding', 'Priority Phone Support', 'Advanced Financial Reporting']),
            sortOrder: 4,
            isActive: false,
        },
        create: {
            id: 'plan-enterprise',
            name: 'Enterprise Agency',
            slug: 'enterprise',
            description: 'Unlimited capacity, customized terms, dedicated account manager',
            price: new Prisma.Decimal(99999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            trialDays: 30,
            maxStaff: 999,
            maxProjects: 9999,
            maxStorageLinks: 9999,
            featuresJson: JSON.stringify(['Unlimited Crew & Photographers', 'Unlimited Projects & Events', 'Full Asset & Serial Tracking', 'Custom Domain & Branding', 'Priority Phone Support', 'Advanced Financial Reporting']),
            sortOrder: 4,
            isActive: false,
        },
    });

    // Seed Platform Settings
    console.log('Seeding Platform Settings...');
    const defaultSettings = [
        { key: 'publicRegistrationEnabled', value: true, desc: 'Allow studios to self-register via public pricing page' },
        { key: 'defaultTrialDays', value: 14, desc: 'Default free trial duration in days' },
        { key: 'gracePeriodDays', value: 7, desc: 'Grace period days before blocking operations after expiration' },
        { key: 'defaultCurrency', value: 'INR', desc: 'Default platform currency code' },
        { key: 'paymentInstructions', value: { upiId: 'photostudio@icici', bankName: 'HDFC Bank Ltd', accountNumber: '50200088991122', ifsc: 'HDFC0000123', accountHolder: 'PhotoStudio OS Technologies Pvt Ltd' }, desc: 'Instructions for manual subscription bank/UPI payments' },
        { key: 'supportEmail', value: 'support@photostudio.io', desc: 'Platform support contact email' },
    ];
    for (const setting of defaultSettings) {
        await prisma.platformSetting.upsert({
            where: { settingKey: setting.key },
            update: { settingValueJson: JSON.stringify(setting.value), description: setting.desc },
            create: { settingKey: setting.key, settingValueJson: JSON.stringify(setting.value), description: setting.desc },
        });
    }

    // 2. SaaS Super Admin User
    console.log('Creating SaaS Platform Admin...');
    const superAdmin = await prisma.user.upsert({
        where: { email: 'admin@photostudiocrm.com' },
        update: {},
        create: {
            name: 'SaaS Platform Admin',
            email: 'admin@photostudiocrm.com',
            passwordHash,
            systemRole: 'saas_admin',
            status: 'active',
        },
    });

    // 3. Demo Studio 1: Aura Lumina Studios
    console.log('Creating Demo Studio: Aura Lumina Studios...');
    const studio1 = await prisma.studio.upsert({
        where: { slug: 'aura-lumina' },
        update: {},
        create: {
            id: 'studio-aura-lumina',
            name: 'Aura Lumina Studios',
            slug: 'aura-lumina',
            email: 'hello@auralumina.com',
            phone: '+91 98765 43210',
            address: '104 Art District, Indiranagar, Bengaluru, Karnataka 560038',
            city: 'Bengaluru',
            timezone: 'Asia/Kolkata',
            status: 'active',
        },
    });

    // Attach subscription with price snapshot & renewal dates
    const sub1 = await prisma.subscription.upsert({
        where: { id: 'sub-aura-lumina' },
        update: {
            priceSnapshot: new Prisma.Decimal(49999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            status: 'active',
            nextRenewalDate: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000),
            startsAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            endsAt: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000),
        },
        create: {
            id: 'sub-aura-lumina',
            studioId: studio1.id,
            planId: proPlan.id,
            status: 'active',
            startsAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            endsAt: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000),
            nextRenewalDate: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000),
            priceSnapshot: new Prisma.Decimal(49999.00),
            currency: 'INR',
            billingInterval: 'yearly',
            autoRenew: true,
        },
    });

    // Seed Subscription Invoice
    const subInvoice1 = await prisma.subscriptionInvoice.upsert({
        where: { invoiceNumber: 'SUB-INV-2026-0001' },
        update: {},
        create: {
            id: 'sub-inv-001',
            subscriptionId: sub1.id,
            studioId: studio1.id,
            planId: proPlan.id,
            invoiceNumber: 'SUB-INV-2026-0001',
            amount: new Prisma.Decimal(49999.00),
            currency: 'INR',
            status: 'paid',
            issueDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            dueDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            paidAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            notes: 'Yearly Pro Studio subscription for Aura Lumina Studios',
        },
    });

    // Seed Subscription Payment
    await prisma.subscriptionPayment.upsert({
        where: { id: 'sub-pay-001' },
        update: {},
        create: {
            id: 'sub-pay-001',
            subscriptionId: sub1.id,
            subscriptionInvoiceId: subInvoice1.id,
            studioId: studio1.id,
            amount: new Prisma.Decimal(49999.00),
            currency: 'INR',
            provider: 'manual',
            paymentMethod: 'bank_transfer',
            providerReference: 'IMPS-HDFC-9918237',
            status: 'verified',
            paymentDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            paidAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            recordedByUserId: superAdmin.id,
            verifiedByUserId: superAdmin.id,
            verifiedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            notes: 'Verified bank transfer received in HDFC current account',
        },
    });

    // Seed Subscription Event
    await prisma.subscriptionEvent.create({
        data: {
            studioId: studio1.id,
            subscriptionId: sub1.id,
            actorUserId: superAdmin.id,
            eventType: 'CREATED',
            reason: 'Studio onboarded with Pro Studio Yearly subscription',
            afterJson: JSON.stringify({ plan: 'Pro Studio', billingInterval: 'yearly', price: 49999 }),
        },
    });
    // 4. Studio Users & Roles
    console.log('Creating Studio Users with RBAC roles...');
    const ownerUser = await prisma.user.upsert({
        where: { email: 'owner@auralumina.com' },
        update: {},
        create: {
            name: 'Vikramaditya Roy',
            email: 'owner@auralumina.com',
            passwordHash,
            systemRole: 'user',
            status: 'active',
        },
    });
    await prisma.studioUser.upsert({
        where: { studioId_userId: { studioId: studio1.id, userId: ownerUser.id } },
        update: { role: 'owner' },
        create: {
            studioId: studio1.id,
            userId: ownerUser.id,
            role: 'owner',
            status: 'active',
        },
    });
    const managerUser = await prisma.user.upsert({
        where: { email: 'manager@auralumina.com' },
        update: {},
        create: {
            name: 'Pooja Sharma',
            email: 'manager@auralumina.com',
            passwordHash,
            systemRole: 'user',
            status: 'active',
        },
    });
    await prisma.studioUser.upsert({
        where: { studioId_userId: { studioId: studio1.id, userId: managerUser.id } },
        update: { role: 'manager' },
        create: {
            studioId: studio1.id,
            userId: managerUser.id,
            role: 'manager',
            status: 'active',
        },
    });
    const photoUser = await prisma.user.upsert({
        where: { email: 'photo@auralumina.com' },
        update: {},
        create: {
            name: 'Arjun Nair',
            email: 'photo@auralumina.com',
            passwordHash,
            systemRole: 'user',
            status: 'active',
        },
    });
    await prisma.studioUser.upsert({
        where: { studioId_userId: { studioId: studio1.id, userId: photoUser.id } },
        update: { role: 'photographer' },
        create: {
            studioId: studio1.id,
            userId: photoUser.id,
            role: 'photographer',
            status: 'active',
        },
    });
    const editorUser = await prisma.user.upsert({
        where: { email: 'editor@auralumina.com' },
        update: {},
        create: {
            name: 'Rhea Sen',
            email: 'editor@auralumina.com',
            passwordHash,
            systemRole: 'user',
            status: 'active',
        },
    });
    await prisma.studioUser.upsert({
        where: { studioId_userId: { studioId: studio1.id, userId: editorUser.id } },
        update: { role: 'editor' },
        create: {
            studioId: studio1.id,
            userId: editorUser.id,
            role: 'editor',
            status: 'active',
        },
    });
    // 5. Staff Profiles
    console.log('Creating Staff Profiles...');
    const staffArjun = await prisma.staffProfile.upsert({
        where: { id: 'staff-arjun' },
        update: {},
        create: {
            id: 'staff-arjun',
            studioId: studio1.id,
            userId: photoUser.id,
            employeeCode: 'EMP-001',
            name: 'Arjun Nair',
            phone: '+91 98888 11111',
            email: 'photo@auralumina.com',
            skills: 'Candid Wedding, Low-Light Portraits, Drone Cinematography',
            status: 'active',
            notes: 'Lead wedding shooter with 8+ years experience',
        },
    });
    const staffRhea = await prisma.staffProfile.upsert({
        where: { id: 'staff-rhea' },
        update: {},
        create: {
            id: 'staff-rhea',
            studioId: studio1.id,
            userId: editorUser.id,
            employeeCode: 'EMP-002',
            name: 'Rhea Sen',
            phone: '+91 98888 22222',
            email: 'editor@auralumina.com',
            skills: 'High-End Retouching, DaVinci Resolve Color Grading, Album Design',
            status: 'active',
            notes: 'Senior post-production artist',
        },
    });
    const staffKaran = await prisma.staffProfile.upsert({
        where: { id: 'staff-karan' },
        update: {},
        create: {
            id: 'staff-karan',
            studioId: studio1.id,
            employeeCode: 'EMP-003',
            name: 'Karan Patel',
            phone: '+91 98888 33333',
            email: 'karan.cinematography@example.com',
            skills: 'Ronin 4D Operator, Traditional Video, Gimbal Specialist',
            status: 'active',
            notes: 'Second shooter and gimbal expert',
        },
    });
    const staffSneha = await prisma.staffProfile.upsert({
        where: { id: 'staff-sneha' },
        update: {},
        create: {
            id: 'staff-sneha',
            studioId: studio1.id,
            employeeCode: 'EMP-004',
            name: 'Sneha Roy',
            phone: '+91 98888 44444',
            email: 'sneha.lighting@example.com',
            skills: 'Strobe Setup, Light Modifiers, Audio Sync',
            status: 'active',
            notes: 'Assistant & lighting tech',
        },
    });
    // 6. Assets / Equipment Register
    console.log('Registering studio assets...');
    const assetCam1 = await prisma.asset.upsert({
        where: { id: 'asset-cam-1' },
        update: {},
        create: {
            id: 'asset-cam-1',
            studioId: studio1.id,
            assetCode: 'CAM-01',
            category: 'camera',
            make: 'Sony',
            model: 'Alpha A7 IV Mirrorless',
            serialNumber: 'SN-SNY-882194',
            purchaseDate: new Date('2024-03-15'),
            purchaseCost: new Prisma.Decimal(225000.00),
            condition: 'excellent',
            status: 'available',
            location: 'Studio Locker A1',
            notes: 'Full frame 33MP hybrid camera body',
        },
    });
    const assetCam2 = await prisma.asset.upsert({
        where: { id: 'asset-cam-2' },
        update: {},
        create: {
            id: 'asset-cam-2',
            studioId: studio1.id,
            assetCode: 'CAM-02',
            category: 'camera',
            make: 'Canon',
            model: 'EOS R5 8K Full-Frame',
            serialNumber: 'SN-CAN-991205',
            purchaseDate: new Date('2024-06-20'),
            purchaseCost: new Prisma.Decimal(310000.00),
            condition: 'excellent',
            status: 'reserved',
            location: 'Studio Locker A2',
            notes: 'High-res primary wedding body',
        },
    });
    const assetLens1 = await prisma.asset.upsert({
        where: { id: 'asset-lens-1' },
        update: {},
        create: {
            id: 'asset-lens-1',
            studioId: studio1.id,
            assetCode: 'LENS-01',
            category: 'lens',
            make: 'Sony',
            model: 'FE 24-70mm f/2.8 GM II',
            serialNumber: 'SN-LNS-112341',
            purchaseDate: new Date('2024-04-10'),
            purchaseCost: new Prisma.Decimal(195000.00),
            condition: 'excellent',
            status: 'available',
            location: 'Lens Bag Alpha',
        },
    });
    const assetLens2 = await prisma.asset.upsert({
        where: { id: 'asset-lens-2' },
        update: {},
        create: {
            id: 'asset-lens-2',
            studioId: studio1.id,
            assetCode: 'LENS-02',
            category: 'lens',
            make: 'Canon',
            model: 'RF 85mm f/1.2L USM',
            serialNumber: 'SN-LNS-556782',
            purchaseDate: new Date('2024-07-01'),
            purchaseCost: new Prisma.Decimal(240000.00),
            condition: 'excellent',
            status: 'reserved',
            location: 'Lens Bag Beta',
        },
    });
    const assetLight1 = await prisma.asset.upsert({
        where: { id: 'asset-light-1' },
        update: {},
        create: {
            id: 'asset-light-1',
            studioId: studio1.id,
            assetCode: 'LIGHT-01',
            category: 'lighting',
            make: 'Godox',
            model: 'AD600Pro Outdoor Flash',
            serialNumber: 'SN-GDX-774419',
            purchaseDate: new Date('2024-01-12'),
            purchaseCost: new Prisma.Decimal(65000.00),
            condition: 'good',
            status: 'available',
            location: 'Lighting Rack 2',
        },
    });
    const assetDrone1 = await prisma.asset.upsert({
        where: { id: 'asset-drone-1' },
        update: {},
        create: {
            id: 'asset-drone-1',
            studioId: studio1.id,
            assetCode: 'DRONE-01',
            category: 'drone',
            make: 'DJI',
            model: 'Mavic 3 Cine 5.1K Apple ProRes',
            serialNumber: 'SN-DJI-441238',
            purchaseDate: new Date('2024-05-18'),
            purchaseCost: new Prisma.Decimal(360000.00),
            condition: 'good',
            status: 'maintenance',
            location: 'Repair Bench',
            maintenanceDueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            notes: 'Routine rotor motor inspection and calibration',
        },
    });
    // 7. Clients
    console.log('Creating Clients...');
    const client1 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId: studio1.id, clientCode: 'CL-001' } },
        update: {},
        create: {
            id: 'client-001',
            studioId: studio1.id,
            clientCode: 'CL-001',
            name: 'Ananya & Rahul',
            phone: '+91 99887 76655',
            email: 'ananya.rahul.wedding@example.com',
            address: 'Villa 14, Prestige Golfshire, Nandi Hills Road, Bengaluru',
            preferredContact: 'whatsapp',
            notes: 'Met at bridal expo. Looking for premium cinematic coverage and editorial photobook.',
            status: 'active',
        },
    });
    const client2 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId: studio1.id, clientCode: 'CL-002' } },
        update: {},
        create: {
            id: 'client-002',
            studioId: studio1.id,
            clientCode: 'CL-002',
            name: 'Rohan Malhotra & Simran Kapoor',
            phone: '+91 91234 56789',
            email: 'rohan.simran@example.com',
            address: 'Flat 402, Embassy Habitat, Palace Orchards, Bengaluru',
            preferredContact: 'phone',
            notes: 'Destination wedding in Udaipur. Requested drone coverage and candid pre-wedding.',
            status: 'active',
        },
    });
    const client3 = await prisma.client.upsert({
        where: { studioId_clientCode: { studioId: studio1.id, clientCode: 'CL-003' } },
        update: {},
        create: {
            id: 'client-003',
            studioId: studio1.id,
            clientCode: 'CL-003',
            name: 'TechSummit Global Corp',
            phone: '+91 98111 22334',
            email: 'events@techsummit.io',
            address: 'Tower 3, Global Tech Village, Mysore Road, Bengaluru',
            preferredContact: 'email',
            notes: 'Annual leadership conference and evening gala awards.',
            status: 'active',
        },
    });
    // 8. Projects and Shoots / Events
    console.log('Creating Projects and Shoot Events...');
    const project1 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId: studio1.id, projectCode: 'PRJ-2026-001' } },
        update: {},
        create: {
            id: 'project-001',
            studioId: studio1.id,
            clientId: client1.id,
            projectCode: 'PRJ-2026-001',
            name: 'Ananya & Rahul — The Royal Heritage Wedding',
            projectType: 'wedding',
            packageName: 'Royal Platinum 3-Day Wedding & Cinematic Package',
            quotedAmount: new Prisma.Decimal(250000.00),
            status: 'in_progress',
            bookingDate: new Date('2026-09-10'),
            notes: 'Full 3-event coverage: Pre-wedding portrait session, Sangeet & Cocktail, Grand Wedding Ceremony & Reception.',
        },
    });
    // Events for Project 1
    const event1 = await prisma.projectEvent.upsert({
        where: { id: 'event-001' },
        update: {},
        create: {
            id: 'event-001',
            studioId: studio1.id,
            projectId: project1.id,
            eventType: 'Pre-Wedding Shoot',
            eventDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
            startTime: '06:00 AM',
            endTime: '11:30 AM',
            venueName: 'Cubbon Park & Bangalore Palace Heritage Grounds',
            venueAddress: 'Kasturba Road, Bengaluru, Karnataka 560001',
            mapUrl: 'https://maps.google.com/?q=Cubbon+Park+Bangalore',
            contactName: 'Rahul (Groom)',
            contactPhone: '+91 99887 76655',
            status: 'completed',
            notes: 'Golden hour portraits and costume change at 8:30 AM.',
        },
    });
    // Project links for Event 1
    await prisma.projectLink.upsert({
        where: { id: 'link-raw-1' },
        update: {},
        create: {
            id: 'link-raw-1',
            studioId: studio1.id,
            projectEventId: event1.id,
            linkType: 'raw',
            label: 'RAW Uncompressed Photo Stash (680 Files)',
            url: 'https://cloud-storage.example.com/galleries/ananya-rahul/raw-session-01',
            status: 'active',
            addedBy: 'Arjun Nair',
        },
    });
    await prisma.projectLink.upsert({
        where: { id: 'link-sel-1' },
        update: {},
        create: {
            id: 'link-sel-1',
            studioId: studio1.id,
            projectEventId: event1.id,
            linkType: 'selection',
            label: 'Client Selection Gallery (Pick Best 60 for Retouching)',
            url: 'https://proofs.auralumina.com/client-review/ananya-rahul-prewed',
            selectionDeadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            status: 'selection_pending',
            addedBy: 'Rhea Sen',
        },
    });
    // Event 2 (Upcoming Sangeet)
    const event2 = await prisma.projectEvent.upsert({
        where: { id: 'event-002' },
        update: {},
        create: {
            id: 'event-002',
            studioId: studio1.id,
            projectId: project1.id,
            eventType: 'Sangeet & Cocktail Night',
            eventDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days in future
            startTime: '06:30 PM',
            endTime: '11:45 PM',
            venueName: 'The Leela Palace Grand Ballroom',
            venueAddress: 'Old Airport Road, Kodihalli, Bengaluru 560008',
            mapUrl: 'https://maps.google.com/?q=The+Leela+Palace+Bengaluru',
            contactName: 'Wedding Planner Tanya',
            contactPhone: '+91 97777 88888',
            status: 'scheduled',
            notes: 'Dance floor performances start at 8:00 PM sharp. High speed shutter needed.',
        },
    });
    // Event 3 (Upcoming Wedding & Reception)
    const event3 = await prisma.projectEvent.upsert({
        where: { id: 'event-003' },
        update: {},
        create: {
            id: 'event-003',
            studioId: studio1.id,
            projectId: project1.id,
            eventType: 'Grand Muhurtham & Reception',
            eventDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000), // 4 days in future
            startTime: '08:30 AM',
            endTime: '10:00 PM',
            venueName: 'Palace Grounds — Tripura Vasini Hall',
            venueAddress: 'Bellary Road, Sadashiva Nagar, Armane Nagar, Bengaluru 560006',
            contactName: 'Rahul & Family',
            contactPhone: '+91 99887 76655',
            status: 'scheduled',
            notes: 'Traditional rituals in the morning followed by 1,200 guest evening reception.',
        },
    });
    // Assign Team to Event 2
    await prisma.projectTeam.upsert({
        where: { projectEventId_staffProfileId: { projectEventId: event2.id, staffProfileId: staffArjun.id } },
        update: {},
        create: {
            studioId: studio1.id,
            projectEventId: event2.id,
            staffProfileId: staffArjun.id,
            role: 'lead_photographer',
            assignmentStatus: 'confirmed',
            notes: 'Primary candid and couple portrait duties',
        },
    });
    await prisma.projectTeam.upsert({
        where: { projectEventId_staffProfileId: { projectEventId: event2.id, staffProfileId: staffKaran.id } },
        update: {},
        create: {
            studioId: studio1.id,
            projectEventId: event2.id,
            staffProfileId: staffKaran.id,
            role: 'cinematographer',
            assignmentStatus: 'confirmed',
            notes: 'Gimbal 4K footage for wedding film teaser',
        },
    });
    // Assign Team to Event 3
    await prisma.projectTeam.upsert({
        where: { projectEventId_staffProfileId: { projectEventId: event3.id, staffProfileId: staffArjun.id } },
        update: {},
        create: {
            studioId: studio1.id,
            projectEventId: event3.id,
            staffProfileId: staffArjun.id,
            role: 'lead_photographer',
            assignmentStatus: 'confirmed',
        },
    });
    await prisma.projectTeam.upsert({
        where: { projectEventId_staffProfileId: { projectEventId: event3.id, staffProfileId: staffSneha.id } },
        update: {},
        create: {
            studioId: studio1.id,
            projectEventId: event3.id,
            staffProfileId: staffSneha.id,
            role: 'assistant',
            assignmentStatus: 'confirmed',
        },
    });
    // Allocate Assets to Event 3
    await prisma.assetAllocation.upsert({
        where: { id: 'alloc-001' },
        update: {},
        create: {
            id: 'alloc-001',
            studioId: studio1.id,
            assetId: assetCam2.id,
            projectEventId: event3.id,
            staffProfileId: staffArjun.id,
            expectedReturnAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            status: 'reserved',
            notes: 'Reserved for primary ceremonial coverage',
        },
    });
    await prisma.assetAllocation.upsert({
        where: { id: 'alloc-002' },
        update: {},
        create: {
            id: 'alloc-002',
            studioId: studio1.id,
            assetId: assetLens2.id,
            projectEventId: event3.id,
            staffProfileId: staffArjun.id,
            expectedReturnAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            status: 'reserved',
            notes: 'Reserved for 85mm bridal portraits',
        },
    });
    // 9. Invoices and Client Payments
    console.log('Creating Invoices and Ledger Payments...');
    const invoice1 = await prisma.invoice.upsert({
        where: { studioId_invoiceNumber: { studioId: studio1.id, invoiceNumber: 'INV-2026-001' } },
        update: {},
        create: {
            id: 'invoice-001',
            studioId: studio1.id,
            projectId: project1.id,
            invoiceNumber: 'INV-2026-001',
            issueDate: new Date('2026-09-12'),
            dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // Due in 5 days
            subtotal: new Prisma.Decimal(250000.00),
            discountAmount: new Prisma.Decimal(0.00),
            taxAmount: new Prisma.Decimal(0.00),
            totalAmount: new Prisma.Decimal(250000.00),
            status: 'partially_paid',
            notes: 'Terms: 30% on booking, 40% before wedding week, 30% on final album delivery.',
            createdBy: 'Vikramaditya Roy',
        },
    });
    // Invoice Items
    await prisma.invoiceItem.createMany({
        data: [
            {
                invoiceId: invoice1.id,
                description: 'Pre-Wedding Creative Portrait Session (Including 60 Retouched Images)',
                quantity: 1,
                unitPrice: new Prisma.Decimal(50000.00),
                lineTotal: new Prisma.Decimal(50000.00),
            },
            {
                invoiceId: invoice1.id,
                description: 'Sangeet & Cocktail Night Full Video & Candid Photography Coverage',
                quantity: 1,
                unitPrice: new Prisma.Decimal(75000.00),
                lineTotal: new Prisma.Decimal(75000.00),
            },
            {
                invoiceId: invoice1.id,
                description: 'Grand Wedding Ceremony & Reception (Lead Photographer, 2nd Shooter, Cinematographer, Drone)',
                quantity: 1,
                unitPrice: new Prisma.Decimal(125000.00),
                lineTotal: new Prisma.Decimal(125000.00),
            },
        ],
        skipDuplicates: true,
    });
    // Client Payments for Invoice 1
    await prisma.clientPayment.upsert({
        where: { id: 'pay-001' },
        update: {},
        create: {
            id: 'pay-001',
            studioId: studio1.id,
            projectId: project1.id,
            invoiceId: invoice1.id,
            amount: new Prisma.Decimal(50000.00),
            currency: 'INR',
            paymentDate: new Date('2026-09-12'),
            paymentMethod: 'upi',
            transactionReference: 'UPI-REF-992817263',
            status: 'confirmed',
            receivedBy: 'Vikramaditya Roy',
            notes: 'Initial booking advance received via UPI QR',
        },
    });
    await prisma.clientPayment.upsert({
        where: { id: 'pay-002' },
        update: {},
        create: {
            id: 'pay-002',
            studioId: studio1.id,
            projectId: project1.id,
            invoiceId: invoice1.id,
            amount: new Prisma.Decimal(75000.00),
            currency: 'INR',
            paymentDate: new Date('2026-10-15'),
            paymentMethod: 'bank_transfer',
            transactionReference: 'IMPS-HDFC-001928374',
            status: 'confirmed',
            receivedBy: 'Pooja Sharma',
            notes: 'Second milestone installment received',
        },
    });
    // Project 2 (Overdue Invoice for testing reminder engine!)
    const project2 = await prisma.project.upsert({
        where: { studioId_projectCode: { studioId: studio1.id, projectCode: 'PRJ-2026-002' } },
        update: {},
        create: {
            id: 'project-002',
            studioId: studio1.id,
            clientId: client2.id,
            projectCode: 'PRJ-2026-002',
            name: 'Rohan & Simran — Udaipur Destination Wedding',
            projectType: 'wedding',
            packageName: 'Destination Gold Package',
            quotedAmount: new Prisma.Decimal(180000.00),
            status: 'confirmed',
            bookingDate: new Date('2026-09-25'),
        },
    });
    const invoice2 = await prisma.invoice.upsert({
        where: { studioId_invoiceNumber: { studioId: studio1.id, invoiceNumber: 'INV-2026-002' } },
        update: {},
        create: {
            id: 'invoice-002',
            studioId: studio1.id,
            projectId: project2.id,
            invoiceNumber: 'INV-2026-002',
            issueDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
            dueDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // Overdue by 3 days!
            subtotal: new Prisma.Decimal(180000.00),
            discountAmount: new Prisma.Decimal(0.00),
            taxAmount: new Prisma.Decimal(0.00),
            totalAmount: new Prisma.Decimal(180000.00),
            status: 'overdue',
            notes: 'Payment overdue by 3 days. Reminder scheduled.',
        },
    });
    await prisma.invoiceItem.createMany({
        data: [
            {
                invoiceId: invoice2.id,
                description: 'Udaipur 2-Day Destination Photography & 4K Teaser Package',
                quantity: 1,
                unitPrice: new Prisma.Decimal(180000.00),
                lineTotal: new Prisma.Decimal(180000.00),
            },
        ],
        skipDuplicates: true,
    });
    await prisma.clientPayment.upsert({
        where: { id: 'pay-003' },
        update: {},
        create: {
            id: 'pay-003',
            studioId: studio1.id,
            projectId: project2.id,
            invoiceId: invoice2.id,
            amount: new Prisma.Decimal(30000.00),
            currency: 'INR',
            paymentDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
            paymentMethod: 'bank_transfer',
            transactionReference: 'NEFT-ICICI-881293',
            status: 'confirmed',
            receivedBy: 'Vikramaditya Roy',
            notes: 'Token reservation payment',
        },
    });
    // 10. Reminder Rules
    console.log('Configuring Payment Reminder Rules...');
    await prisma.reminderRule.upsert({
        where: { id: 'rule-before-3' },
        update: {},
        create: {
            id: 'rule-before-3',
            studioId: studio1.id,
            name: 'Upcoming Due Date Reminder (3 Days Prior)',
            triggerType: 'before_due',
            offsetDays: 3,
            channel: 'email',
            templateSubject: 'Upcoming Payment Reminder: Invoice #{invoiceNumber} for {projectName}',
            templateBody: 'Dear {clientName},\n\nThis is a friendly reminder from {studioName} that your upcoming invoice #{invoiceNumber} for {projectName} is due on {dueDate}.\n\nTotal Amount: {totalAmount}\nOutstanding Balance: {outstandingBalance}\n\nPlease let us know once transferred or reach out if you have any questions.\n\nWarm regards,\n{studioName}',
            enabled: true,
            maxAttempts: 2,
        },
    });
    await prisma.reminderRule.upsert({
        where: { id: 'rule-on-due' },
        update: {},
        create: {
            id: 'rule-on-due',
            studioId: studio1.id,
            name: 'Due Date Notification (Day of Due Date)',
            triggerType: 'on_due',
            offsetDays: 0,
            channel: 'email',
            templateSubject: 'Invoice Due Today: #{invoiceNumber} — {studioName}',
            templateBody: 'Dear {clientName},\n\nWe would like to remind you that your invoice #{invoiceNumber} for {projectName} is due today ({dueDate}).\n\nOutstanding Balance: {outstandingBalance}\n\nKindly process the balance payment at your earliest convenience.\n\nWarm regards,\n{studioName}',
            enabled: true,
            maxAttempts: 2,
        },
    });
    await prisma.reminderRule.upsert({
        where: { id: 'rule-after-3' },
        update: {},
        create: {
            id: 'rule-after-3',
            studioId: studio1.id,
            name: 'Overdue Balance Follow-up (3 Days Past Due)',
            triggerType: 'after_due',
            offsetDays: 3,
            channel: 'email',
            templateSubject: 'Overdue Notice: Payment Pending for Invoice #{invoiceNumber}',
            templateBody: 'Dear {clientName},\n\nOur accounts records indicate that invoice #{invoiceNumber} was due on {dueDate} and currently has an outstanding balance of {outstandingBalance}.\n\nPlease arrange for the transfer today or contact our manager {studioPhone} if you need any assistance.\n\nThank you,\n{studioName}',
            enabled: true,
            maxAttempts: 3,
        },
    });
    console.log('✅ Database seeding finished successfully!');
}
main()
    .catch((e) => {
    console.error('❌ Seeding failed with error:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
