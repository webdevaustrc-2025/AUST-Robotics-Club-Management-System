/**
 * withTransaction.test.js — Unit Tests for Prisma withTransaction Helper
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { withTransaction } from '../../utils/withTransaction.js'

describe('withTransaction Utility Unit Suite', () => {
  it('delegates to Prisma $transaction and returns callback result on success', async () => {
    let txCalls = 0
    const fakeTx = { adm_tasks: {} }

    const fakePrisma = {
      async $transaction(fn) {
        txCalls += 1
        return fn(fakeTx)
      },
    }

    const result = await withTransaction(async (tx) => {
      assert.equal(tx, fakeTx)
      return 'success_val'
    }, fakePrisma)

    assert.equal(result, 'success_val')
    assert.equal(txCalls, 1)
  })

  it('rethrows errors from inside $transaction', async () => {
    let txCalls = 0
    const fakeTx = { adm_tasks: {} }

    const fakePrisma = {
      async $transaction(fn) {
        txCalls += 1
        return fn(fakeTx)
      },
    }

    await assert.rejects(
      async () => {
        await withTransaction(async () => {
          throw new Error('boom')
        }, fakePrisma)
      },
      /boom/
    )

    assert.equal(txCalls, 1)
  })

  it('runs directly when passed an existing transaction client without $transaction', async () => {
    const fakeTx = { adm_tasks: {} }
    const result = await withTransaction(async (tx) => {
      assert.equal(tx, fakeTx)
      return 42
    }, fakeTx)
    assert.equal(result, 42)
  })
})
