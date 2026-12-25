import {
  validateGenerateQr,
  validateUpdateQrStatus,
  validateCreateServiceType,
  validateCreateEventService,
  validateScanService,
} from '../validators/qrServiceValidator.js';
import {
  generateQrForRegistration,
  getQrByToken,
  changeQrStatus,
  listServiceTypes,
  createServiceType,
  listEventServices,
  createEventService,
  scanAndRedeemService,
  listUsageLogs,
} from '../services/qrServiceService.js';

export async function generateQr(req, res) {
  try {
    const errors = validateGenerateQr(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }
    const qr = await generateQrForRegistration({
      registration_id: Number(req.body.registration_id),
      expires_at: req.body.expires_at || null,
    });
    return res.status(201).json({ success: true, data: qr });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function lookupQrByToken(req, res) {
  try {
    const qr = await getQrByToken(req.params.token);
    if (!qr) {
      return res.status(404).json({ success: false, state: 'INVALID', message: 'QR not found.' });
    }
    return res.json({ success: true, data: qr });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function updateQrStatusHandler(req, res) {
  try {
    const errors = validateUpdateQrStatus(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }
    const updated = await changeQrStatus(Number(req.params.id), req.body.status);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'QR code not found.' });
    }
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getServiceTypes(req, res) {
  try {
    const data = await listServiceTypes();
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function addServiceType(req, res) {
  try {
    const errors = validateCreateServiceType(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }
    const data = await createServiceType(req.body);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getEventServices(req, res) {
  try {
    const eventId = req.query.event_id ? Number(req.query.event_id) : null;
    const data = await listEventServices(eventId);
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function addEventService(req, res) {
  try {
    const errors = validateCreateEventService(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }
    const data = await createEventService({
      ...req.body,
      event_id: Number(req.body.event_id),
      service_type_id: Number(req.body.service_type_id),
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function scanServiceHandler(req, res) {
  try {
    const errors = validateScanService(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, state: 'INVALID', errors });
    }
    const outcome = await scanAndRedeemService({
      token: req.body.token.trim(),
      event_service_id: Number(req.body.event_service_id),
      operator_user_id: req.body.operator_user_id ? Number(req.body.operator_user_id) : null,
      notes: req.body.notes || null,
    });
    const statusCode = outcome.ok ? 201 : outcome.state === 'ALREADY_USED' ? 409 : 400;
    return res.status(statusCode).json({
      success: outcome.ok,
      state: outcome.state,
      message: outcome.message,
      data: outcome.data || null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, state: 'SERVER_ERROR', message: err.message });
  }
}

export async function getUsageLogs(req, res) {
  try {
    const data = await listUsageLogs({
      eventServiceId: req.query.event_service_id ? Number(req.query.event_service_id) : null,
      registrationId: req.query.registration_id ? Number(req.query.registration_id) : null,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
