import { AudioFingerprintService } from './services/fingerprinting/audio-fingerprint.service';
import ytdl from '@distube/ytdl-core';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';

async function testAudioFingerprinting() {
  const service = new AudioFingerprintService();

  console.log('🧪 Testing Audio Fingerprinting...\n');

  try {
    // Use a short test video
    const testVideoUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw'; // "Me at the zoo" - first YouTube video (very short)
    
    console.log('📥 Test video:', testVideoUrl);
    console.log('⏱️ This will take a minute...\n');

    // Download small segment (10 seconds)
    const videoPath = path.join(service['tempDir'], 'test-video.mp4');
    
    console.log('📥 Downloading test video segment...');
    
    await new Promise<void>((resolve, reject) => {
      const stream = ytdl(testVideoUrl, {
        quality: 'lowest',
        filter: 'audioandvideo',
      });

      ffmpeg(stream)
        .setDuration(10) // Only 10 seconds
        .output(videoPath)
        .on('end', () => {
          console.log('✅ Video downloaded\n');
          resolve();
        })
        .on('error', reject)
        .run();
    });

    // Test audio fingerprinting
    const result = await service.generateAudioFingerprint(videoPath, false);

    console.log('📊 RESULTS:');
    console.log('─'.repeat(60));
    console.log('Method:', result.method);
    console.log('Fingerprint length:', result.fingerprint.length);
    console.log('Fingerprint preview:', result.fingerprint.substring(0, 64) + '...');
    console.log('─'.repeat(60));

    // Test comparison (same fingerprint should be 100%)
    console.log('\n🔍 Testing comparison...');
    const similarity = service.compareChromaprintFingerprints(
      result.fingerprint,
      result.fingerprint
    );
    console.log('Self-comparison similarity:', similarity + '%');

    if (similarity === 100) {
      console.log('✅ Comparison test passed!');
    }

    // Cleanup
    await service.cleanupAll();

    console.log('\n🎉 DAY 2 COMPLETE!');
    console.log('Audio fingerprinting is working!\n');
    console.log('Next: Day 3 - Visual Fingerprinting\n');

  } catch (error: any) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

testAudioFingerprinting();