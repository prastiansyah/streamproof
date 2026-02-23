import { Request, Response } from 'express';
import { YouTubeVideoProcessor } from '../services/youtube-video-processor.service';
import { FingerprintStorageService } from '../services/database/fingerprint-storage.service';
import prisma from '../config/database';
import { YouTubeAPIService } from '../services/youtube-api.service';

const processor = new YouTubeVideoProcessor();
const storage = new FingerprintStorageService();
const youtubeAPI = new YouTubeAPIService();

export const processVideo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { videoUrl, maxDuration, interval, streamId } = req.body;

    if (!videoUrl) {
      res.status(400).json({ error: 'videoUrl is required' });
      return;
    }

    console.log('📹 Processing video:', videoUrl);

    const userId = (req as any).userId;

    // Get user with YouTube info
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { 
        youtubeAccessToken: true,
        youtubeChannelId: true,
      }
    });

    if (!user || !user.youtubeAccessToken || !user.youtubeChannelId) {
      res.status(401).json({ error: 'YouTube account not connected' });
      return;
    }

    // OWNERSHIP CHECK
    try {
      console.log('🔍 Verifying video ownership...');
      
      const videoId = youtubeAPI.extractVideoId(videoUrl);
      const videoDetails = await youtubeAPI.getVideoDetails(videoId, user.youtubeAccessToken);

      console.log('📺 Video channel:', videoDetails.channelId);
      console.log('👤 User channel:', user.youtubeChannelId);

      if (videoDetails.channelId !== user.youtubeChannelId) {
        res.status(403).json({ 
          error: 'Unauthorized: You can only protect videos from your own channel',
          details: {
            videoChannel: videoDetails.channelTitle,
            yourChannel: 'Connected account',
          }
        });
        return;
      }

      console.log('✅ Ownership verified!');
    } catch (error: any) {
      console.error('❌ Ownership verification failed:', error.message);
      res.status(400).json({ 
        error: 'Failed to verify video ownership',
        details: error.message,
      });
      return;
    }

    // Continue with existing code...
    const result = await processor.processVideo(videoUrl, {
      maxDuration: maxDuration || 300,
      interval: interval || 10,
      streamId,
    });

    // ... rest of existing code
    const stream = await prisma.stream.upsert({
      where: { youtubeVideoId: result.videoId },
      update: {
        totalFingerprints: {
          increment: result.fingerprints.length,
        },
      },
      create: {
        id: result.fingerprints[0].streamId,
        userId: userId,
        youtubeVideoId: result.videoId,
        title: result.title,
        status: 'ended',
        startedAt: new Date(),
        totalFingerprints: 0,
      },
    });

    console.log('✅ Stream created:', stream.id);

    await storage.saveFingerprintsBatch(result.fingerprints);

    await prisma.stream.update({
      where: { id: stream.id },
      data: {
        totalFingerprints: result.fingerprints.length,
      },
    });

    res.json({
      success: true,
      stream: {
        id: stream.id,
        title: stream.title,
        videoId: result.videoId,
      },
      fingerprints: {
        count: result.fingerprints.length,
        duration: result.processedDuration,
        processingTime: result.processingTime,
      },
    });

  } catch (error: any) {
    console.error('Error processing video:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getStreamFingerprints = async (req: Request, res: Response): Promise<void> => {
  try {
    const { streamId } = req.params;

    // Use Prisma directly instead of storage service
    const fingerprints = await prisma.fingerprint.findMany({
      where: { streamId },
      orderBy: { timestampOffset: 'asc' },
    });

    res.json({
      success: true,
      streamId,
      count: fingerprints.length,
      fingerprints,
    });

  } catch (error: any) {
    console.error('Error fetching fingerprints:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getFingerprintStatistics = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).userId;

    const stats = await prisma.stream.aggregate({
      where: { userId },
      _count: { id: true },
      _sum: { totalFingerprints: true },
    });

    res.json({
      success: true,
      statistics: {
        totalStreams: stats._count.id || 0,
        totalFingerprints: stats._sum.totalFingerprints || 0,
      },
    });

  } catch (error: any) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ error: error.message });
  }
};