import { useCallback, useEffect, useState } from 'react'
import {
  assignMembers as apiAssignMembers,
  listEligibleAssignees,
  unassignMember as apiUnassignMember,
} from '../services/tasksApi.js'

const AUTHORITY_DENIED_CODES = new Set([
  'NO_ACTIVE_MEMBERSHIP',
  'CANNOT_ASSIGN_TASKS',
  'POSITION_NOT_IN_HIERARCHY',
  'FORBIDDEN',
])

export function useTaskAssignees(taskId, { panelTermId = null, teamId = 'ALL' } = {}) {
  const [eligibleMembers, setEligibleMembers] = useState([])
  const [loadingEligible, setLoadingEligible] = useState(false)
  const [mutating, setMutating] = useState(false)
  const [error, setError] = useState(null)
  const [eligibilityError, setEligibilityError] = useState(null)
  const [canAssign, setCanAssign] = useState(true)

  useEffect(() => {
    if (!panelTermId) return
    let active = true

    listEligibleAssignees({ panel_term_id: panelTermId, team_id: teamId })
      .then((data) => {
        if (active) {
          setEligibleMembers(data)
          setCanAssign(true)
          setEligibilityError(null)
          setLoadingEligible(false)
        }
      })
      .catch((err) => {
        if (active) {
          if (AUTHORITY_DENIED_CODES.has(err.code)) {
            setEligibleMembers([])
            setCanAssign(false)
            setEligibilityError(err.message || 'You do not have permission to assign tasks in this term.')
          } else {
            setError(err.message || 'Failed to load eligible panel members')
          }
          setLoadingEligible(false)
        }
      })

    return () => {
      active = false
    }
  }, [panelTermId, teamId])

  const reloadEligible = useCallback(async () => {
    if (!panelTermId) return
    setLoadingEligible(true)
    setError(null)
    try {
      const data = await listEligibleAssignees({ panel_term_id: panelTermId, team_id: teamId })
      setEligibleMembers(data)
      setCanAssign(true)
      setEligibilityError(null)
    } catch (err) {
      if (AUTHORITY_DENIED_CODES.has(err.code)) {
        setEligibleMembers([])
        setCanAssign(false)
        setEligibilityError(err.message || 'You do not have permission to assign tasks in this term.')
      } else {
        setError(err.message || 'Failed to load eligible panel members')
      }
    } finally {
      setLoadingEligible(false)
    }
  }, [panelTermId, teamId])

  const assignMembers = async (panelMembershipIds) => {
    if (!taskId) return null
    setMutating(true)
    setError(null)
    try {
      const updatedTask = await apiAssignMembers(taskId, panelMembershipIds)
      return updatedTask
    } catch (err) {
      setError(err.message || 'Failed to assign members')
      throw err
    } finally {
      setMutating(false)
    }
  }

  const unassignMember = async (panelMembershipId) => {
    if (!taskId) return null
    setMutating(true)
    setError(null)
    try {
      const updatedTask = await apiUnassignMember(taskId, panelMembershipId)
      return updatedTask
    } catch (err) {
      setError(err.message || 'Failed to unassign member')
      throw err
    } finally {
      setMutating(false)
    }
  }

  return {
    eligibleMembers,
    loadingEligible,
    mutating,
    error,
    eligibilityError,
    canAssign,
    assignMembers,
    unassignMember,
    reloadEligible,
  }
}
