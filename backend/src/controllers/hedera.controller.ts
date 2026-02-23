import { Request, Response } from 'express';
import { HederaService } from '../services/hedera.service';
import { FingerprintService } from '../services/fingerprint.service';
import prisma from '../config/database';

const hederaService = new HederaService();
const fingerprintService = new FingerprintService();

/**
 * Create Hedera topic for a stream
 */
export const createStreamTopic = async (req: Request, res: Response): Promise<void> => {
  try {
    const { streamId } = req.body;

    const stream = await prisma.stream.findUnique({
      where: { id: streamId },
    });

    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }

    // Create Hedera topic
    const topicId = await hederaService.createTopic(
      stream.id, 
      stream.title || 'Untitled Stream'
    );

    // Update stream with topic ID
    await prisma.stream.update({
      where: { id: streamId },
      data: { hederaTopicId: topicId },
    });

    res.json({
      success: true,
      topicId,
      explorerUrl: hederaService.getTopicExplorerUrl(topicId),
    });
  } catch (error: any) {
    console.error('Error creating topic:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Submit demo fingerprints to Hedera
 */
export const submitDemoFingerprints = async (req: Request, res: Response): Promise<void> => {
  try {
    const { streamId, durationSeconds = 60 } = req.body;

    const stream = await prisma.stream.findUnique({
      where: { id: streamId },
    });

    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }

    if (!stream.hederaTopicId) {
      res.status(400).json({ error: 'Stream has no Hedera topic. Create topic first.' });
      return;
    }

    // Generate demo fingerprints
    const fingerprints = fingerprintService.generateBatchFingerprints(
      stream.id,
      durationSeconds,
      10 // Every 10 seconds
    );

    // Submit to Hedera
    const successCount = await hederaService.submitBatchFingerprints(
      stream.hederaTopicId,
      fingerprints.map(fp => ({
        streamId: stream.id,
        ...fp,
      }))
    );

    // Save to database with combinedHash
    await prisma.fingerprint.createMany({
      data: fingerprints.map(fp => {
        const { audioHash, visualHash, combinedHash } = fingerprintService.generateFingerprint(
          stream.id,
          fp.timestampOffset
        );
        
        return {
          streamId: stream.id,
          timestampOffset: fp.timestampOffset,
          audioHash,
          visualHash,
          combinedHash,
          hederaMessageId: stream.hederaTopicId!,
        };
      }),
    });

    // Update stream fingerprint count
    await prisma.stream.update({
      where: { id: streamId },
      data: { totalFingerprints: fingerprints.length },
    });

    res.json({
      success: true,
      fingerprintsGenerated: fingerprints.length,
      fingerprintsSubmitted: successCount,
      topicId: stream.hederaTopicId,
      explorerUrl: hederaService.getTopicExplorerUrl(stream.hederaTopicId),
    });
  } catch (error: any) {
    console.error('Error submitting fingerprints:', error);
    res.status(500).json({ error: error.message });
  }
};