import { ref, computed } from 'vue'
import { GAME_CONFIG } from '../config/gameConfig'
import {
  createInitialGameState,
  processDay,
  resolvePoachingEvent,
  debutGroup,
  releaseSingle,
  getRatingResults,
  calcProfit,
  calcTraineeScore,
  getRelationship,
  planStyling,
  calcStylingBudget,
  calcStylingVisualScore,
  calcStageFeedback,
} from '../utils/gameLogic'
import { saveToSlot } from '../utils/storage'

export function useGame() {
  const state = ref(null)
  const currentSlot = ref(null)
  const screen = ref('menu') // menu | game

  const profit = computed(() => (state.value ? calcProfit(state.value) : 0))
  const daysLeft = computed(() =>
    state.value ? Math.max(0, GAME_CONFIG.victory.totalDays - state.value.day) : 0
  )
  const activeTrainees = computed(() =>
    state.value ? state.value.trainees.filter((t) => t.status !== 'left') : []
  )

  function startNewGame(slotIndex) {
    state.value = createInitialGameState()
    currentSlot.value = slotIndex
    screen.value = 'game'
    autoSave()
  }

  function loadGame(slotIndex, saved) {
    state.value = JSON.parse(JSON.stringify(saved.gameState))
    currentSlot.value = slotIndex
    screen.value = 'game'
  }

  function autoSave() {
    if (state.value && currentSlot.value !== null) {
      saveToSlot(currentSlot.value, {
        name: `存档 ${currentSlot.value + 1}`,
        gameState: state.value,
      })
    }
  }

  function setSchedule(traineeId, activity) {
    if (!state.value) return
    state.value.schedule = { ...state.value.schedule, [traineeId]: activity }
  }

  function clearSchedule() {
    if (!state.value) return
    state.value.schedule = {}
  }

  function canEndDay() {
    if (!state.value) return false
    const active = activeTrainees.value.filter((t) => t.illnessDays === 0)
    return active.every((t) => state.value.schedule[t.id])
  }

  function endDay() {
    if (!state.value || !canEndDay()) return
    state.value = processDay(state.value)
    autoSave()
  }

  function handlePoaching(keep) {
    if (!state.value) return
    state.value = resolvePoachingEvent(state.value, keep)
    autoSave()
  }

  function handleDebut(memberIds, groupName, stylingOptions = null) {
    if (!state.value) return null
    const result = debutGroup(state.value, memberIds, groupName, stylingOptions)
    if (result.success) {
      state.value = result.state
      autoSave()
    }
    return result
  }

  function handlePlanStyling(groupId, conceptKey, tierKey, isDebut = false) {
    if (!state.value) return null
    const result = planStyling(state.value, groupId, conceptKey, tierKey, isDebut)
    if (result.success) {
      state.value = result.state
      autoSave()
    }
    return result
  }

  function previewStylingBudget(conceptKey, tierKey, isDebut = false) {
    return calcStylingBudget(conceptKey, tierKey, isDebut)
  }

  function previewVisualScore(group, conceptKey, tierKey, members, relationships) {
    const styling = { conceptKey, tierKey }
    return calcStylingVisualScore({ ...group, relationships }, styling, members)
  }

  function getGroupStageFeedback(group, members) {
    if (!state.value) return null
    return calcStageFeedback(group, members, state.value.fans)
  }

  function handleReleaseSingle(groupId) {
    if (!state.value) return null
    const result = releaseSingle(state.value, groupId)
    if (result.success) {
      state.value = result.state
      autoSave()
    }
    return result
  }

  function dismissRating() {
    if (!state.value) return
    state.value.pendingRating = false
    autoSave()
  }

  function backToMenu() {
    autoSave()
    screen.value = 'menu'
  }

  function getRel(idA, idB) {
    if (!state.value) return 0
    return getRelationship(state.value.relationships, idA, idB)
  }

  return {
    state,
    currentSlot,
    screen,
    profit,
    daysLeft,
    activeTrainees,
    startNewGame,
    loadGame,
    setSchedule,
    clearSchedule,
    canEndDay,
    endDay,
    handlePoaching,
    handleDebut,
    handleReleaseSingle,
    handlePlanStyling,
    previewStylingBudget,
    previewVisualScore,
    getGroupStageFeedback,
    dismissRating,
    backToMenu,
    getRel,
    getRatingResults: () => (state.value ? getRatingResults(state.value) : []),
    calcTraineeScore,
    autoSave,
  }
}
