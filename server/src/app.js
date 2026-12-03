import express from 'express';
import { env } from './config/env.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import campaignsRoutes from './routes/campaigns.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import schedulingRoutes from './routes/scheduling.routes.js';
import interviewsRoutes from './routes/interviews.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Strict origin check: never allow '*' or echo unknown origins (S3).
  if (env.corsOrigins.length > 0) {
    app.use((req, res, next) => {
      const requestOrigin = req.headers.origin;
      if (requestOrigin && env.corsOrigins.includes(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      }
      if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
      }
      return next();
    });
  }

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', campaignsRoutes);
  app.use('/api/applications', applicationsRoutes);
  app.use('/api/schedule', schedulingRoutes);
  app.use('/api', interviewsRoutes);

  app.use('/api', (req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found.`));
  });

  app.use(errorHandler);
  return app;
}

const app = createApp();
export default app;
