import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { env } from './config/env.ts';
import app from './app.ts';
import { connectMongo, disconnectFromMongoDB } from './mongo.ts';
import { ensureAdminAccount } from './models/adminSeed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  await connectMongo();
  await ensureAdminAccount();

  if (!env.isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '../dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`CarNhomes server listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectFromMongoDB();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

if (!env.isVercel) {
  startServer().catch((err) => {
    console.error('Failed to start CarNhomes server:', err);
    process.exit(1);
  });
}

export default app;
