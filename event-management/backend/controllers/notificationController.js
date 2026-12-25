import * as notificationService from '../services/notificationService.js';

export const createNotification = async (req, res) => {
  try {
    const record = await notificationService.triggerNotificationEvent(req.body);
    return res.status(201).json({
      success: true,
      message: 'Notification event triggered successfully.',
      data: record,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create notification event.',
      error: err.message,
    });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const records = await notificationService.listNotificationEvents(req.query);
    return res.json({
      success: true,
      data: records,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch notification events.',
      error: err.message,
    });
  }
};

export const getNotificationById = async (req, res) => {
  try {
    const record = await notificationService.getNotificationEventById(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Notification event not found.' });
    }
    return res.json({ success: true, data: record });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch notification event.',
      error: err.message,
    });
  }
};

export const patchNotificationStatus = async (req, res) => {
  try {
    const { status, message_id } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: 'status is required.' });
    }

    const updated = await notificationService.linkMessageAndUpdateStatus(req.params.id, {
      status,
      message_id,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notification event not found.' });
    }

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update notification event status.',
      error: err.message,
    });
  }
};
