import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import {
  helmetMiddleware,
  corsMiddleware,
  apiLimiter,
  sanitizeRequestMiddleware,
  csrfProtection,
  errorHandler,
} from './middleware/security.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import billingRoutes from './routes/billing.routes.js';
import shopRoutes from './routes/shop.routes.js';
import inventoryRoutes from './routes/inventory.routes.js';
import workforceRoutes from './routes/workforce.routes.js';
import posReportsRoutes from './routes/posReports.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(apiLimiter);

  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        if (req.originalUrl === '/api/billing/webhook') {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(cookieParser());
  app.use(sanitizeRequestMiddleware);
  app.use(csrfProtection);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      dbConnected: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/public', (_req, res) => {
    res.json({
      appName: 'SmartStock',
      supportEmail: env.supportEmail,
      supportPhone: env.supportPhone,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/shops', shopRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/workforce', workforceRoutes);
  app.use('/api', posReportsRoutes);

  // app.use('/api/*', (_req, res) => {
  //   res.status(404).json({ error: 'API endpoint not found' });
  // });
  app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

  app.use(errorHandler);

  return app;
}
