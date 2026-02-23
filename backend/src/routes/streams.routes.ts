import { Router } from 'express';

const router = Router();

// TODO: Implement streams routes
router.get('/', (_req, res) => {
  res.json({ message: 'Get streams endpoint - coming soon' });
});

export default router;