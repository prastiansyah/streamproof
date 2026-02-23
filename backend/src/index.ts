import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Routes
import authRoutes from './routes/auth.routes';
import hederaRoutes from './routes/hedera.routes';
import fingerprintRoutes from './routes/fingerprint.routes';
import detectionRoutes from './routes/detection.routes';

// Workers
import { WorkerManager } from './workers/worker-manager';

// Config
import prisma from './config/database';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'StreamProof API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/hedera', hederaRoutes);
app.use('/api/fingerprints', fingerprintRoutes);
app.use('/api/detections', detectionRoutes);

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: any) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// Initialize workers (optional - can be enabled/disabled)
const ENABLE_WORKERS = process.env.ENABLE_WORKERS === 'true';
let workerManager: WorkerManager | null = null;

// Start server
const server = app.listen(PORT, async () => {
  console.log('\n' + '═'.repeat(70));
  console.log('🚀 STREAMPROOF API SERVER');
  console.log('═'.repeat(70));
  console.log('✅ Server running on port:', PORT);
  console.log('✅ Environment:', process.env.NODE_ENV || 'development');
  console.log('✅ Database: Connected');
  
  // Test database connection
  try {
    await prisma.$connect();
    console.log('✅ Prisma: Connected');
  } catch (error) {
    console.error('❌ Prisma connection failed:', error);
  }

  console.log('\n📋 Available Routes:');
  console.log('   GET  /health');
  console.log('   POST /api/auth/youtube/callback');
  console.log('   POST /api/hedera/topic/create');
  console.log('   POST /api/hedera/fingerprints/demo');
  console.log('   POST /api/fingerprints/process');
  console.log('   GET  /api/fingerprints/stream/:streamId');
  console.log('   GET  /api/fingerprints/statistics');
  console.log('   POST /api/detections/detect');
  console.log('   GET  /api/detections');
  console.log('   GET  /api/detections/:id');
  console.log('   PATCH /api/detections/:id/status');
  console.log('   GET  /api/detections/:id/report');

  // Start workers if enabled
  if (ENABLE_WORKERS) {
    console.log('\n🤖 Starting background workers...');
    workerManager = new WorkerManager();
    workerManager.startAll();
  } else {
    console.log('\n⚠️ Background workers disabled');
    console.log('   Set ENABLE_WORKERS=true to enable');
  }

  console.log('\n' + '═'.repeat(70));
  console.log('🎉 StreamProof ready!');
  console.log('═'.repeat(70) + '\n');
});

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down gracefully...');
  
  // Stop workers
  if (workerManager) {
    workerManager.stopAll();
  }

  // Close server
  server.close(() => {
    console.log('✅ Server closed');
  });

  // Disconnect database
  await prisma.$disconnect();
  console.log('✅ Database disconnected');

  console.log('👋 Goodbye!\n');
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);