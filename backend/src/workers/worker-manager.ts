import { StreamMonitorWorker } from './stream-monitor.worker';
import { ClipDetectorWorker } from './clip-detector.worker';

export class WorkerManager {
  private streamMonitor: StreamMonitorWorker;
  private clipDetector: ClipDetectorWorker;

  constructor() {
    this.streamMonitor = new StreamMonitorWorker();
    this.clipDetector = new ClipDetectorWorker();
  }

  /**
   * Start all workers
   */
  startAll(): void {
    console.log('🚀 Starting all workers...\n');
    
    // Start stream monitor (check every 60 seconds)
    this.streamMonitor.start(60);
    
    // Start clip detector (check every 5 minutes)
    this.clipDetector.start(5);
    
    console.log('\n✅ All workers started!\n');
  }

  /**
   * Stop all workers
   */
  stopAll(): void {
    console.log('\n🛑 Stopping all workers...\n');
    
    this.streamMonitor.stop();
    this.clipDetector.stop();
    
    console.log('✅ All workers stopped!\n');
  }

  /**
   * Start stream monitor only
   */
  startStreamMonitor(intervalSeconds: number = 60): void {
    this.streamMonitor.start(intervalSeconds);
  }

  /**
   * Start clip detector only
   */
  startClipDetector(intervalMinutes: number = 5): void {
    this.clipDetector.start(intervalMinutes);
  }
}