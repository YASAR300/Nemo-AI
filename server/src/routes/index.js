import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';
import profileRoutes from './profileRoutes.js';

const router = Router();

router.use('/health', healthRoutes);

const apiV1 = Router();
apiV1.get('/', (_req, res) => {
  res.json({
    name: 'Nemo API',
    version: 'v1',
    status: 'ok',
  });
});

apiV1.use('/auth', authRoutes);
apiV1.use('/', profileRoutes);

router.use('/api/v1', apiV1);

export default router;
