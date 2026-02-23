import ytdl from '@distube/ytdl-core';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs-extra';
import { CombinedFingerprintService } from './fingerprinting/combined-fingerprint.service';

export interface ProcessVideoResult {
  videoId: string;
  title: string;
  fingerprints: any[];
  processedDuration: number;
  processingTime: number;
}

export class YouTubeVideoProcessor {
  private fingerprintService: CombinedFingerprintService;
  private tempDir: string;

  constructor() {
    this.tempDir = path.join('C:', 'temp', 'streamproof', 'processor');
    fs.ensureDirSync(this.tempDir);
    this.fingerprintService = new CombinedFingerprintService();
  }

  async processVideo(
    videoUrl: string,
    options: {
      maxDuration?: number;
      interval?: number;
      streamId?: string;
      accessToken?: string;
    } = {}
  ): Promise<ProcessVideoResult> {
    const startTime = Date.now();
    const maxDuration = options.maxDuration || 300;
    const interval = options.interval || 10;

    console.log(`\n🎬 Starting video processing...`);
    console.log(`📊 Max duration: ${maxDuration}s, Interval: ${interval}s`);

    try {
      // Get video info
      const info = await ytdl.getInfo(videoUrl);
      const videoId = info.videoDetails.videoId;
      const title = info.videoDetails.title;
      const streamId = options.streamId || `yt-${videoId}`;

      console.log(`📹 Video: ${title}`);
      console.log(`🆔 Video ID: ${videoId}`);

      const fingerprints: any[] = [];
      let processedDuration = 0;

      // Process video in segments
      for (let currentTime = 0; currentTime < maxDuration; currentTime += interval) {
        const segmentDuration = Math.min(interval, maxDuration - currentTime);
        
        console.log(`\n⏳ Processing segment ${Math.floor(currentTime / interval) + 1}/${Math.ceil(maxDuration / interval)} (${currentTime}s)...`);

        try {
          const segmentPath = await this.downloadVideoSegment(
            videoUrl,
            currentTime,
            segmentDuration,
            options.accessToken
          );

          const fingerprint = await this.fingerprintService.generateCompleteFingerprint(
            segmentPath,
            streamId,
            currentTime
          );

          fingerprints.push(fingerprint);
          processedDuration += segmentDuration;

          // Clean up segment file
          await fs.remove(segmentPath);

        } catch (error: any) {
          console.error(`❌ Failed to process segment at ${currentTime}s:`, error.message);
          // Continue with next segment
        }
      }

      const processingTime = Date.now() - startTime;

      console.log(`\n✅ Processing complete!`);
      console.log(`📊 Processed: ${processedDuration}s`);
      console.log(`🔢 Fingerprints: ${fingerprints.length}`);
      console.log(`⏱️ Time: ${(processingTime / 1000).toFixed(2)}s`);

      await this.cleanup();

      return {
        videoId,
        title,
        fingerprints,
        processedDuration,
        processingTime,
      };

    } catch (error: any) {
      console.error('❌ Video processing failed:', error);
      await this.cleanup();
      throw error;
    }
  }

  async downloadVideoSegment(
    videoUrl: string,
    startTime: number,
    duration: number,
    accessToken?: string
  ): Promise<string> {
    await fs.ensureDir(this.tempDir);
    
    const outputPath = path.join(this.tempDir, `segment-${startTime}-${Date.now()}.mp4`);

    console.log(`📥 Downloading segment: ${startTime}s - ${startTime + duration}s`);

    return new Promise((resolve, reject) => {
      const ytdlOptions: any = {
        requestOptions: {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          }
        }
      };

      if (accessToken) {
        ytdlOptions.requestOptions.headers['Authorization'] = `Bearer ${accessToken}`;
      }

      // Check available formats
      console.log('🔍 Checking available formats...');
      ytdl.getInfo(videoUrl, ytdlOptions).then(info => {
        const formats = info.formats.filter(f => f.hasVideo && f.hasAudio);
        console.log(`📋 Found ${formats.length} playable formats`);
      }).catch(err => {
        console.log('⚠️ Could not get format info:', err.message);
      });

      const stream = ytdl(videoUrl, ytdlOptions);

      ffmpeg(stream)
        .setStartTime(startTime)
        .setDuration(duration)
        .output(outputPath)
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('start', () => {
          console.log('📝 FFmpeg started');
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            process.stdout.write(`\r⏳ Progress: ${progress.percent.toFixed(1)}%`);
          }
        })
        .on('end', () => {
          console.log('\n✅ Segment downloaded');
          resolve(outputPath);
        })
        .on('error', (err) => {
          console.error('\n❌ Download error:', err.message);
          reject(err);
        })
        .run();
    });
  }

  async cleanup(): Promise<void> {
    console.log('🧹 Cleaning up processor temp files...');
    
    // Wait for FFmpeg to release files
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    try {
      await fs.emptyDir(this.tempDir);
      console.log('✅ Cleanup complete');
    } catch (error: any) {
      console.log('⚠️ Cleanup warning:', error.message);
    }
  }
}