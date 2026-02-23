import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  processVideo,
  getStreamFingerprints,
  getFingerprintStatistics,
} from '../controllers/fingerprint.controller';

const router = Router();

// Process video and generate fingerprints
router.post('/process', authMiddleware, processVideo);

// Get fingerprints for a stream
router.get('/stream/:streamId', authMiddleware, getStreamFingerprints);

// Get fingerprint statistics
router.get('/statistics', authMiddleware, getFingerprintStatistics);

export default router;