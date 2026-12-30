import { Router } from 'express';
import multer from 'multer';
import { documentController } from './document.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireTenantContext } from '../../middlewares/tenant.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { aiRateLimiter } from '../../middlewares/rate-limit.middleware';
import { TenantRole } from '../../core/constants/permissions';
import { BadRequestError } from '../../core/errors/AppError';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024 // 15 MB
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/markdown',
      'application/json'
    ];

    const isExtensionAllowed = /\.(pdf|docx|doc|txt|md|json)$/i.test(file.originalname);
    if (allowedMimes.includes(file.mimetype) || isExtensionAllowed) {
      cb(null, true);
    } else {
      cb(new BadRequestError('Unsupported file type. Only PDF, DOCX, TXT, and Markdown files are accepted.'));
    }
  }
});

const router = Router();

router.use(authenticate);
router.use(requireTenantContext());

router.get('/', documentController.getDocuments);
router.get('/search', documentController.searchChunks);
router.post('/search', documentController.searchChunks);
router.get('/:id', documentController.getDocumentById);

router.post(
  '/upload',
  aiRateLimiter,
  requireRole([TenantRole.OWNER, TenantRole.ADMIN, TenantRole.PROJECT_MANAGER, TenantRole.MEMBER]),
  upload.single('file'),
  documentController.uploadDocument
);

router.post(
  '/:id/summarize',
  aiRateLimiter,
  requireRole([TenantRole.OWNER, TenantRole.ADMIN, TenantRole.PROJECT_MANAGER, TenantRole.MEMBER]),
  documentController.summarizeDocument
);

router.delete(
  '/:id',
  requireRole([TenantRole.OWNER, TenantRole.ADMIN, TenantRole.PROJECT_MANAGER]),
  documentController.deleteDocument
);

export { router as documentRoutes };
