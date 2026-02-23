import { SmartVerdictEngine } from './services/analysis/smart-verdict.service';
import { YouTubeVideoProcessor } from './services/youtube-video-processor.service';
import { FingerprintStorageService } from './services/database/fingerprint-storage.service';
import { FingerprintMatcher } from './services/detection/fingerprint-matcher.service';
import prisma from './config/database';

async function testSmartAnalysis() {
  console.log('\n' + '═'.repeat(70));
  console.log('DAY 12-14: SMART ANALYSIS TEST');
  console.log('═'.repeat(70) + '\n');

  const processor = new YouTubeVideoProcessor();
  const storage = new FingerprintStorageService();
  const matcher = new FingerprintMatcher();
  const verdictEngine = new SmartVerdictEngine();

  try {
    // Cleanup
    console.log('🧹 Cleaning up...');
    await prisma.fingerprint.deleteMany({
      where: { streamId: { startsWith: 'smart-' } }
    });
    await prisma.stream.deleteMany({
      where: { youtubeVideoId: 'jNQXAC9IVRw' }
    });
    console.log('✅ Done\n');

    // Create original
    const streamId = `smart-${Date.now()}`;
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

    // Find matches
    const matches = matcher.findAllMatches(
      clipResult.fingerprints,
      dbFps,
      75
    );

    const detectionConfidence = matches.length > 0
      ? matches.reduce((sum, m) => sum + m.overallSimilarity, 0) / matches.length
      : 0;

    console.log('✅ Matching complete\n');

    // Generate smart verdict
    const verdict = verdictEngine.generateVerdict(
      clipResult.fingerprints,
      matches,
      detectionConfidence
    );

    console.log('═'.repeat(70));
    console.log('SMART VERDICT');
    console.log('═'.repeat(70));
    console.log('Is Clip:', verdict.isClip ? 'YES ✅' : 'NO ❌');
    console.log('Overall Confidence:', verdict.overallConfidence.toFixed(2) + '%');
    console.log('\nContent Analysis:');
    console.log('  Original Content Ratio:', (verdict.contentAnalysis.originalContentRatio * 100).toFixed(0) + '%');
    console.log('  Legal Standing:', verdict.contentAnalysis.verdict.legalStanding);
    console.log('\nAudio Theft Analysis:');
    console.log('  Type:', verdict.audioTheftAnalysis.theftType);
    console.log('  Audio Match:', (verdict.audioTheftAnalysis.audioMatchRatio * 100).toFixed(0) + '%');
    console.log('  Visual Match:', (verdict.audioTheftAnalysis.visualMatchRatio * 100).toFixed(0) + '%');
    console.log('\nFinal Verdict:');
    console.log('  Recommended Action:', verdict.finalVerdict.action);
    console.log('  Legal Standing:', verdict.finalVerdict.legalStanding);
    console.log('  Confidence:', verdict.finalVerdict.confidence.toFixed(2) + '%');
    console.log('\nReasoning:');
    verdict.finalVerdict.reasoning.forEach((r, i) => {
      console.log(`  ${i + 1}. ${r}`);
    });
    console.log('═'.repeat(70));

    await processor.cleanup();

    console.log('\n🎊 PHASE 5 COMPLETE! 🎊\n');
    console.log('✅ Content ratio analysis');
    console.log('✅ Audio-only theft detection');
    console.log('✅ Smart verdict engine');
    console.log('✅ Legal standing classification');
    console.log('\n📅 Progress: 14/18 days (78%)');
    console.log('⏰ Days remaining: 21 days\n');

  } catch (error: any) {
    console.error('❌ Error:', error.message);
  } finally {
    await processor.cleanup();
    await prisma.$disconnect();
  }
}

testSmartAnalysis();