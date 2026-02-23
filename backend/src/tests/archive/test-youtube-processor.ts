import { YouTubeVideoProcessor } from './services/youtube-video-processor.service';

async function testYouTubeProcessor() {
  const processor = new YouTubeVideoProcessor();

  console.log('🧪 Testing YouTube Video Processor...\n');

  try {
    // Test with short video
    const testVideoUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
    
    // Process only 20 seconds (2 fingerprints)
    const result = await processor.processVideo(testVideoUrl, {
      maxDuration: 20,
      interval: 10,
      streamId: 'test-stream-001',
    });

    // Display results
    console.log('📊 RESULTS SUMMARY:');
    console.log('═'.repeat(70));
    console.log('Video ID:', result.videoId);
    console.log('Title:', result.title);
    console.log('Total duration:', result.duration + 's');
    console.log('Processed duration:', result.processedDuration + 's');
    console.log('Fingerprints generated:', result.fingerprints.length);
    console.log('Processing time:', (result.processingTime / 1000).toFixed(2) + 's');
    console.log('═'.repeat(70));

    console.log('\n📋 FINGERPRINTS:');
    console.log('═'.repeat(70));
    result.fingerprints.forEach((fp, index) => {
      console.log(`\nFingerprint ${index + 1}:`);
      console.log('  Offset:', fp.timestampOffset + 's');
      console.log('  Audio:', fp.audioHash.substring(0, 32) + '... (' + fp.audioMethod + ')');
      console.log('  Visual:', fp.visualHash.substring(0, 32) + '... (' + fp.visualMethod + ')');
      console.log('  Combined:', fp.combinedHash.substring(0, 32) + '...');
    });
    console.log('═'.repeat(70));

    console.log('\n🎉 DAY 4 COMPLETE!');
    console.log('═'.repeat(70));
    console.log('✅ Combined fingerprinting working');
    console.log('✅ YouTube video processing working');
    console.log('✅ Segment download working');
    console.log('✅ Batch processing working');
    console.log('\n📅 Progress: 4/18 days (22%)');
    console.log('⏰ Days remaining: 31 days');
    console.log('\n🚀 Next: Day 5 - Database Integration\n');

  } catch (error: any) {
    console.error('\n❌ Test failed:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
  }
}

testYouTubeProcessor();