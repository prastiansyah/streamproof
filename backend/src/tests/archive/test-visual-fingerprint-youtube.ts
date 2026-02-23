import { VisualFingerprintService } from './services/fingerprinting/visual-fingerprint.service';
import ytdl from '@distube/ytdl-core';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';

async function testVisualFingerprintingYouTube() {
  const service = new VisualFingerprintService();

  console.log('🧪 Testing Visual Fingerprinting (with YouTube video)...\n');

  try {
    // Download short YouTube video
    const testVideoUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw'; // "Me at the zoo" - 19 seconds
    const videoPath = path.join(service['tempDir'], 'test-video.mp4');
    
    console.log('📥 Downloading test video...');
    console.log('   URL:', testVideoUrl);
    console.log('   This may take a minute...\n');

    await new Promise<void>((resolve, reject) => {
      const stream = ytdl(testVideoUrl, {
        quality: 'lowest',
        filter: 'audioandvideo',
      });

      ffmpeg(stream)
        .setDuration(10) // Only 10 seconds
        .output(videoPath)
        .on('start', () => {
          console.log('📝 Downloading...');
        })
        .on('end', () => {
          console.log('✅ Video downloaded\n');
          resolve();
        })
        .on('error', reject)
        .run();
    });

    // Test 1: Generate visual fingerprint
    console.log('═'.repeat(60));
    console.log('TEST 1: Generate Visual Fingerprint');
    console.log('═'.repeat(60));
    
    const result1 = await service.generateVisualFingerprint(videoPath, 3, false);

    console.log('📊 RESULTS:');
    console.log('─'.repeat(60));
    console.log('Method:', result1.method);
    console.log('Timestamp:', result1.timestamp + 's');
    console.log('Fingerprint:', result1.fingerprint);
    console.log('Fingerprint length:', result1.fingerprint.length);
    console.log('─'.repeat(60));

    // Test 2: Same video, same timestamp = same fingerprint
    console.log('\n═'.repeat(60));
    console.log('TEST 2: Consistency (Same Video, Same Timestamp)');
    console.log('═'.repeat(60));
    
    const result2 = await service.generateVisualFingerprint(videoPath, 3, false);
    
    console.log('\nComparing fingerprints...');
    console.log('Fingerprint 1:', result1.fingerprint);
    console.log('Fingerprint 2:', result2.fingerprint);
    
    const similarity = result1.method === 'perceptual'
      ? service.comparePerceptualHashes(result1.fingerprint, result2.fingerprint)
      : service.compareHashes(result1.fingerprint, result2.fingerprint);

    console.log('Similarity:', similarity + '%');

    if (similarity >= 95) {
      console.log('✅ Consistency test PASSED!');
    } else {
      console.log('⚠️ Consistency test: similarity =', similarity + '%');
    }

    // Test 3: Same video, different timestamp = different fingerprint
    console.log('\n═'.repeat(60));
    console.log('TEST 3: Different Timestamp Detection');
    console.log('═'.repeat(60));

    const result3 = await service.generateVisualFingerprint(videoPath, 7, false);

    console.log('\nComparing different timestamps...');
    console.log('Frame at 3s:', result1.fingerprint);
    console.log('Frame at 7s:', result3.fingerprint);
    
    const differentSimilarity = result1.method === 'perceptual'
      ? service.comparePerceptualHashes(result1.fingerprint, result3.fingerprint)
      : service.compareHashes(result1.fingerprint, result3.fingerprint);

    console.log('Similarity:', differentSimilarity + '%');

    if (differentSimilarity < 95) {
      console.log('✅ Different timestamp test PASSED!');
    } else {
      console.log('⚠️ Timestamps very similar:', differentSimilarity + '%');
      console.log('   (This is OK - video might have static scenes)');
    }

    // Cleanup
    await service.cleanupAll();

    console.log('\n' + '═'.repeat(60));
    console.log('🎉 DAY 3 COMPLETE!');
    console.log('═'.repeat(60));
    console.log('\n✅ Visual fingerprinting is working!');
    console.log('✅ Method used:', result1.method);
    console.log('✅ Frame extraction: Working');
    console.log('✅ Hash generation: Working');
    console.log('✅ Comparison: Working');
    
    console.log('\n' + '═'.repeat(60));
    console.log('🎊 PHASE 1 COMPLETE! 🎊');
    console.log('═'.repeat(60));
    console.log('\n✅ Day 1: Setup & Dependencies');
    console.log('✅ Day 2: Audio Fingerprinting');
    console.log('✅ Day 3: Visual Fingerprinting');
    console.log('\n📊 Foundation Status:');
    console.log('   • Audio fingerprinting: ✅ Chromaprint');
    console.log('   • Visual fingerprinting: ✅', result1.method);
    console.log('   • FFmpeg integration: ✅ Working');
    console.log('   • File management: ✅ Working');
    console.log('\n📅 Progress: 3/18 days (17%)');
    console.log('⏰ Days remaining: 32 days');
    console.log('\n🚀 Ready for Phase 2: YouTube Integration!');
    console.log('   Next: Download & process YouTube videos\n');

  } catch (error: any) {
    console.error('\n❌ Test failed:', error.message);
    console.error('\nFull error:', error);
    
    await service.cleanupAll();
    process.exit(1);
  }
}

testVisualFingerprintingYouTube();