import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createTask as apiCreateTask,
  deleteTask as apiDeleteTask,
  listPanelTerms,
  listTasks,
  listTeams,
  transitionTaskStatus as apiTransitionStatus,
  updateTask as apiUpdateTask,
} from '../services/tasksApi.js'

export function useTasks(initialFilters = {}) {
  const [tasks, setTasks] = useState([])
  const [teams, setTeams] = useState([])
  const [panelTerms, setPanelTerms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState({
    team_id: 'ALL',
    status: 'ALL',
    priority: 'ALL',
    search: '',
    ...initialFilters,
  })

  const [selectedPanelTermId, setSelectedPanelTermId] = useState(null)

  // Derive the active panel term ID dynamically (preferring an ACTIVE term with active memberships)
  const activePanelTerm = useMemo(() => {
    if (selectedPanelTermId !== null) {
      const explicit = panelTerms.find((t) => Number(t.panel_term_id) === Number(selectedPanelTermId))
      if (explicit) return explicit
    }
    return (
      panelTerms.find((t) => t.status === 'ACTIVE' && (t.active_membership_count || 0) > 0) ||
      panelTerms.find((t) => t.status === 'ACTIVE') ||
      panelTerms[0] ||
      null
    )
  }, [panelTerms, selectedPanelTermId])

  const activePanelTermId = activePanelTerm?.panel_term_id ?? null

  // Load static teams & panel terms on mount
  useEffect(() => {
    let active = true
    Promise.all([listTeams(), listPanelTerms()])
      .then(([fetchedTeams, fetchedTerms]) => {
        if (active) {
          setTeams(fetchedTeams)
          setPanelTerms(fetchedTerms)
        }
      })
      .catch((err) => {
        console.error('Failed to load task metadata:', err)
      })
    return () => {
      active = false
    }
  }, [])

  // Fetch tasks whenever filters change
  useEffect(() => {
    let active = true
    listTasks(filters)
      .then((data) => {
        if (active) {
          setTasks(data)
          setError(null)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load tasks')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [filters])

  // Explicit reload function for mutations
  const reloadTasks = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listTasks(filters)
      setTasks(data)
    } catch (err) {
      setError(err.message || 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [filters])

  const createTask = async (payload) => {
    const created = await apiCreateTask({
      ...payload,
      panel_term_id: payload.panel_term_id || activePanelTermId,
    })
    await reloadTasks()
    return created
  }

  const updateTask = async (taskId, fields) => {
    const updated = await apiUpdateTask(taskId, fields)
    await reloadTasks()
    return updated
  }

  const deleteTask = async (taskId) => {
    await apiDeleteTask(taskId)
    await reloadTasks()
  }

  const transitionStatus = async (taskId, { to_status, reason }) => {
    const res = await apiTransitionStatus(taskId, { to_status, reason })
    await reloadTasks()
    return res
  }

  return {
    tasks,
    teams,
    panelTerms,
    activePanelTerm,
    activePanelTermId,
    setSelectedPanelTermId,
    loading,
    error,
    filters,
    setFilters,
    reloadTasks,
    createTask,
    updateTask,
    deleteTask,
    transitionStatus,
  }
}
