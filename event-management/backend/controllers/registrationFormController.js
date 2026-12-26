import * as service from '../services/registrationFormService.js'

function parseId(value, name = 'id') {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error(`Invalid ${name}.`)
    err.statusCode = 400
    throw err
  }
  return id
}

function handleError(res, error) {
  const status = error.statusCode || 500
  if (status >= 500) {
    console.error('[EventRegistrationFormError]', error)
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : error.message,
    ...(error.details ? { details: error.details } : {}),
  })
}

export async function listEvents(req, res) {
  try {
    const events = await service.listEvents()
    res.json({ events })
  } catch (error) {
    handleError(res, error)
  }
}

export async function getEvent(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const event = await service.getEvent(eventId)
    res.json({ event })
  } catch (error) {
    handleError(res, error)
  }
}

export async function getRegistrationForm(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.getRegistrationForm(eventId, { publicOnly: false })
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}

export async function getPublicRegistrationForm(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.getRegistrationForm(eventId, { publicOnly: true })
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}

export async function createField(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const field = await service.createField(eventId, req.body || {})
    res.status(201).json({ field })
  } catch (error) {
    handleError(res, error)
  }
}

export async function updateField(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const field = await service.updateField(eventId, fieldId, req.body || {})
    res.json({ field })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setFieldStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const field = await service.setFieldStatus(eventId, fieldId, req.body?.status)
    res.json({ field })
  } catch (error) {
    handleError(res, error)
  }
}

export async function deleteField(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const result = await service.deleteField(eventId, fieldId)
    res.json(result)
  } catch (error) {
    handleError(res, error)
  }
}

export async function reorderFields(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fields = await service.reorderFields(eventId, req.body?.items)
    res.json({ fields })
  } catch (error) {
    handleError(res, error)
  }
}

export async function addOption(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const option = await service.addOption(eventId, fieldId, req.body || {})
    res.status(201).json({ option })
  } catch (error) {
    handleError(res, error)
  }
}

export async function updateOption(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const optionId = parseId(req.params.optionId, 'optionId')
    const option = await service.updateOption(eventId, fieldId, optionId, req.body || {})
    res.json({ option })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setOptionStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const optionId = parseId(req.params.optionId, 'optionId')
    const option = await service.setOptionStatus(eventId, fieldId, optionId, req.body?.active)
    res.json({ option })
  } catch (error) {
    handleError(res, error)
  }
}

export async function reorderOptions(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const field = await service.reorderOptions(eventId, fieldId, req.body?.items)
    res.json({ field })
  } catch (error) {
    handleError(res, error)
  }
}

export async function deleteOption(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const fieldId = parseId(req.params.fieldId, 'fieldId')
    const optionId = parseId(req.params.optionId, 'optionId')
    const result = await service.deleteOption(eventId, fieldId, optionId)
    res.json(result)
  } catch (error) {
    handleError(res, error)
  }
}

export async function submitRegistration(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const result = await service.submitRegistration(eventId, req.body || {})
    res.status(201).json(result)
  } catch (error) {
    handleError(res, error)
  }
}

export async function listRegistrationsWithAnswers(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.listRegistrationsWithAnswers(eventId)
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}
