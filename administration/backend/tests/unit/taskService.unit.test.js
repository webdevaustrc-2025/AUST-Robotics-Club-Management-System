import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import * as taskStatusHistoryRepository from '../../repositories/taskStatusHistoryRepository.js'
import * as taskRepository from '../../repositories/taskRepository.js'
import { createTask, transitionTaskStatus } from '../../services/taskService.js'

describe('Task Service Unit & Invariant Tests', () => {
  test('F6-T12: taskStatusHistoryRepository exports only create and findByTaskId', () => {
    const exportedKeys = Object.keys(taskStatusHistoryRepository).sort()
    assert.deepEqual(exportedKeys, ['create', 'findByTaskId'])
  })

  test('F4-T9: taskRepository.update allowlists columns and ignores hostile or non-allowlisted properties', async () => {
    const updateCalls = []
    const mockDb = {
      adm_tasks: {
        async update(args) {
          updateCalls.push(args)
          return { task_id: 1n, task_title: args.data.task_title }
        },
      },
    }

    // Hostile attempt to inject columns or forbidden fields
    const hostilePayload = {
      task_title: 'Safe Title',
      status: 'DONE',
      completed_at: new Date().toISOString(),
      assigner_membership_id: 999,
      panel_term_id: 123,
      "task_title = 'x', status": 'pwned',
      'admin = TRUE; --': 'bad',
    }

    await taskRepository.update(mockDb, 1, hostilePayload)

    assert.equal(updateCalls.length, 1)
    assert.deepEqual(updateCalls[0].where, { task_id: 1n })
    assert.deepEqual(updateCalls[0].data, { task_title: 'Safe Title' })
  })

  test('F2-T13: createTask rolls back transaction if assignee insertion throws', async () => {
    let rolledBack = false
    let committed = false

    const fakeTx = {
      adm_panel_memberships: {
        async findMany(args) {
          // 1. findActiveMembershipsForUser
          if (args.where?.member) {
            return [
              {
                panel_membership_id: 10n,
                panel_term_id: 1n,
                member_id: 5n,
                position_id: 2n,
                team_id: 1n,
                position: {
                  hierarchy_level: 50,
                  can_assign_tasks: true,
                  position_name: 'L1',
                  position_key: 'K1',
                },
                member: { member_name: 'Actor' },
              },
            ]
          }
          // 2. loadTargetsForAssignment
          return [
            {
              panel_membership_id: 20n,
              panel_term_id: 1n,
              member_id: 6n,
              status: 'ACTIVE',
              ended_at: null,
              position: { hierarchy_level: 10 },
            },
          ]
        },
      },
      adm_tasks: {
        async create() {
          return { task_id: 100n }
        },
      },
      adm_task_status_history: {
        async create() {
          return { task_status_history_id: 1n }
        },
      },
      adm_task_assignees: {
        async createMany() {
          throw new Error('Simulated DB error on assignee insert')
        },
      },
    }

    const mockPrisma = {
      async $transaction(fn) {
        try {
          const result = await fn(fakeTx)
          committed = true
          return result
        } catch (err) {
          rolledBack = true
          throw err
        }
      },
    }

    await assert.rejects(
      async () => {
        await createTask(
          {
            userId: 5,
            payload: {
              panel_term_id: 1,
              team_id: 1,
              task_title: 'Test Rollback',
              panel_membership_ids: [20],
            },
          },
          mockPrisma
        )
      },
      {
        name: 'AppError',
      }
    )

    assert.equal(rolledBack, true, 'Transaction should have rolled back')
    assert.equal(committed, false, 'Transaction should not have committed')
  })

  test('F6-T9: transitionTaskStatus rolls back status update if history insert throws', async () => {
    let rolledBack = false
    let committed = false

    const fakeTx = {
      adm_tasks: {
        async findUnique() {
          return {
            task_id: 100n,
            status: 'TODO',
            assigner_membership_id: 10n,
            panel_term_id: 1n,
            team_id: 1n,
          }
        },
        async updateMany() {
          return { count: 1 }
        },
      },
      adm_task_assignees: {
        async findMany() {
          return [
            {
              task_assignee_id: 1n,
              task_id: 100n,
              panel_membership_id: 20n,
              assigned_by_user_id: 5n,
              assigned_at: new Date(),
              status: 'ASSIGNED',
              panel_membership: {
                team_id: 1n,
                member: { member_id: 6n, member_name: 'Assignee', member_code: 'M006' },
                position: { position_id: 3n, position_name: 'P3' },
                team: { team_name: 'Team A' },
              },
            },
          ]
        },
      },
      adm_panel_memberships: {
        async findMany() {
          return [{ panel_membership_id: 10n }]
        },
      },
      adm_task_status_history: {
        async create() {
          throw new Error('Simulated DB failure on status history insert')
        },
      },
    }

    const mockPrisma = {
      async $transaction(fn) {
        try {
          const result = await fn(fakeTx)
          committed = true
          return result
        } catch (err) {
          rolledBack = true
          throw err
        }
      },
    }

    await assert.rejects(
      async () => {
        await transitionTaskStatus(
          {
            userId: 5,
            taskId: 100,
            payload: {
              to_status: 'IN_PROGRESS',
            },
          },
          mockPrisma
        )
      },
      {
        name: 'AppError',
      }
    )

    assert.equal(rolledBack, true, 'Transaction should have rolled back')
    assert.equal(committed, false, 'Transaction should not have committed')
  })
})
