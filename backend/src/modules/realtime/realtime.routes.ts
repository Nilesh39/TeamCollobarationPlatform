import { Router } from 'express';
import { realtimeController } from './realtime.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireTenantContext } from '../../middlewares/tenant.middleware';

const router = Router();

// Stream SSE events (validates Bearer header or ?token= JWT internally)
router.get('/stream', (req, res, next) => {
  try {
    realtimeController.streamEvents(req, res);
  } catch (err) {
    next(err);
  }
});

// Authenticated tenant-scoped test broadcast
router.post(
  '/trigger-test',
  authenticate,
  requireTenantContext(),
  (req, res) => realtimeController.triggerTestNotification(req, res)
);

export { router as realtimeRoutes };
