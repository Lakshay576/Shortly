import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';

import authRoutes from './routes/auth.routes';
import urlRoutes from './routes/url.routes';
import redirectRoutes from './routes/redirect.routes';
import verificationRoutes from './routes/verification.routes';
import adminRoutes from './routes/admin.routes';
import healthRoutes from './routes/health.routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalLimiter } from './middleware/rateLimiter';
import { logger } from './utils/logger';

const app = express();

// Trust the first proxy hop (Nginx in front of this in production) so
// req.ip reflects the real client IP instead of the proxy's.
app.set('trust proxy', 1);

// app.use(helmet());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10kb' })); // small limit — this API doesn't need large bodies
app.use(
  morgan('combined', {
    stream: { write: (msg: string) => logger.info(msg.trim()) },
  })
);

app.use('/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/urls', generalLimiter, urlRoutes);
app.use('/api/verify', verificationRoutes);
app.use('/api/admin', adminRoutes);

app.use('/', redirectRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;