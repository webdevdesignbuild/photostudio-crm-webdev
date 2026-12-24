import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    console.log('📸 Adding rich dummy photoshoot gallery links across all studio events...');
    const events = await prisma.projectEvent.findMany({
        include: {
            project: { include: { client: true } },
        },
    });
    console.log(`Found ${events.length} shoot events.`);
    for (const event of events) {
        const slug = event.project.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const eventSlug = event.eventType.toLowerCase().replace(/[^a-z0-9]/g, '-');
        // 1. RAW Photo Stash Link
        await prisma.projectLink.create({
            data: {
                studioId: event.studioId,
                projectEventId: event.id,
                linkType: 'raw',
                label: `RAW Photo Stash — ${event.eventType} (Sony Alpha ARW / Canon CR3)`,
                url: `https://drive.google.com/drive/folders/demo-${slug}-${eventSlug}-raw-originals`,
                status: 'active',
                addedBy: 'Arjun Nair (Lead Photographer)',
            },
        });
        // 2. Client Selection Gallery Link
        await prisma.projectLink.create({
            data: {
                studioId: event.studioId,
                projectEventId: event.id,
                linkType: 'selection',
                label: `Client Proofing & Selection Gallery — ${event.eventType} (Pick Top 50)`,
                url: `https://pixieset.com/client-proofing/${slug}/${eventSlug}`,
                selectionDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days from now
                status: 'selection_pending',
                addedBy: 'Rhea Sen (Senior Retoucher)',
            },
        });
        // 3. Final Edited Delivery Link
        await prisma.projectLink.create({
            data: {
                studioId: event.studioId,
                projectEventId: event.id,
                linkType: 'final',
                label: `Ultra-HD Color Graded & Retouched Photobook Album — ${event.eventType}`,
                url: `https://dropbox.com/sh/demo-master-delivery/${slug}/${eventSlug}-final-hires`,
                status: 'delivered',
                addedBy: 'Vikramaditya Roy (Studio Owner)',
            },
        });
        // 4. Teaser / 4K Video Reel Link
        await prisma.projectLink.create({
            data: {
                studioId: event.studioId,
                projectEventId: event.id,
                linkType: 'preview',
                label: `Cinematic 4K Highlights Reel — ${event.eventType}`,
                url: `https://vimeo.com/unlisted-preview/${slug}-${eventSlug}`,
                status: 'active',
                addedBy: 'Karan Patel (Cinematographer)',
            },
        });
    }
    console.log('✅ Successfully seeded comprehensive dummy photoshoot delivery links!');
}
main()
    .catch((e) => {
    console.error('Error adding dummy links:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
