import { Router } from 'express'
import * as ctrl from '../controllers/registrationFormController.js'
import * as opsCtrl from '../controllers/operationsController.js'
import * as certCtrl from '../controllers/certificateController.js'

const router = Router()

// NOTE(shared-auth): Global authentication/RBAC middleware will be attached here
// once Shared/Core implements the central auth & permission layer.

// Events listing, creation, details & update
router.get('/', ctrl.listEvents)
router.post('/', opsCtrl.createEvent)
router.get('/:eventId', ctrl.getEvent)
router.put('/:eventId', opsCtrl.updateEvent)

// Event segments lookup (read-only)
router.get('/:eventId/segments', opsCtrl.listSegments)

// Dynamic registration form builder (admin)
router.get('/:eventId/registration-form', ctrl.getRegistrationForm)
router.put('/:eventId/registration-form/fields/reorder', ctrl.reorderFields)
router.post('/:eventId/registration-form/fields', ctrl.createField)
router.put('/:eventId/registration-form/fields/:fieldId', ctrl.updateField)
router.patch('/:eventId/registration-form/fields/:fieldId/status', ctrl.setFieldStatus)
router.delete('/:eventId/registration-form/fields/:fieldId', ctrl.deleteField)

// Field options
router.put('/:eventId/registration-form/fields/:fieldId/options/reorder', ctrl.reorderOptions)
router.post('/:eventId/registration-form/fields/:fieldId/options', ctrl.addOption)
router.put('/:eventId/registration-form/fields/:fieldId/options/:optionId', ctrl.updateOption)
router.patch('/:eventId/registration-form/fields/:fieldId/options/:optionId/status', ctrl.setOptionStatus)
router.delete('/:eventId/registration-form/fields/:fieldId/options/:optionId', ctrl.deleteOption)

// Participant-facing dynamic registration form & answer storage
router.get('/:eventId/registration-form/public', ctrl.getPublicRegistrationForm)
router.post('/:eventId/registrations', ctrl.submitRegistration)
router.get('/:eventId/registration-answers', ctrl.listRegistrationsWithAnswers)

// Event sessions CRUD (evt_event_sessions)
router.get('/:eventId/sessions', opsCtrl.listSessions)
router.post('/:eventId/sessions', opsCtrl.createSession)
router.put('/:eventId/sessions/:sessionId', opsCtrl.updateSession)
router.patch('/:eventId/sessions/:sessionId/status', opsCtrl.setSessionStatus)
router.delete('/:eventId/sessions/:sessionId', opsCtrl.deleteSession)

// Event staff assignment (evt_event_staff)
router.get('/:eventId/staff', opsCtrl.listStaff)
router.get('/:eventId/staff/options', opsCtrl.getStaffOptions)
router.post('/:eventId/staff', opsCtrl.assignStaff)
router.patch('/:eventId/staff/:eventStaffId/status', opsCtrl.setStaffStatus)

// Event attendance / check-in / check-out (evt_attendance)
router.get('/:eventId/sessions/:sessionId/attendance', opsCtrl.getSessionAttendance)
router.post('/:eventId/sessions/:sessionId/attendance/check-in', opsCtrl.checkIn)
router.post('/:eventId/sessions/:sessionId/attendance/check-out', opsCtrl.checkOut)
router.put('/:eventId/sessions/:sessionId/attendance/:registrationId', opsCtrl.setAttendanceStatus)

// Certificate eligibility & business records (evt_certificate_eligibility, evt_certificates)
router.get('/:eventId/certificates/eligibility', certCtrl.getEligibilityOverview)
router.post('/:eventId/certificates/eligibility/evaluate', certCtrl.evaluateEventEligibility)
router.post('/:eventId/certificates/eligibility', certCtrl.saveEligibility)
router.get('/:eventId/certificates', certCtrl.listCertificates)
router.post('/:eventId/certificates', certCtrl.issueCertificate)
router.patch('/:eventId/certificates/:certificateId/status', certCtrl.setCertificateStatus)
router.get('/:eventId/certificates/:certificateId/download', certCtrl.getCertificateDownload)

// Participant portal certificate lookup
router.get('/:eventId/portal/certificates', certCtrl.getPortalCertificates)

export default router
