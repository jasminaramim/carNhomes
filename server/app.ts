import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.ts';
import { mongoReadyMiddleware } from './middleware/mongoReady.ts';
import { apiRateLimiter } from './middleware/rateLimit.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import apiRouter from './routes/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(express.json({ limit: '10mb' }));

// Serve locally uploaded images from public/uploads/ (local dev / non-serverless)
const uploadsDir = path.resolve(__dirname, '../public/uploads');
if (!env.isVercel) {
  try {
    fs.mkdirSync(uploadsDir, { recursive: true });
    app.use('/uploads', express.static(uploadsDir));
  } catch {
    // Ignore read-only filesystem errors in serverless environments
  }
}

// General API rate limiting + lazy MongoDB connection + API routes
app.use('/api', apiRateLimiter, mongoReadyMiddleware, apiRouter);

// Global error handler for API errors
app.use('/api', errorHandler);

export default app;
