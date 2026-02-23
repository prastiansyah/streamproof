import prisma from '../config/database';

export class ClipDetectorWorker {
  // REMOVE: private _detector: ClipDetector;
  private isRunning: boolean = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor() {
    // REMOVE: this._detector = new ClipDetector();
  }

  start(intervalMinutes: number = 5): void {
    if (this.isRunning) {
      console.log('⚠️ Clip detector already running');
      return;
    }

    console.log('🚀 Clip detector started');
    console.log(`   Checking every ${intervalMinutes} minutes\n`);

    this.isRunning = true;
    this.detectClips();

    this.intervalId = setInterval(() => {
      this.detectClips();
    }, intervalMinutes * 60 * 1000);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('🛑 Clip detector stopped');
  }

  private async detectClips(): Promise<void> {
    try {
      console.log('\n' + '─'.repeat(70));
      console.log(`🔍 Searching for clips... ${new Date().toLocaleTimeString()}`);
      console.log('─'.repeat(70));

      const protectedStreams = await prisma.stream.findMany({
        where: { totalFingerprints: { gt: 0 } },
        take: 10,
      });

      console.log(`   Found ${protectedStreams.length} protected streams`);

      if (protectedStreams.length === 0) {
        console.log('   ✅ No protected streams to check');
        return;
      }

      console.log('   ℹ️ Clip detection would run here');
      console.log('   ℹ️ Would search YouTube API for clips');
      console.log('   ℹ️ Would analyze and compare fingerprints');

    } catch (error: any) {
      console.error('❌ Error detecting clips:', error.message);
    }
  }
}