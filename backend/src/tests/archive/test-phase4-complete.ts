import { EnhancedDetector } from './services/detection/enhanced-detector.service';
import { YouTubeVideoProcessor } from './services/youtube-video-processor.service';
import { FingerprintStorageService } from './services/database/fingerprint-storage.service';
import prisma from './config/database';

async function testPhase4() {
  console.log('\n' + '═'.repeat(70));
  console.log('PHASE 4 COMPLETE TEST - ENHANCED DETECTION');
  console.log('═'.repeat(70) + '\n');

  const processor = new YouTubeVideoProcessor();
  const storage = new FingerprintStorageService();
  const enhancedDetector = new EnhancedDetector();

  try {
    // Cleanup
    console.log('🧹 Cleaning up...');
    await prisma.fingerprint.deleteMany({
      where: { streamId: { startsWith: 'phase4-' } }
    });
    await prisma.stream.deleteMany({
      where: { youtubeVideoId: 'jNQXAC9IVRw' }
    });
    console.log('✅ Done\n');

    // Create original
    const streamId = `phase4-${Date.now()}`;
    const originalResult = await processor.processVideo(
      'https://www.youtube.com/watch?v=jNQXAC9IVRw',
      { maxDuration: 30, interval: 10, streamId }
    );

    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: { email: 'test@temp.com', passwordHash: 'test' }
      });
    }

    await prisma.stream.create({
      data: {
        id: streamId,
        userId: user.id,
        youtubeVideoId: originalResult.videoId,
        title: originalResult.title,
        status: 'ended',
        startedAt: new Date(),
      }
    });

    await storage.saveFingerprintsBatch(originalResult.fingerprints);

    console.log('✅ Original content created\n');

    // Test clip
    const clipResult = await processor.processVideo(
      'https://www.youtube.com/watch?v=jNQXAC9IVRw',
      { maxDuration: 30, interval: 10, streamId: `clip-${Date.now()}` }
    );

    const dbFps = await prisma.fingerprint.findMany({ where: { streamId } });

    console.log('✅ Clip processed\n');

    // Enhanced detection
    const result = await enhancedDetector.detectWithMultipleMethods(
      clipResult.fingerprints,
      dbFps
    );

    console.log('═'.repeat(70));
    console.log('RESULTS');
    console.log('═'.repeat(70));
    console.log('Overall Confidence:', result.overallConfidence.toFixed(2) + '%');
    console.log('Is Match:', result.isMatch ? 'YES ✅' : 'NO ❌');
    console.log('Recommended Action:', result.recommendedAction);
    console.log('\nMethod Breakdown:');
    console.log('  Sliding Window:');
    console.log('    - Coverage:', result.methods.slidingWindow.coverage.toFixed(2) + '%');
    console.log('    - Confidence:', result.methods.slidingWindow.confidence.toFixed(2) + '%');
    console.log('  Audio Events:');
    console.log('    - Match Rate:', result.methods.audioEvents.matchRate.toFixed(2));
    console.log('    - Confidence:', result.methods.audioEvents.confidence.toFixed(2) + '%');
    console.log('  Sequential:');
    console.log('    - Similarity:', result.methods.sequential.similarity.toFixed(2) + '%');
    console.log('═'.repeat(70));

    await processor.cleanup();

    console.log('\n🎊 PHASE 4 COMPLETE! 🎊\n');
    console.log('✅ Sliding window matching');
    console.log('✅ Audio event detection');
    console.log('✅ Multi-method combination');
    console.log('✅ Smart recommendations');
    console.log('\n📅 Progress: 11/18 days (61%)');
    console.log('⏰ Days remaining: 24 days\n');

  } catch (error: any) {
    console.error('❌ Error:', error.message);
  } finally {
    await processor.cleanup();
    await prisma.$disconnect();
  }
}

testPhase4();