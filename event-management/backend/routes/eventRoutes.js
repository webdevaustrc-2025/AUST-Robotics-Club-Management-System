import { Router } from 'express'
import * as ctrl from '../controllers/registrationFormController.js'

const router = Router()

// Events listing & details
router.get('/', ctrl.listEvents)
router.get('/:eventId', ctrl.getEvent)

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

export default router
