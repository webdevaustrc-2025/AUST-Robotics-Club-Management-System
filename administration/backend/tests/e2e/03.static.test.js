/**
 * 03.static.test.js — Phase B4 Cross-Cutting: Static Source Scans
 *
 * X4: Module boundary scan — no import of event-management; no evt_ token; DB calls only in repositories/
 * X5: Prisma ORM safety scan — no raw SQL (.query(), $queryRaw, $executeRaw) in production source
 * X10: No position name hardcoding in production source under administration/backend/ (excluding tests)
 *
 * These tests run against source files on disk — no test database required.
 */

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join, extname, relative, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
// tests/e2e/ → ../../ → administration/backend/
const ADM_BACKEND = join(__dirname, '..', '..')

/**
 * Walks a directory tree and returns all .js files matching filter.
 */
async function walkJs(dir, filter = () => true) {
  const files = []
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await walkJs(full, filter)))
    } else if (entry.isFile() && extname(entry.name) === '.js' && filter(full)) {
      files.push(full)
    }
  }
  return files
}

function isTestFile(absPath) {
  return absPath.includes('/tests/')
}

function isRepositoryFile(absPath) {
  return absPath.includes('/repositories/')
}

function isTransactionHelper(absPath) {
  return absPath.endsWith('utils/withTransaction.js')
}

describe('B4: X4 Module Boundary Scan', () => {
  test('X4-a: No import from event-management in administration/backend/', async () => {
    const files = await walkJs(ADM_BACKEND, (f) => !isTestFile(f))
    const violations = []

    for (const file of files) {
      const content = await readFile(file, 'utf8')
      const lines = content.split('\n')
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        if (
          (trimmed.startsWith('import ') || trimmed.startsWith('require(')) &&
          line.includes('event-management')
        ) {
          violations.push({ file: relative(ADM_BACKEND, file), line: i + 1, content: trimmed })
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `X4-a: found event-management imports in administration/backend/:\n${JSON.stringify(violations, null, 2)}`
    )
  })

  test('X4-b: No evt_ table names in administration/backend/ production source', async () => {
    const files = await walkJs(ADM_BACKEND, (f) => !isTestFile(f))
    const violations = []

    for (const file of files) {
      const content = await readFile(file, 'utf8')
      const lines = content.split('\n')
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        if (/\bevt_/.test(line)) {
          violations.push({ file: relative(ADM_BACKEND, file), line: i + 1, content: line.trim() })
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `X4-b: found evt_ table references in production source:\n${JSON.stringify(violations, null, 2)}`
    )
  })

  test('X4-c: Prisma model/DB calls only in repositories/, taskAccess.js, and withTransaction.js', async () => {
    const files = await walkJs(ADM_BACKEND, (f) => !isTestFile(f))
    const violations = []

    for (const file of files) {
      if (
        isRepositoryFile(file) ||
        isTransactionHelper(file) ||
        file.endsWith('services/taskAccess.js')
      ) {
        continue
      }

      const content = await readFile(file, 'utf8')
      const lines = content.split('\n')
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue

        if (/\.adm_|\$transaction\s*\(|\$queryRaw|\$executeRaw|\.query\s*\(/.test(line)) {
          violations.push({ file: relative(ADM_BACKEND, file), line: i + 1, content: trimmed })
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `X4-c: DB calls found outside repositories/ in production source:\n${JSON.stringify(violations, null, 2)}`
    )
  })
})

describe('B4: X5 Prisma ORM Compliance — No Raw SQL in Production Source', () => {
  test('X5: No raw .query(), $queryRaw, or $executeRaw calls in administration/backend/ production source', async () => {
    const files = await walkJs(ADM_BACKEND, (f) => !isTestFile(f))
    const violations = []

    for (const file of files) {
      const content = await readFile(file, 'utf8')
      const lines = content.split('\n')
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue

        if (/(\.query\s*\(|\$queryRaw|\$executeRaw)/.test(line)) {
          violations.push({
            file: relative(ADM_BACKEND, file),
            line: i + 1,
            content: trimmed,
          })
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `X5: found raw SQL calls in production source:\n${JSON.stringify(violations, null, 2)}`
    )
  })
})

describe('B4: X10 No Position Name Hardcoding in Production Source', () => {
  const POSITION_NAMES_TO_REJECT = [
    'President',
    'Vice President',
    'General Secretary',
    'Joint Secretary',
    'Director',
    'Assistant Director',
    'Deputy Executive',
    'Senior Sub Executive',
    'Sub Executive',
    'Unranked Position',
  ]

  test('X10: Position names do not appear as string literals in production source', async () => {
    const files = await walkJs(ADM_BACKEND, (f) => !isTestFile(f))
    const violations = []

    for (const file of files) {
      const content = await readFile(file, 'utf8')
      const lines = content.split('\n')

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue

        for (const posName of POSITION_NAMES_TO_REJECT) {
          if (
            line.includes(`'${posName}'`) ||
            line.includes(`"${posName}"`) ||
            line.includes(`\`${posName}\``)
          ) {
            violations.push({
              file: relative(ADM_BACKEND, file),
              line: i + 1,
              posName,
              content: trimmed,
            })
          }
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `X10: position name string literals found in production source:\n${JSON.stringify(violations, null, 2)}`
    )
  })
})
