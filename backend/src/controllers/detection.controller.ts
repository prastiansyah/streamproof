import { Request, Response } from 'express';
import { ClipDetector } from '../services/detection/clip-detector.service';
import prisma from '../config/database';

const detector = new ClipDetector();

export const detectClip = async (req: Request, res: Response): Promise<void> => {
  try {
    const { clipUrl, threshold } = req.body;
    const userId = (req as any).userId;

    if (!clipUrl) {
      res.status(400).json({ error: 'clipUrl is required' });
      return;
    }

    console.log('🔍 Detecting clip:', clipUrl);

    // Get user's access token
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { youtubeAccessToken: true },
    });

    // Detect clip
    const result = await detector.detectClip(clipUrl, {
      threshold: threshold || 70,
      userId,
      accessToken: user?.youtubeAccessToken || undefined,
    });

    res.json({
      success: true,
      detection: result,
    });

  } catch (error: any) {
    console.error('Error detecting clip:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getDetections = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).userId;

    const detections = await prisma.detection.findMany({
      where: { userId },
      orderBy: { detectedAt: 'desc' },
      include: {
        stream: {
          select: {
            title: true,
            youtubeVideoId: true,
          },
        },
      },
    });

    res.json({
      success: true,
      detections: detections.map(d => ({
        id: d.id,
        clipUrl: d.youtubeShortsUrl,
        clipVideoId: d.youtubeShortsId,
        streamTitle: d.stream.title || 'Unknown',
        confidence: Number(d.matchConfidence),
        status: d.status,
        estimatedRevenue: Number(d.estimatedRevenue),
        detectedAt: d.detectedAt,
      })),
    });

  } catch (error: any) {
    console.error('Error fetching detections:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getDetectionById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;

    const detection = await prisma.detection.findFirst({
      where: { 
        id,
        userId,
      },
      include: {
        stream: {
          select: {
            title: true,
            youtubeVideoId: true,
          },
        },
      },
    });

    if (!detection) {
      res.status(404).json({ error: 'Detection not found' });
      return;
    }

    res.json({
      success: true,
      detection: {
        id: detection.id,
        clipUrl: detection.youtubeShortsUrl,
        clipVideoId: detection.youtubeShortsId,
        streamTitle: detection.stream.title || 'Unknown',
        confidence: Number(detection.matchConfidence),
        status: detection.status,
        estimatedRevenue: Number(detection.estimatedRevenue),
        detectedAt: detection.detectedAt,
      },
    });

  } catch (error: any) {
    console.error('Error fetching detection:', error);
    res.status(500).json({ error: error.message });
  }
};

export const updateDetectionStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = (req as any).userId;

    const detection = await prisma.detection.findFirst({
      where: { id, userId },
    });

    if (!detection) {
      res.status(404).json({ error: 'Detection not found' });
      return;
    }

    const updated = await prisma.detection.update({
      where: { id },
      data: { status },
    });

    res.json({
      success: true,
      detection: updated,
    });

  } catch (error: any) {
    console.error('Error updating detection:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getDetectionReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;

    const detection = await prisma.detection.findFirst({
      where: { id, userId },
      include: {
        stream: true,
      },
    });

    if (!detection) {
      res.status(404).json({ error: 'Detection not found' });
      return;
    }

    res.json({
      success: true,
      report: {
        detectionId: detection.id,
        clipUrl: detection.youtubeShortsUrl,
        clipVideoId: detection.youtubeShortsId,
        originalTitle: detection.stream.title || 'Unknown',
        originalUrl: `https://youtube.com/watch?v=${detection.stream.youtubeVideoId}`,
        confidence: Number(detection.matchConfidence),
        estimatedRevenue: Number(detection.estimatedRevenue),
        status: detection.status,
        detectedAt: detection.detectedAt,
        recommendation: Number(detection.matchConfidence) >= 70
          ? 'File copyright claim on YouTube'
          : 'No action needed',
      },
    });

  } catch (error: any) {
    console.error('Error generating report:', error);
    res.status(500).json({ error: error.message });
  }
};