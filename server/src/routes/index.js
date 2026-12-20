import { Router } from 'express';
import authRoutes from './authRoutes.js';
import budgetRoutes from './budgetRoutes.js';
import chatRoutes from './chatRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import healthRoutes from './healthRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import profileRoutes from './profileRoutes.js';
import statementRoutes from './statementRoutes.js';
import transactionRoutes from './transactionRoutes.js';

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
apiV1.use('/', budgetRoutes);
apiV1.use('/', chatRoutes);
apiV1.use('/', dashboardRoutes);
apiV1.use('/', notificationRoutes);
apiV1.use('/', profileRoutes);
apiV1.use('/', statementRoutes);
apiV1.use('/', transactionRoutes);

router.use('/api/v1', apiV1);

export default router;
