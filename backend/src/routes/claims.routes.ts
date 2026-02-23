import { Router } from 'express';

const router = Router();

// TODO: Implement claims routes
router.get('/', (_req, res) => {
  res.json({ message: 'Get claims endpoint - coming soon' });
});

export default router;