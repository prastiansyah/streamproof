import { Router } from 'express';
import { createStreamTopic, submitDemoFingerprints } from '../controllers/hedera.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

// Create Hedera topic for stream
router.post('/topic/create', authMiddleware, createStreamTopic);

// Submit demo fingerprints
router.post('/fingerprints/demo', authMiddleware, submitDemoFingerprints);

export default router;