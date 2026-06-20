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

      <div v-if="currentPlan" class="section preview-section">
        <div class="section-title">📊 造型结果（确认后完全一致，无跳变）</div>
        <div class="preview-grid">
          <div class="preview-item">
            <div class="pv-label">确定预算</div>
            <div class="pv-value money">¥{{ currentPlan.styling.budget.toLocaleString() }}</div>
          </div>
          <div class="preview-item">
            <div class="pv-label">视觉评分</div>
            <div class="pv-value" :class="scoreClass(currentPlan.styling.visualScore)">
              {{ currentPlan.styling.visualScore }} 分
            </div>
          </div>
          <div class="preview-item">
            <div class="pv-label">媒体评价</div>
            <div class="pv-value" :class="scoreClass(currentPlan.stageFeedback.criticScore)">
              {{ currentPlan.stageFeedback.criticScore }} 分
            </div>
          </div>
          <div class="preview-item">
            <div class="pv-label">话题引爆</div>
            <div class="pv-value" :class="currentPlan.stageFeedback.viral ? 'excellent' : 'mid'">
              {{ currentPlan.stageFeedback.viral ? '🔥 是' : '否' }}
            </div>
          </div>
        </div>

        <div v-if="currentPlan.stageFeedback.viral" class="viral-box">
          预计话题增粉：+{{ currentPlan.stageFeedback.extraFans.toLocaleString() }}，销量倍率 ×{{ currentPlan.stageFeedback.salesBoost.toFixed(2) }}
        </div>

        <div v-if="currentPlan.reactionFansGain > 0" class="fans-box">
          💖 造型吸睛增粉：+{{ currentPlan.reactionFansGain.toLocaleString() }}
        </div>

        <div class="member-bonus-section">
          <div class="mb-title">🧑‍🤝‍🧑 成员属性加成</div>
          <div class="mb-list">
            <div v-for="member in displayMembers" :key="member.id" class="mb-item">
              <span class="mb-name">{{ member.name }}</span>
              <span class="mb-bonuses">
                <span v-for="(val, stat) in currentPlan.memberBonuses[member.id]" :key="stat" class="mb-tag">
                  {{ statLabels[stat] }} +{{ val }}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div v-if="money < currentPlan.styling.budget" class="not-enough">
          ⚠️ 资金不足，当前 ¥{{ money.toLocaleString() }}，还需 ¥{{ (currentPlan.styling.budget - money).toLocaleString() }}
        </div>
        <div v-else class="enough">
          ✅ 资金充足，所有数值已锁定，确认后一致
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
import { ref, computed, watch } from 'vue'
import { GAME_CONFIG } from '../config/gameConfig'

const props = defineProps({
  mode: { type: String, default: 'plan' },
  group: Object,
  debutMemberIds: Array,
  debutGroupName: String,
  money: Number,
  currentDay: Number,
  lastStylingDay: Number,
  trainees: Array,
  generatePlanFn: Function,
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
const currentPlan = ref(null)

const displayMembers = computed(() => {
  const ids = props.mode === 'debut' ? props.debutMemberIds || [] : props.group?.memberIds || []
  return (props.trainees || []).filter((t) => ids.includes(t.id))
})

const memberNames = computed(() => displayMembers.value.map((m) => m.name).join(' · '))

const cooldownInfo = computed(() => {
  if (props.mode === 'debut') return { wait: false, days: 0 }
  const last = props.lastStylingDay || props.group?.styling?.day || 0
  const diff = (props.currentDay || 0) - last
  const need = GAME_CONFIG.styling.restyleCooldownDays
  return { wait: diff < need, days: need - diff }
})

const canConfirm = computed(() => {
  if (!currentPlan.value) return false
  if (props.money < currentPlan.value.styling.budget) return false
  if (cooldownInfo.value.wait) return false
  return true
})

watch(
  [selectedConcept, selectedTier],
  ([c, t]) => {
    if (!c || !t || !props.generatePlanFn) {
      currentPlan.value = null
      return
    }
    const memberIds =
      props.mode === 'debut' ? props.debutMemberIds || [] : props.group?.memberIds || []
    const plan = props.generatePlanFn(c, t, props.mode === 'debut', memberIds)
    currentPlan.value = plan
  },
  { immediate: true }
)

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
  if (!currentPlan.value) {
    error.value = '请选择风格和预算'
    return
  }
  if (props.money < currentPlan.value.styling.budget) {
    error.value = '资金不足'
    return
  }
  if (props.mode === 'debut') {
    emit('debut-with-styling', currentPlan.value)
  } else {
    emit('confirm', currentPlan.value)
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
  max-width: 760px;
  width: 100%;
  max-height: 94vh;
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

.viral-box {
  background: #fff3e0;
  color: #e65100;
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  font-size: 0.82rem;
  text-align: center;
  margin-bottom: 0.4rem;
  border: 1px dashed #ffb74d;
}

[data-theme='dark'] .viral-box {
  background: #3e2723;
  color: #ffb74d;
  border-color: #ff7043;
}

.fans-box {
  background: var(--success-soft);
  color: var(--success);
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  font-size: 0.82rem;
  text-align: center;
  margin-bottom: 0.6rem;
}

.member-bonus-section {
  margin: 0.5rem 0;
}

.mb-title {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 0.35rem;
}

.mb-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.mb-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.3rem 0.5rem;
  background: var(--bg-card);
  border-radius: 6px;
  font-size: 0.8rem;
}

.mb-name {
  font-weight: 500;
}

.mb-bonuses {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.mb-tag {
  background: var(--success-soft);
  color: var(--success);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 0.72rem;
}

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
