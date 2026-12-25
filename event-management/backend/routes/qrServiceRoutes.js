import { Router } from 'express';
import {
  generateQr,
  lookupQrByToken,
  updateQrStatusHandler,
  getServiceTypes,
  addServiceType,
  getEventServices,
  addEventService,
  scanServiceHandler,
  getUsageLogs,
} from '../controllers/qrServiceController.js';

const router = Router();

// QR Codes
router.post('/qr-codes', generateQr);
router.get('/qr-codes/token/:token', lookupQrByToken);
router.patch('/qr-codes/:id/status', updateQrStatusHandler);

// Service Types
router.get('/service-types', getServiceTypes);
router.post('/service-types', addServiceType);

// Event Services
router.get('/event-services', getEventServices);
router.post('/event-services', addEventService);

// Service Scanning & Usage History
router.post('/service-usage/scan', scanServiceHandler);
router.get('/service-usage', getUsageLogs);

export default router;
