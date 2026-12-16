import { Router } from 'express';
import healthRoutes from './healthRoutes.js';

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

router.use('/api/v1', apiV1);

export default router;
