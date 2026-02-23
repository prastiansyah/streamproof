import prisma from '../../config/database';
import { CompleteFingerprintResult } from '../fingerprinting/combined-fingerprint.service';

export class FingerprintStorageService {
  [x: string]: any;
  
  /**
   * Save single fingerprint to database
   */
  async saveFingerprint(fingerprint: CompleteFingerprintResult): Promise<void> {
    await prisma.fingerprint.create({
      data: {
        streamId: fingerprint.streamId,
        timestampOffset: fingerprint.timestampOffset,
        audioHash: fingerprint.audioHash,
        visualHash: fingerprint.visualHash,
        combinedHash: fingerprint.combinedHash,
        hederaMessageId: null, // Will be set when submitted to Hedera
      },
    });

    console.log(`✅ Fingerprint saved (offset: ${fingerprint.timestampOffset}s)`);
  }

  /**
   * Save multiple fingerprints in batch (optimized)
   */
  async saveFingerprintsBatch(fingerprints: CompleteFingerprintResult[]): Promise<void> {
    console.log(`💾 Saving ${fingerprints.length} fingerprints to database...`);

    await prisma.fingerprint.createMany({
      data: fingerprints.map(fp => ({
        streamId: fp.streamId,
        timestampOffset: fp.timestampOffset,
        audioHash: fp.audioHash,
        visualHash: fp.visualHash,
        combinedHash: fp.combinedHash,
        hederaMessageId: null,
      })),
      skipDuplicates: true,
    });

    console.log(`✅ ${fingerprints.length} fingerprints saved to database`);
  }

  /**
   * Get all fingerprints for a stream
   */
  async getStreamFingerprints(streamId: string) {
    const fingerprints = await prisma.fingerprint.findMany({
      where: { streamId },
      orderBy: { timestampOffset: 'asc' },
    });

    console.log(`📊 Retrieved ${fingerprints.length} fingerprints for stream ${streamId}`);

    return fingerprints;
  }

  /**
   * Update stream with total fingerprints count
   */
  async updateStreamFingerprints(streamId: string): Promise<void> {
    const count = await prisma.fingerprint.count({
      where: { streamId },
    });

    await prisma.stream.update({
      where: { id: streamId },
      data: { totalFingerprints: count },
    });

    console.log(`✅ Stream ${streamId} updated: ${count} fingerprints`);
  }

  /**
   * Find similar fingerprints (basic matching)
   */
  async findSimilarFingerprints(
    combinedHash: string,
    _threshold: number = 0.9
  ) {
    // Simple exact match for now
    // Phase 4 will add advanced similarity matching
    const matches = await prisma.fingerprint.findMany({
      where: { combinedHash },
      include: {
        stream: {
          select: {
            id: true,
            title: true,
            youtubeVideoId: true,
          },
        },
      },
    });

    console.log(`🔍 Found ${matches.length} exact matches`);

    return matches;
  }

  /**
   * Get fingerprint statistics
   */
  async getStatistics() {
    const [totalFingerprints, totalStreams, avgPerStream] = await Promise.all([
      prisma.fingerprint.count(),
      prisma.stream.count(),
      prisma.fingerprint.groupBy({
        by: ['streamId'],
        _count: true,
      }),
    ]);

    const averageFingerprints = avgPerStream.length > 0
      ? avgPerStream.reduce((sum, s) => sum + s._count, 0) / avgPerStream.length
      : 0;

    return {
      totalFingerprints,
      totalStreams,
      averageFingerprints: Math.round(averageFingerprints),
      streamsWithFingerprints: avgPerStream.length,
    };
  }
}