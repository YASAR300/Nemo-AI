import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuerySchema } from '../validators/dashboardValidators.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', validate(dashboardQuerySchema), getDashboard);

export default router;
