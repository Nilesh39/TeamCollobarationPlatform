import { Router } from 'express';
import { healthController } from './health.controller';

const router = Router();

router.get('/', (req, res) => healthController.getHealth(req, res));
router.get('/live', (req, res) => healthController.getLive(req, res));
router.get('/ready', (req, res) => healthController.getReady(req, res));

export { router as healthRoutes };
