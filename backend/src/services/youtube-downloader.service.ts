import YTDlpWrap from 'yt-dlp-wrap';
import path from 'path';
import fs from 'fs-extra';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class YouTubeDownloader {
  private ytDlp: YTDlpWrap;
  private tempDir: string;

  constructor() {
    this.ytDlp = new YTDlpWrap();
    this.tempDir = path.join('C:', 'temp', 'streamproof', 'downloads');
    fs.ensureDirSync(this.tempDir);
  }

  async downloadSegment(
    videoUrl: string,
    startTime: number,
    duration: number,
    outputPath: string
  ): Promise<string> {
    try {
      console.log(`📥 Downloading segment: ${startTime}s - ${startTime + duration}s`);

      // Download full video first (yt-dlp handles this efficiently)
      const tempVideo = path.join(this.tempDir, `temp-${Date.now()}.mp4`);

      await this.ytDlp.execPromise([
        videoUrl,
        '-f', 'best[height<=480]', // Lower quality for faster download
        '-o', tempVideo,
        '--no-playlist',
        '--quiet',
      ]);

      console.log('✅ Video downloaded, extracting segment...');

      // Extract segment using ffmpeg
      await this.extractSegment(tempVideo, outputPath, startTime, duration);

      // Clean up temp file
      await fs.remove(tempVideo);

      console.log('✅ Segment extracted');
      return outputPath;

    } catch (error: any) {
      console.error('❌ Download error:', error.message);
      throw error;
    }
  }

  private async extractSegment(
    inputPath: string,
    outputPath: string,
    startTime: number,
    duration: number
  ): Promise<void> {
    const cmd = `ffmpeg -ss ${startTime} -i "${inputPath}" -t ${duration} -c copy -y "${outputPath}"`;
    
    try {
      await execAsync(cmd);
    } catch (error: any) {
      throw new Error(`FFmpeg extraction failed: ${error.message}`);
    }
  }
}