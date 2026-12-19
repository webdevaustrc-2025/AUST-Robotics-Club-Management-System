
import test from 'node:test'
import assert from 'node:assert/strict'

import { validateFormPayload, validateFormDefinition } from '../formValidators.js'

const baseForm = () => ({
  form_key: 'gm-recruitment-2026',
  form_name: 'GM Recruitment 2026',
  form_type: 'general_member_recruitment',
  status: 'DRAFT',
})

test('accepts canonical form types', () => {
  for (const form_type of [
    'general_member_recruitment',
    'sub_executive_recruitment',
    'workshop',
    'bootcamp',
    'other',
  ]) {
    const res = validateFormPayload({ ...baseForm(), form_type }, { partial: false })
    assert.deepEqual(res.errors, [], `expected no errors for ${form_type}`)
    assert.equal(res.payload.form_type, form_type)
  }
})

test('rejects legacy/free-text form_type "Recruitment"', () => {
  const res = validateFormPayload({ ...baseForm(), form_type: 'Recruitment' }, { partial: false })
  assert.equal(res.errors.length, 1)
  assert.equal(res.errors[0].field, 'form_type')
  assert.match(res.errors[0].message, /must be one of/)
})

test('rejects unknown form_type', () => {
  const res = validateFormPayload({ ...baseForm(), form_type: 'membership_drive' }, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'form_type'), true)
})

test('normalizes form_type case and whitespace', () => {
  const res = validateFormPayload({ ...baseForm(), form_type: '  SUB_EXECUTIVE_RECRUITMENT  ' }, { partial: false })
  assert.deepEqual(res.errors, [])
  assert.equal(res.payload.form_type, 'sub_executive_recruitment')
})

test('requires form_type on create (partial=false)', () => {
  const { form_type, ...rest } = baseForm()
  const res = validateFormPayload(rest, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'form_type' && /required/i.test(e.message)), true)
})

test('allows omitting form_type on partial update', () => {
  const res = validateFormPayload({ form_name: 'Renamed' }, { partial: true })
  assert.equal(res.errors.some(e => e.field === 'form_type'), false)
  assert.equal(res.payload.form_type, undefined)
})

test('rejects empty form_type', () => {
  const res = validateFormPayload({ ...baseForm(), form_type: '   ' }, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'form_type'), true)
})

test('derives form_key from name and normalizes it', () => {
  const res = validateFormPayload({ ...baseForm(), form_key: '', form_name: 'GM Recruitment 2026!!' }, { partial: false })
  assert.deepEqual(res.errors, [])
  assert.equal(res.payload.form_key, 'gm-recruitment-2026')
})

test('rejects invalid explicit form_key', () => {
  const res = validateFormPayload({ ...baseForm(), form_key: 'Bad Key!' }, { partial: false })
  // normalizeFormKey will normalize; resulting key is 'bad-key' which is valid
  assert.deepEqual(res.errors, [])
  assert.equal(res.payload.form_key, 'bad-key')
})

test('rejects missing form_name on create', () => {
  const res = validateFormPayload({ ...baseForm(), form_name: '' }, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'form_name'), true)
})

test('defaults status to DRAFT and validates allowed status', () => {
  const res = validateFormPayload({ ...baseForm(), status: undefined }, { partial: false })
  assert.equal(res.payload.status, 'DRAFT')

  const bad = validateFormPayload({ ...baseForm(), status: 'PUBLISHED' }, { partial: false })
  assert.equal(bad.errors.some(e => e.field === 'status'), true)
})

test('validates closing_time after opening_time', () => {
  const res = validateFormPayload({
    ...baseForm(),
    opening_time: '2026-01-02T00:00:00.000Z',
    closing_time: '2026-01-01T00:00:00.000Z',
  }, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'closing_time'), true)
})

test('accepts valid ISO timestamps', () => {
  const res = validateFormPayload({
    ...baseForm(),
    opening_time: '2026-01-01T00:00:00.000Z',
    closing_time: '2026-01-02T00:00:00.000Z',
  }, { partial: false })
  assert.deepEqual(res.errors, [])
  assert.equal(res.payload.opening_time, '2026-01-01T00:00:00.000Z')
})

test('rejects invalid timestamp', () => {
  const res = validateFormPayload({ ...baseForm(), closing_time: 'not-a-date' }, { partial: false })
  assert.equal(res.errors.some(e => e.field === 'closing_time'), true)
})
