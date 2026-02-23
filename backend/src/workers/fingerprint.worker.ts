import { Worker, Job } from 'bullmq';
import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import path from 'path';
import prisma from '../config/database';
import redis from '../config/redis';
import { FingerprintService } from '../services/fingerprint.service';
import { HederaService } from '../services/hedera.service';

// Ensure temp directory exists
const TEMP_DIR = '/tmp/streamproof';
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

/**
 * Download stream chunk
 */
async function downloadStreamChunk(
  streamUrl: string,
  startSeconds: number,
  duration: number,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(streamUrl)
      .seekInput(startSeconds)
      .duration(duration)
      .output(outputPath)
      .outputOptions([
        '-c:v libx264',
        '-preset ultrafast',
        '-c:a aac',
      ])
      .on('end', () => resolve())
      .on('error', (err) => reject(err))
      .run();
  });
}

/**
 * Process fingerprinting job
 */
async function processFingerprintJob(job: Job) {
  const { streamId, streamUrl, youtubeVideoId, startTime } = job.data;

  console.log(`[Fingerprint Worker] Processing job for stream ${streamId}`);

  try {
    // Check if stream is still live
    const stream = await prisma.stream.findUnique({
      where: { id: streamId },
      include: { user: true },
    });

    if (!stream || stream.status !== 'live') {
      console.log(`[Fingerprint Worker] Stream ${streamId} is no longer live`);
      await job.remove();
      return;
    }

    // Calculate offset
    const offsetSeconds = Math.floor((Date.now() - startTime) / 1000);

    // Generate unique filename
    const chunkFilename = `chunk_${streamId}_${offsetSeconds}.mp4`;
    const chunkPath = path.join(TEMP_DIR, chunkFilename);

    console.log(`[Fingerprint Worker] Downloading chunk at ${offsetSeconds}s`);

    // Download 10-second chunk
    await downloadStreamChunk(streamUrl, offsetSeconds, 10, chunkPath);

    console.log(`[Fingerprint Worker] Generating fingerprint...`);

    // Generate fingerprint
    const fingerprintService = new FingerprintService();
    const fingerprint = await fingerprintService.generateCombinedFingerprint(
      chunkPath,
      offsetSeconds
    );

    console.log(`[Fingerprint Worker] Submitting to Hedera...`);

    // Submit to Hedera
    const hederaService = new HederaService();
    const hederaResult = await hederaService.submitFingerprint(
      stream.hederaTopicId!,
      {
        ...fingerprint,
        streamId: stream.id,
        creatorId: stream.userId,
      }
    );

    console.log(`[Fingerprint Worker] Hedera message: ${hederaResult.messageId}`);

    // Save to database
    await prisma.fingerprint.create({
      data: {
        streamId: stream.id,
        timestampOffset: offsetSeconds,
        audioHash: fingerprint.audioHash,
        visualHash: fingerprint.visualHash,
        combinedHash: fingerprint.combinedHash,
        hederaMessageId: hederaResult.messageId,
        hederaSequenceNumber: BigInt(hederaResult.sequenceNumber || 0),
      },
    });

    // Update stream fingerprint count
    await prisma.stream.update({
      where: { id: stream.id },
      data: {
        totalFingerprints: { increment: 1 },
      },
    });

    // Cleanup
    if (fs.existsSync(chunkPath)) {
      fs.unlinkSync(chunkPath);
    }

    console.log(`[Fingerprint Worker] ✅ Successfully processed offset ${offsetSeconds}s`);
  } catch (error) {
    console.error(`[Fingerprint Worker] Error:`, error);
    
    // Don't throw - we want to continue processing
    // Log error but mark job as completed
  }
}

/**
 * BullMQ Worker
 */
const worker = new Worker(
  'fingerprinting',
  processFingerprintJob,
  {
    connection: redis,
    concurrency: 5, // Process 5 jobs simultaneously
    limiter: {
      max: 10, // Max 10 jobs
      duration: 1000, // Per second
    },
  }
);

worker.on('completed', (job) => {
  console.log(`[Fingerprint Worker] Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`[Fingerprint Worker] Job ${job?.id} failed:`, err);
});

worker.on('error', (err) => {
  console.error('[Fingerprint Worker] Worker error:', err);
});

console.log('🎬 Fingerprint Worker started');
console.log('👂 Listening for fingerprinting jobs...');

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Fingerprint Worker shutting down...');
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
});