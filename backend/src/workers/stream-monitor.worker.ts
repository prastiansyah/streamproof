import prisma from '../config/database';
import { YouTubeVideoProcessor } from '../services/youtube-video-processor.service';
import { FingerprintStorageService } from '../services/database/fingerprint-storage.service';

export class StreamMonitorWorker {
  private processor: YouTubeVideoProcessor;
  private storage: FingerprintStorageService;
  private isRunning: boolean = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor() {
    this.processor = new YouTubeVideoProcessor();
    this.storage = new FingerprintStorageService();
  }

  /**
   * Start monitoring streams (checks every 60 seconds)
   */
  start(intervalSeconds: number = 60): void {
    if (this.isRunning) {
      console.log('⚠️ Stream monitor already running');
      return;
    }

    console.log('🚀 Stream monitor started');
    console.log(`   Checking every ${intervalSeconds} seconds\n`);

    this.isRunning = true;

    // Run immediately
    this.checkStreams();

    // Then run on interval
    this.intervalId = setInterval(() => {
      this.checkStreams();
    }, intervalSeconds * 1000);
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('🛑 Stream monitor stopped');
  }

  /**
   * Check for active streams
   */
  private async checkStreams(): Promise<void> {
    try {
      console.log('\n' + '─'.repeat(70));
      console.log(`📡 Checking streams... ${new Date().toLocaleTimeString()}`);
      console.log('─'.repeat(70));

      // Find streams that are currently live
      const liveStreams = await prisma.stream.findMany({
  where: {
    status: 'live',
    totalFingerprints: {
      lte: 0, // Less than or equal to 0
    },
  },
        include: {
          user: {
            select: {
              youtubeAccessToken: true,
            },
          },
        },
      });

      console.log(`   Found ${liveStreams.length} live streams to process`);

      if (liveStreams.length === 0) {
        console.log('   ✅ No streams to process');
        return;
      }

      // Process each stream
      for (const stream of liveStreams) {
        await this.processStream(stream);
      }

    } catch (error: any) {
      console.error('❌ Error checking streams:', error.message);
    }
  }

  /**
   * Process a single stream
   */
  private async processStream(stream: any): Promise<void> {
    try {
      console.log(`\n📹 Processing stream: ${stream.title}`);

      // Build YouTube URL
      const videoUrl = `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`;

      // Process video (get latest 60 seconds)
      const result = await this.processor.processVideo(videoUrl, {
        maxDuration: 60,
        interval: 10,
        streamId: stream.id,
      });

      // Save fingerprints
      await this.storage.saveFingerprintsBatch(result.fingerprints);

      // Update stream
      await prisma.stream.update({
        where: { id: stream.id },
        data: {
          totalFingerprints: {
            increment: result.fingerprints.length,
          },
        },
      });

      console.log(`✅ Processed ${result.fingerprints.length} fingerprints for: ${stream.title}`);

    } catch (error: any) {
      console.error(`❌ Error processing stream ${stream.id}:`, error.message);
    }
  }
}