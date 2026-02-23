import prisma from './config/database';

async function clearAllTestData() {
  console.log('🧹 Clearing ALL test data from database...\n');

  try {
    // Delete in correct order (respect foreign keys)
    
    console.log('Deleting fingerprints...');
    const deletedFingerprints = await prisma.fingerprint.deleteMany({});
    console.log(`✅ Deleted ${deletedFingerprints.count} fingerprints`);

    console.log('Deleting detections...');
    const deletedDetections = await prisma.detection.deleteMany({});
    console.log(`✅ Deleted ${deletedDetections.count} detections`);

    console.log('Deleting streams...');
    const deletedStreams = await prisma.stream.deleteMany({});
    console.log(`✅ Deleted ${deletedStreams.count} streams`);

    console.log('\n✅ All test data cleared!\n');

  } catch (error: any) {
    console.error('❌ Error clearing data:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

clearAllTestData();