<template>
  <div class="groups-panel card">
    <h3>🌟 出道组合</h3>
    <div v-if="groups.length === 0" class="empty">暂无出道组合</div>
    <div v-for="group in groups" :key="group.id" class="group-item">
      <div class="group-head">
        <strong>{{ group.name }}</strong>
        <span class="debut-day">第 {{ group.debutedDay }} 天出道</span>
      </div>
      <div class="members">
        {{ memberNames(group).join(' · ') }}
      </div>

      <div v-if="group.styling" class="styling-box" :style="{ borderColor: group.styling.color }">
        <div class="styling-header">
          <span class="styling-icon">{{ group.styling.icon }}</span>
          <div>
            <div class="styling-name">
              {{ group.styling.conceptLabel }}
              <span class="styling-tier">{{ group.styling.tierLabel }}</span>
            </div>
            <div class="styling-meta">
              视觉评分 <strong :class="scoreClass(group.styling.visualScore)">{{ group.styling.visualScore }}</strong>
              · 花费 ¥{{ group.styling.budget.toLocaleString() }}
            </div>
          </div>
        </div>
      </div>
      <div v-else class="styling-box no-styling">
        <span>⚠️ 尚未配置造型企划</span>
      </div>

      <div class="group-stats">
        <span>总销量 {{ group.totalSales.toLocaleString() }}</span>
        <span>{{ group.singles.length }} 张单曲</span>
      </div>

      <div class="group-actions">
        <button
          class="btn primary sm"
          :disabled="money < singleCost"
          @click="$emit('release', group.id)"
        >
          发行单曲 (¥{{ singleCost.toLocaleString() }})
        </button>
        <button
          class="btn sm"
          :disabled="!canRestyle(group)"
          :title="restyleHint(group)"
          @click="$emit('restyle', group)"
        >
          👗 重新造型
        </button>
      </div>

      <div v-if="!canRestyle(group) && group.styling" class="restyle-hint">
        距上次造型还需 {{ restyleDaysLeft(group) }} 天
      </div>
    </div>
  </div>
</template>

<script setup>
import { GAME_CONFIG } from '../config/gameConfig'

const props = defineProps({
  groups: Array,
  trainees: Array,
  money: Number,
  currentDay: Number,
  lastStylingDayMap: Object,
})

defineEmits(['release', 'restyle'])

const singleCost = GAME_CONFIG.single.creationCost
const restyleCooldown = GAME_CONFIG.styling.restyleCooldownDays

function memberNames(group) {
  return group.memberIds
    .map((id) => props.trainees.find((t) => t.id === id)?.name)
    .filter(Boolean)
}

function canRestyle(group) {
  if (!group.styling) return true
  const last = props.lastStylingDayMap?.[group.id] || group.styling.day || 0
  return (props.currentDay || 0) - last >= restyleCooldown
}

function restyleDaysLeft(group) {
  const last = props.lastStylingDayMap?.[group.id] || group.styling?.day || 0
  return Math.max(0, restyleCooldown - ((props.currentDay || 0) - last))
}

function restyleHint(group) {
  if (!group.styling) return '为组合配置造型企划'
  if (canRestyle(group)) return '为组合打造全新造型'
  return `冷却中，还需 ${restyleDaysLeft(group)} 天`
}

function scoreClass(score) {
  if (score >= 85) return 'excellent'
  if (score >= 70) return 'good'
  if (score >= 55) return 'mid'
  return 'low'
}
</script>

<style scoped>
.groups-panel h3 { margin-bottom: 0.75rem; }

.empty {
  color: var(--text-muted);
  font-size: 0.9rem;
}

.group-item {
  padding: 0.75rem;
  background: var(--bg-secondary);
  border-radius: 8px;
  margin-bottom: 0.75rem;
}

.group-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.35rem;
}

.debut-day {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.members {
  font-size: 0.85rem;
  color: var(--text-secondary);
  margin-bottom: 0.35rem;
}

.group-stats {
  display: flex;
  gap: 1rem;
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 0.5rem;
}

.styling-box {
  border: 2px solid var(--border);
  border-left-width: 4px;
  background: var(--bg-secondary);
  border-radius: 8px;
  padding: 0.5rem 0.65rem;
  margin-bottom: 0.5rem;
}

.styling-box.no-styling {
  border-color: var(--warning);
  color: var(--warning);
  font-size: 0.8rem;
  text-align: center;
}

.styling-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.styling-icon {
  font-size: 1.6rem;
  flex-shrink: 0;
}

.styling-name {
  font-size: 0.9rem;
  font-weight: 600;
}

.styling-tier {
  font-size: 0.7rem;
  background: var(--accent-soft);
  color: var(--accent);
  padding: 1px 6px;
  border-radius: 4px;
  margin-left: 0.3rem;
  font-weight: 500;
}

.styling-meta {
  font-size: 0.78rem;
  color: var(--text-secondary);
  margin-top: 0.15rem;
}

.styling-meta .excellent { color: var(--success); }
.styling-meta .good { color: #2980b9; }
.styling-meta .mid { color: var(--warning); }
.styling-meta .low { color: var(--danger); }

.group-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.restyle-hint {
  font-size: 0.72rem;
  color: var(--text-muted);
  margin-top: 0.3rem;
  text-align: right;
}
</style>
