import express from 'express';
import {
  createNotification,
  getNotifications,
  getNotificationById,
  patchNotificationStatus,
} from '../controllers/notificationController.js';
import { validateCreateNotification } from '../validators/notificationValidator.js';

const router = express.Router();

router.post('/', validateCreateNotification, createNotification);
router.get('/', getNotifications);
router.get('/:id', getNotificationById);
router.patch('/:id/status', patchNotificationStatus);

export default router;
