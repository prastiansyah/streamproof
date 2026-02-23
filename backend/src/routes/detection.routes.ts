import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  detectClip,
  getDetections,
  getDetectionById,
  updateDetectionStatus,
  getDetectionReport,
} from '../controllers/detection.controller';

const router = Router();

// Detect clip
router.post('/detect', authMiddleware, detectClip);

// Get all detections
router.get('/', authMiddleware, getDetections);

// Get detection by ID
router.get('/:id', authMiddleware, getDetectionById);

// Update detection status
router.patch('/:id/status', authMiddleware, updateDetectionStatus);

// Get detection report
router.get('/:id/report', authMiddleware, getDetectionReport);

export default router;