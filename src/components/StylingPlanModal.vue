<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal card">
      <h3>👗 服装造型企划</h3>
      <p class="desc">{{ mode === 'debut' ? '为出道组合量身定制视觉概念风格' : '为「' + (group?.name || '') + '」打造全新造型' }}</p>

      <div v-if="mode === 'debut'" class="debut-preview">
        <div class="debut-members">
          <span class="members-label">出道成员：</span>
          <span class="members-names">{{ memberNames }}</span>
        </div>
      </div>

      <div class="section">
        <div class="section-title">
          <span>🎨 概念风格</span>
          <span v-if="selectedConcept" class="selected-hint">
            已选：{{ concepts[selectedConcept].icon }} {{ concepts[selectedConcept].label }}
          </span>
        </div>
        <div class="concept-grid">
          <div
            v-for="(concept, key) in concepts"
            :key="key"
            class="concept-card"
            :class="{ selected: selectedConcept === key }"
            :style="{ '--concept-color': concept.color }"
            @click="selectConcept(key)"
          >
            <div class="concept-icon">{{ concept.icon }}</div>
            <div class="concept-name">{{ concept.label }}</div>
            <div class="concept-keywords">
              <span v-for="k in concept.keywords.slice(0, 2)" :key="k" class="kw">{{ k }}</span>
            </div>
            <div class="concept-bonus">
              <span v-for="(range, stat) in concept.statBonus" :key="stat" class="bonus-tag">
                {{ statLabels[stat] }} +{{ range[0] }}~{{ range[1] }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="selectedConcept" class="section concept-detail">
        <p class="detail-desc">{{ concepts[selectedConcept].description }}</p>
        <div class="detail-stats">
          <span>舞台能量 {{ concepts[selectedConcept].stageEnergy.toFixed(2) }}x</span>
          <span>受众群体：{{ fanAppealLabels[concepts[selectedConcept].fanAppeal] }}</span>
        </div>
      </div>

      <div class="section">
        <div class="section-title">
          <span>💸 制作预算</span>
          <span v-if="selectedTier" class="selected-hint">
            已选：{{ budgetTiers[selectedTier].icon }} {{ budgetTiers[selectedTier].label }}
          </span>
        </div>
        <div class="tier-list">
          <div
            v-for="(tier, key) in budgetTiers"
            :key="key"
            class="tier-card"
            :class="{ selected: selectedTier === key }"
            @click="selectTier(key)"
          >
            <div class="tier-header">
              <span class="tier-icon">{{ tier.icon }}</span>
              <span class="tier-name">{{ tier.label }}</span>
              <span class="tier-price">
                ¥{{ Math.round(tier.minBudget * (mode === 'debut' ? discount : 1)).toLocaleString() }}
                ~
                ¥{{ Math.round(tier.maxBudget * (mode === 'debut' ? discount : 1)).toLocaleString() }}
              </span>
            </div>
            <div class="tier-desc">{{ tier.description }}</div>
            <div class="tier-effects">
              <span :class="tier.baseMultiplier >= 1 ? 'pos' : 'neg'">
                视觉加成 {{ (tier.baseMultiplier * 100 - 100) >= 0 ? '+' : '' }}{{ Math.round(tier.baseMultiplier * 100 - 100) }}%
              </span>
              <span :class="tier.fansMultiplier >= 1 ? 'pos' : 'neg'">
                吸粉加成 {{ (tier.fansMultiplier * 100 - 100) >= 0 ? '+' : '' }}{{ Math.round(tier.fansMultiplier * 100 - 100) }}%
              </span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="selectedConcept && selectedTier" class="section preview-section">
        <div class="section-title">📊 造型预估</div>
        <div class="preview-grid">
          <div class="preview-item">
            <div class="pv-label">预估预算</div>
            <div class="pv-value money">¥{{ estimatedBudget.toLocaleString() }}</div>
          </div>
          <div class="preview-item">
            <div class="pv-label">视觉评分</div>
            <div class="pv-value" :class="scoreClass(estimatedVisualScore)">
              {{ estimatedVisualScore }} 分
            </div>
          </div>
          <div class="preview-item">
            <div class="pv-label">媒体评价</div>
            <div class="pv-value" :class="scoreClass(estimatedCriticScore)">
              {{ estimatedCriticScore }} 分
            </div>
          </div>
          <div class="preview-item">
            <div class="pv-label">话题概率</div>
            <div class="pv-value">{{ Math.round(estimatedViralChance * 100) }}%</div>
          </div>
        </div>
        <div v-if="money < estimatedBudget" class="not-enough">
          ⚠️ 资金不足，当前 ¥{{ money.toLocaleString() }}，还需 ¥{{ (estimatedBudget - money).toLocaleString() }}
        </div>
        <div v-else class="enough">
          ✅ 资金充足
        </div>
      </div>

      <p v-if="error" class="error">{{ error }}</p>

      <div v-if="cooldownInfo.wait" class="cooldown-hint">
        ⏳ 距离上次造型还需 {{ cooldownInfo.days }} 天
      </div>

      <div class="modal-actions">
        <button
          class="btn primary"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ mode === 'debut' ? '确认造型 & 出道' : '确认造型' }}
        </button>
        <button
          v-if="mode === 'debut'"
          class="btn ghost"
          @click="skipStyling"
        >
          跳过造型直接出道
        </button>
        <button class="btn ghost" @click="$emit('close')">取消</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { GAME_CONFIG } from '../config/gameConfig'

const props = defineProps({
  mode: { type: String, default: 'plan' },
  group: Object,
  debutCandidates: Array,
  debutMemberIds: Array,
  debutGroupName: String,
  money: Number,
  currentDay: Number,
  lastStylingDay: Number,
  relationships: Object,
  trainees: Array,
})

const emit = defineEmits(['close', 'confirm', 'skip', 'debut-with-styling'])

const concepts = GAME_CONFIG.styling.concepts
const budgetTiers = GAME_CONFIG.styling.budgetTiers
const statLabels = GAME_CONFIG.statLabels
const discount = GAME_CONFIG.styling.debutStylingDiscount

const fanAppealLabels = {
  teen: '青少年',
  young_adult: '青年群体',
  adult: '成熟受众',
  all: '全年龄段',
  nostalgic: '怀旧群体',
  trendy: '潮流达人',
  youth: 'Z世代',
  core: '核心死忠',
}

const selectedConcept = ref(null)
const selectedTier = ref(null)
const error = ref('')

const memberNames = computed(() => {
  if (!props.debutMemberIds || !props.trainees) return ''
  return props.debutMemberIds
    .map((id) => props.trainees.find((t) => t.id === id)?.name)
    .filter(Boolean)
    .join(' · ')
})

const cooldownInfo = computed(() => {
  if (props.mode === 'debut') return { wait: false, days: 0 }
  const last = props.lastStylingDay || 0
  const diff = props.currentDay - last
  const need = GAME_CONFIG.styling.restyleCooldownDays
  return {
    wait: diff < need,
    days: need - diff,
  }
})

const estimatedBudget = computed(() => {
  if (!selectedConcept.value || !selectedTier.value) return 0
  const tier = budgetTiers[selectedTier.value]
  const mid = (tier.minBudget + tier.maxBudget) / 2
  return Math.round(mid * (props.mode === 'debut' ? discount : 1))
})

const estimatedVisualScore = computed(() => {
  if (!selectedConcept.value || !selectedTier.value) return 0
  const sf = GAME_CONFIG.styling.stageFeedback
  const tier = budgetTiers[selectedTier.value]
  const concept = concepts[selectedConcept.value]
  const members = getMembers()
  if (!members.length) return 0
  const avgLooks = members.reduce((s, m) => s + m.stats.looks, 0) / members.length
  const budgetScore = tier.baseMultiplier * 100
  const looksScore = avgLooks * 1.2
  let synergyScore = 0
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const key = [members[i].id, members[j].id].sort().join('_')
      const rel = props.relationships?.[key] ?? 0
      synergyScore += rel * 0.5
    }
  }
  synergyScore = synergyScore / Math.max(1, members.length)
  const raw =
    sf.baseVisualScore +
    budgetScore * sf.stylingWeight +
    looksScore * sf.memberLooksWeight +
    synergyScore * sf.synergyWeight
  return Math.max(30, Math.min(100, Math.round(raw)))
})

const estimatedCriticScore = computed(() => {
  if (!selectedConcept.value || !selectedTier.value) return 0
  const tier = budgetTiers[selectedTier.value]
  const concept = concepts[selectedConcept.value]
  const bonusAvg = Object.values(concept.statBonus).reduce(
    (s, r) => s + (r[0] + r[1]) / 2,
    0
  )
  const raw = estimatedVisualScore.value + tier.baseMultiplier * 8 + bonusAvg * 0.6
  return Math.max(40, Math.min(100, Math.round(raw)))
})

const estimatedViralChance = computed(() => {
  if (!selectedConcept.value || !selectedTier.value) return 0
  const sf = GAME_CONFIG.styling.stageFeedback
  const tier = budgetTiers[selectedTier.value]
  const concept = concepts[selectedConcept.value]
  const chance = sf.viralChanceBase * tier.baseMultiplier * concept.stageEnergy
  return estimatedCriticScore.value >= 70 ? chance : chance * 0.3
})

const canConfirm = computed(() => {
  if (!selectedConcept.value || !selectedTier.value) return false
  if (props.money < estimatedBudget.value) return false
  if (cooldownInfo.value.wait) return false
  return true
})

function getMembers() {
  if (props.mode === 'debut') {
    return (props.trainees || []).filter((t) =>
      (props.debutMemberIds || []).includes(t.id)
    )
  }
  return (props.trainees || []).filter((t) =>
    (props.group?.memberIds || []).includes(t.id)
  )
}

function selectConcept(key) {
  selectedConcept.value = key
  error.value = ''
}

function selectTier(key) {
  selectedTier.value = key
  error.value = ''
}

function scoreClass(score) {
  if (score >= 85) return 'excellent'
  if (score >= 70) return 'good'
  if (score >= 55) return 'mid'
  return 'low'
}

function confirm() {
  error.value = ''
  if (!selectedConcept.value || !selectedTier.value) {
    error.value = '请选择风格和预算'
    return
  }
  if (props.money < estimatedBudget.value) {
    error.value = '资金不足'
    return
  }
  const payload = {
    conceptKey: selectedConcept.value,
    tierKey: selectedTier.value,
  }
  if (props.mode === 'debut') {
    emit('debut-with-styling', payload)
  } else {
    emit('confirm', payload)
  }
}

function skipStyling() {
  emit('skip')
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 120;
  padding: 1rem;
}

.modal {
  max-width: 720px;
  width: 100%;
  max-height: 92vh;
  overflow-y: auto;
  padding: 1.5rem;
}

.desc {
  color: var(--text-secondary);
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
}

.debut-preview {
  background: var(--accent-soft);
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}

.debut-members .members-label {
  color: var(--text-secondary);
}

.debut-members .members-names {
  font-weight: 600;
  color: var(--accent);
}

.section {
  margin-bottom: 1.25rem;
}

.section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 0.95rem;
  margin-bottom: 0.6rem;
}

.selected-hint {
  font-size: 0.8rem;
  color: var(--accent);
  font-weight: 500;
}

.concept-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

@media (max-width: 560px) {
  .concept-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.concept-card {
  border: 2px solid var(--border);
  border-radius: 10px;
  padding: 0.6rem 0.4rem;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
  background: var(--bg-secondary);
  position: relative;
}

.concept-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: var(--concept-color);
  border-radius: 10px 10px 0 0;
  opacity: 0.7;
}

.concept-card:hover {
  transform: translateY(-2px);
  border-color: var(--concept-color);
}

.concept-card.selected {
  border-color: var(--concept-color);
  background: color-mix(in srgb, var(--concept-color) 12%, var(--bg-secondary));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--concept-color) 30%, transparent);
}

.concept-icon {
  font-size: 1.6rem;
  margin-bottom: 0.2rem;
}

.concept-name {
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.3rem;
}

.concept-keywords {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  justify-content: center;
  margin-bottom: 0.35rem;
}

.concept-keywords .kw {
  font-size: 0.65rem;
  background: var(--bg-card);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--text-secondary);
}

.concept-bonus {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bonus-tag {
  font-size: 0.7rem;
  color: var(--success);
  background: var(--success-soft);
  padding: 1px 5px;
  border-radius: 4px;
}

.concept-detail .detail-desc {
  font-size: 0.88rem;
  color: var(--text-secondary);
  margin-bottom: 0.35rem;
}

.detail-stats {
  display: flex;
  gap: 1rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.tier-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.tier-card {
  border: 2px solid var(--border);
  border-radius: 10px;
  padding: 0.6rem 0.85rem;
  cursor: pointer;
  transition: all 0.15s;
  background: var(--bg-secondary);
}

.tier-card:hover {
  border-color: var(--accent);
}

.tier-card.selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.tier-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.2rem;
}

.tier-icon {
  font-size: 1.2rem;
}

.tier-name {
  font-weight: 600;
  font-size: 0.9rem;
}

.tier-price {
  margin-left: auto;
  font-size: 0.85rem;
  color: var(--text-secondary);
  font-weight: 500;
}

.tier-desc {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 0.3rem;
}

.tier-effects {
  display: flex;
  gap: 0.75rem;
  font-size: 0.78rem;
}

.tier-effects .pos { color: var(--success); }
.tier-effects .neg { color: var(--danger); }

.preview-section {
  background: var(--bg-secondary);
  padding: 0.85rem 1rem;
  border-radius: 10px;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.6rem;
  margin-bottom: 0.6rem;
}

@media (max-width: 560px) {
  .preview-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.preview-item {
  text-align: center;
}

.pv-label {
  font-size: 0.72rem;
  color: var(--text-muted);
  margin-bottom: 0.15rem;
}

.pv-value {
  font-size: 1.05rem;
  font-weight: 700;
}

.pv-value.money {
  color: var(--accent);
}

.pv-value.excellent { color: var(--success); }
.pv-value.good { color: #2980b9; }
.pv-value.mid { color: var(--warning); }
.pv-value.low { color: var(--danger); }

.not-enough {
  color: var(--danger);
  font-size: 0.85rem;
  text-align: center;
  padding: 0.3rem;
  background: var(--danger-soft);
  border-radius: 6px;
}

.enough {
  color: var(--success);
  font-size: 0.85rem;
  text-align: center;
  padding: 0.3rem;
  background: var(--success-soft);
  border-radius: 6px;
}

.cooldown-hint {
  color: var(--warning);
  font-size: 0.85rem;
  text-align: center;
  margin-bottom: 0.75rem;
}

.error {
  color: var(--danger);
  font-size: 0.85rem;
  margin-bottom: 0.75rem;
  text-align: center;
}

.modal-actions {
  display: flex;
  gap: 0.6rem;
  justify-content: flex-end;
  flex-wrap: wrap;
}
</style>
