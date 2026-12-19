import { Router } from 'express';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import healthRoutes from './healthRoutes.js';
import profileRoutes from './profileRoutes.js';
import statementRoutes from './statementRoutes.js';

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
apiV1.use('/', dashboardRoutes);
apiV1.use('/', profileRoutes);
apiV1.use('/', statementRoutes);

router.use('/api/v1', apiV1);

export default router;
