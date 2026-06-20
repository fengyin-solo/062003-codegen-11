import { GAME_CONFIG } from '../config/gameConfig'
import { randInt, randFloat, pickRandom, weightedPick, clamp, pairKey } from './random'

const CFG = GAME_CONFIG

export function createInitialGameState() {
  const names = [...CFG.names].sort(() => Math.random() - 0.5)
  const trainees = []
  for (let i = 0; i < CFG.initial.traineeCount; i++) {
    trainees.push(createTrainee(names[i], i))
  }
  return {
    day: 1,
    money: CFG.initial.money,
    fans: CFG.initial.fans,
    totalRevenue: 0,
    totalExpenses: 0,
    trainees,
    groups: [],
    relationships: initRelationships(trainees),
    schedule: {},
    logs: [{ day: 1, text: '事务所成立！五位练习生已就位，三年征途正式开始。' }],
    pendingEvent: null,
    pendingRating: false,
    gameStatus: 'playing',
    lastSingleDay: {},
    lastStylingDay: {},
    stylingHistory: {},
  }
}

function createTrainee(name, index) {
  const stats = {}
  for (const key of CFG.stats) {
    stats[key] = randInt(CFG.initial.statMin, CFG.initial.statMax)
  }
  return {
    id: `t${index}_${Date.now()}`,
    name,
    stats,
    fatigue: CFG.initial.fatigue + randInt(-5, 5),
    stress: CFG.initial.stress + randInt(-3, 3),
    status: 'trainee',
    groupId: null,
    illnessDays: 0,
    poachResist: randInt(40, 70),
    fans: 0,
    singlesReleased: 0,
  }
}

function initRelationships(trainees) {
  const rel = {}
  for (let i = 0; i < trainees.length; i++) {
    for (let j = i + 1; j < trainees.length; j++) {
      rel[pairKey(trainees[i].id, trainees[j].id)] = randInt(
        CFG.relationships.initialRange[0],
        CFG.relationships.initialRange[1]
      )
    }
  }
  return rel
}

export function calcTraineeScore(trainee) {
  const w = CFG.rating.scoreWeights
  let score = 0
  for (const key of CFG.stats) {
    score += trainee.stats[key] * w[key]
  }
  const fatiguePenalty = trainee.fatigue > CFG.thresholds.fatigueExhausted ? 0.85 : 1
  const stressPenalty = trainee.stress > CFG.thresholds.stressHigh ? 0.9 : 1
  return Math.round(score * fatiguePenalty * stressPenalty)
}

export function getRelationship(relationships, idA, idB) {
  return relationships[pairKey(idA, idB)] ?? 0
}

export function setRelationship(relationships, idA, idB, value) {
  relationships[pairKey(idA, idB)] = clamp(
    value,
    CFG.relationships.min,
    CFG.relationships.max
  )
}

export function getActiveTrainees(state) {
  return state.trainees.filter((t) => t.status !== 'left')
}

export function getDebutedTrainees(state) {
  return state.trainees.filter((t) => t.status === 'debuted')
}

export function calcProfit(state) {
  return state.totalRevenue - state.totalExpenses
}

export function checkVictory(state) {
  const profit = calcProfit(state)
  const groups = state.groups.length
  const goalsMet =
    groups >= CFG.victory.targetGroups &&
    (!CFG.victory.requirePositiveProfit || profit > 0)

  if (goalsMet) return 'won'

  if (state.day > CFG.victory.totalDays) {
    if (groups < CFG.victory.targetGroups) return 'lost_groups'
    if (CFG.victory.requirePositiveProfit && profit <= 0) return 'lost_profit'
  }
  if (state.money < -20000) return 'lost_bankrupt'
  const active = getActiveTrainees(state)
  if (active.length === 0 && state.groups.length === 0) return 'lost_empty'
  return null
}

function applyRange(val, range, mult = 1) {
  if (!range || range.length < 2) return val
  return val + randInt(Math.round(range[0] * mult), Math.round(range[1] * mult))
}

function getTrainingMultiplier(trainee, partners, relationships) {
  let mult = 1
  if (trainee.fatigue >= CFG.thresholds.fatigueExhausted) mult *= 0.5
  if (trainee.stress >= CFG.thresholds.stressHigh) mult *= 0.8
  if (trainee.stress >= CFG.thresholds.stressBreakdown) mult *= 0

  let synergyCount = 0
  for (const p of partners) {
    const rel = getRelationship(relationships, trainee.id, p.id)
    if (rel >= CFG.relationships.synergyThreshold) synergyCount++
  }
  if (synergyCount > 0) {
    mult *= 1 + CFG.relationships.synergyBonus * Math.min(synergyCount, 2)
  }
  return mult
}

export function processDay(state) {
  const logs = []
  let money = state.money
  let fans = state.fans
  let totalExpenses = state.totalExpenses
  const relationships = { ...state.relationships }
  const trainees = state.trainees.map((t) => ({ ...t, stats: { ...t.stats } }))
  const schedule = state.schedule

  const activityGroups = {}
  for (const [traineeId, activity] of Object.entries(schedule)) {
    if (!activityGroups[activity]) activityGroups[activity] = []
    activityGroups[activity].push(traineeId)
  }

  for (const trainee of trainees) {
    if (trainee.status === 'left') continue

    if (trainee.illnessDays > 0) {
      trainee.illnessDays--
      trainee.fatigue = clamp(trainee.fatigue - 5, 0, 100)
      logs.push({ day: state.day, text: `${trainee.name} 仍在休养中（剩余 ${trainee.illnessDays} 天）。` })
      continue
    }

    if (trainee.fatigue >= CFG.thresholds.fatigueCollapse) {
      trainee.fatigue = applyRange(trainee.fatigue, CFG.activities.rest.fatigue)
      trainee.stress = applyRange(trainee.stress, CFG.activities.rest.stress)
      logs.push({ day: state.day, text: `${trainee.name} 过度疲劳，被迫休息。` })
      continue
    }

    const activityKey = schedule[trainee.id]
    if (!activityKey) {
      logs.push({ day: state.day, text: `${trainee.name} 今日未安排日程。` })
      continue
    }

    const activity = CFG.activities[activityKey]
    if (!activity) continue

    money -= activity.moneyCost
    totalExpenses += activity.moneyCost

    const partners = (activityGroups[activityKey] || [])
      .filter((id) => id !== trainee.id)
      .map((id) => trainees.find((t) => t.id === id))
      .filter(Boolean)

    const mult = getTrainingMultiplier(trainee, partners, relationships)

    if (activity.requiresTraining && trainee.stress >= CFG.thresholds.stressBreakdown) {
      logs.push({ day: state.day, text: `${trainee.name} 压力过大，无法集中精力训练。` })
      trainee.stress = clamp(trainee.stress + randInt(2, 5), 0, 100)
      continue
    }

    for (const [stat, range] of Object.entries(activity.statGain || {})) {
      const gain = randInt(range[0], range[1])
      trainee.stats[stat] = clamp(
        trainee.stats[stat] + Math.round(gain * mult),
        0,
        CFG.thresholds.statCap
      )
    }

    trainee.fatigue = clamp(applyRange(trainee.fatigue, activity.fatigue), 0, 100)
    trainee.stress = clamp(applyRange(trainee.stress, activity.stress), 0, 100)

    if (activity.fansGain) {
      const gained = randInt(activity.fansGain[0], activity.fansGain[1])
      fans += gained
      trainee.fans += Math.round(gained * 0.3)
      logs.push({ day: state.day, text: `${trainee.name} 参与公关，粉丝 +${gained}。` })
    }

    for (const p of partners) {
      const cur = getRelationship(relationships, trainee.id, p.id)
      setRelationship(
        relationships,
        trainee.id,
        p.id,
        cur + randInt(CFG.relationships.trainingTogether[0], CFG.relationships.trainingTogether[1])
      )
    }
  }

  for (let i = 0; i < trainees.length; i++) {
    for (let j = i + 1; j < trainees.length; j++) {
      const a = trainees[i]
      const b = trainees[j]
      if (a.status === 'left' || b.status === 'left') continue

      const key = pairKey(a.id, b.id)
      let rel = relationships[key] ?? 0
      rel += randInt(CFG.relationships.dailyDrift[0], CFG.relationships.dailyDrift[1])
      rel = clamp(rel, CFG.relationships.min, CFG.relationships.max)

      const maxStat = (t) => Math.max(...CFG.stats.map((s) => t.stats[s]))
      const gap = Math.abs(maxStat(a) - maxStat(b))
      if (gap >= CFG.relationships.statGapCompetition) {
        rel -= randInt(2, 6)
        const weaker = maxStat(a) < maxStat(b) ? a : b
        weaker.stress = clamp(
          weaker.stress + randInt(CFG.relationships.competitionStress[0], CFG.relationships.competitionStress[1]),
          0,
          100
        )
        if (rel <= CFG.relationships.competitionThreshold) {
          logs.push({
            day: state.day,
            text: `${weaker.name} 感受到来自 ${weaker === a ? b.name : a.name} 的竞争压力！`,
          })
        }
      }

      relationships[key] = rel
    }
  }

  const dailyCost =
    CFG.dailyCosts.baseOperatingCost +
    trainees.filter((t) => t.status === 'trainee').length * CFG.dailyCosts.perTraineeCost +
    trainees.filter((t) => t.status === 'debuted').length * CFG.dailyCosts.perDebutedCost +
    state.groups.length * CFG.dailyCosts.perGroupCost

  money -= dailyCost
  totalExpenses += dailyCost

  const newDay = state.day + 1
  const pendingRating = state.day % CFG.rating.interval === 0

  let pendingEvent = null
  if (Math.random() < CFG.events.dailyChance) {
    pendingEvent = generateRandomEvent(trainees, state.day)
    if (pendingEvent.type === 'fan_surge') {
      fans += pendingEvent.fansGain
      logs.push({ day: state.day, text: `【${pendingEvent.label}】粉丝 +${pendingEvent.fansGain}！` })
      pendingEvent = null
    } else if (pendingEvent.type === 'inspiration') {
      const target = pendingEvent.target
      const stat = pickRandom(CFG.stats)
      target.stats[stat] = clamp(target.stats[stat] + pendingEvent.statBoost, 0, CFG.thresholds.statCap)
      logs.push({
        day: state.day,
        text: `【${pendingEvent.label}】${target.name} 的${CFG.statLabels[stat]} +${pendingEvent.statBoost}！`,
      })
      pendingEvent = null
    } else if (pendingEvent.type === 'negative_news') {
      fans = Math.max(0, fans - pendingEvent.fansLoss)
      for (const t of trainees) {
        if (t.status !== 'left') {
          t.stress = clamp(t.stress + pendingEvent.stressGain, 0, 100)
        }
      }
      logs.push({
        day: state.day,
        text: `【${pendingEvent.label}】粉丝 -${pendingEvent.fansLoss}，全员压力上升。`,
      })
      pendingEvent = null
    } else if (pendingEvent.type === 'illness') {
      pendingEvent.target.illnessDays = pendingEvent.duration
      pendingEvent.target.stress = clamp(
        pendingEvent.target.stress + pendingEvent.stressGain,
        0,
        100
      )
      logs.push({
        day: state.day,
        text: `【${pendingEvent.label}】${pendingEvent.target.name} 需要休养 ${pendingEvent.duration} 天。`,
      })
      pendingEvent = null
    }
  }

  const nextState = {
    ...state,
    day: newDay,
    money,
    fans,
    totalExpenses,
    trainees,
    relationships,
    schedule: {},
    logs: [...state.logs, ...logs],
    pendingEvent,
    pendingRating,
  }

  const result = checkVictory(nextState)
  if (result) nextState.gameStatus = result

  return nextState
}

function generateRandomEvent(trainees, day) {
  const active = trainees.filter((t) => t.status !== 'left' && t.illnessDays === 0)
  if (active.length === 0) return null

  const types = Object.entries(CFG.events.types).map(([key, val]) => ({
    key,
    ...val,
  }))
  const picked = weightedPick(types)
  const target = pickRandom(active)

  const event = {
    type: picked.key,
    label: picked.label,
    description: picked.description,
    day,
    target,
    resolved: false,
  }

  switch (picked.key) {
    case 'poaching':
      event.successChance = picked.successChance
      break
    case 'illness':
      event.duration = randInt(picked.duration[0], picked.duration[1])
      event.stressGain = randInt(picked.stressGain[0], picked.stressGain[1])
      break
    case 'inspiration':
      event.statBoost = randInt(picked.statBoost[0], picked.statBoost[1])
      break
    case 'negative_news':
      event.fansLoss = randInt(picked.fansLoss[0], picked.fansLoss[1])
      event.stressGain = randInt(picked.stressGain[0], picked.stressGain[1])
      break
    case 'fan_surge':
      event.fansGain = randInt(picked.fansGain[0], picked.fansGain[1])
      break
  }

  return event
}

export function resolvePoachingEvent(state, keepTrainee) {
  const event = state.pendingEvent
  if (!event || event.type !== 'poaching') return state

  const logs = [...state.logs]
  const trainees = state.trainees.map((t) => ({ ...t, stats: { ...t.stats } }))
  const target = trainees.find((t) => t.id === event.target.id)

  if (keepTrainee) {
    const cost = randInt(8000, 15000)
    logs.push({
      day: state.day,
      text: `【挖角危机】你花费 ¥${cost} 成功挽留 ${target.name}！`,
    })
    target.stress = clamp(target.stress + randInt(5, 12), 0, 100)
    return {
      ...state,
      money: state.money - cost,
      totalExpenses: state.totalExpenses + cost,
      trainees,
      logs,
      pendingEvent: null,
    }
  }

  const roll = Math.random()
  const resist = target.poachResist / 100
  if (roll > event.successChance * (1 - resist * 0.5)) {
    logs.push({ day: state.day, text: `【挖角危机】${target.name} 决定留在事务所。` })
    return { ...state, trainees, logs, pendingEvent: null }
  }

  target.status = 'left'
  logs.push({ day: state.day, text: `【挖角危机】${target.name} 被竞争对手挖走，离开了事务所！` })
  const result = checkVictory({ ...state, trainees })
  return {
    ...state,
    trainees,
    logs,
    pendingEvent: null,
    gameStatus: result || state.gameStatus,
  }
}

export function debutGroup(state, memberIds, groupName, stylingPayload = null) {
  const members = state.trainees.filter((t) => memberIds.includes(t.id))
  if (members.length < CFG.rating.minGroupSize || members.length > CFG.rating.maxGroupSize) {
    return { success: false, message: `出道人数需在 ${CFG.rating.minGroupSize}-${CFG.rating.maxGroupSize} 人之间` }
  }

  for (const m of members) {
    if (m.status !== 'trainee') return { success: false, message: `${m.name} 无法出道` }
    if (calcTraineeScore(m) < CFG.rating.debutScoreThreshold) {
      return { success: false, message: `${m.name} 综合评分未达标（需 ≥${CFG.rating.debutScoreThreshold}）` }
    }
  }

  const groupId = `g_${Date.now()}`
  let trainees = state.trainees.map((t) => {
    if (memberIds.includes(t.id)) {
      return { ...t, status: 'debuted', groupId }
    }
    return t
  })

  const avgStats = {}
  for (const key of CFG.stats) {
    avgStats[key] = Math.round(members.reduce((s, m) => s + m.stats[key], 0) / members.length)
  }

  let styling = null
  let stageFeedback = null
  const fanReactions = []
  let totalNewFans = 0
  let totalStylingCost = 0

  if (stylingPayload && stylingPayload.styling && stylingPayload.memberBonuses) {
    styling = { ...stylingPayload.styling, day: state.day }
    totalStylingCost = styling.budget

    if (state.money < totalStylingCost) {
      return { success: false, message: `造型资金不足（需 ¥${totalStylingCost.toLocaleString()}）` }
    }

    trainees = applyPrecomputedMemberBonuses(trainees, memberIds, stylingPayload.memberBonuses)

    stageFeedback = { ...stylingPayload.stageFeedback }
    totalNewFans = stageFeedback.initialFans + (stylingPayload.reactionFansGain || 0)

    const concept = CFG.styling.concepts[styling.conceptKey]
    if (stageFeedback.viral) {
      fanReactions.push({
        day: state.day,
        type: 'viral',
        text: `🔥 「${groupName || ''}」的${concept.label}舞台造型引爆社交平台！话题阅读量破亿！`,
      })
    }
    if (stageFeedback.criticScore >= 85) {
      fanReactions.push({
        day: state.day,
        type: 'critic',
        text: `⭐ 时尚评论家高度评价：完美诠释${concept.keywords.join('·')}概念！`,
      })
    } else if (stageFeedback.criticScore >= 70) {
      fanReactions.push({
        day: state.day,
        type: 'positive',
        text: `✨ 粉丝纷纷称赞造型：太适合她们了！`,
      })
    }
    if (stylingPayload.reactionFansGain > 0) {
      fanReactions.push({
        day: state.day,
        type: 'fans_gain',
        fansGain: stylingPayload.reactionFansGain,
        text: `💖 造型吸睛度爆表，狂揽 ${stylingPayload.reactionFansGain.toLocaleString()} 新粉！`,
      })
    }
  }

  const debutGroupObj = {
    id: groupId,
    name: groupName || `${members.map((m) => m.name[0]).join('')}组`,
    memberIds: [...memberIds],
    debutedDay: state.day,
    avgStats,
    totalSales: 0,
    singles: [],
    styling,
    stylingHistory: styling ? [{ ...styling }] : [],
  }

  const groups = [...state.groups, debutGroupObj]
  const logs = [...state.logs]

  logs.push({
    day: state.day,
    text: `🎉 组合「${debutGroupObj.name}」正式出道！成员：${members.map((m) => m.name).join('、')}`,
  })

  if (styling) {
    logs.push({
      day: state.day,
      text: `👗 出道造型：${styling.icon}${styling.conceptLabel}（${styling.tierLabel}）视觉评分 ${styling.visualScore}，花费 ¥${styling.budget.toLocaleString()}`,
    })
  }

  if (stageFeedback) {
    logs.push({
      day: state.day,
      text: `🎬 舞台反馈：媒体评分 ${stageFeedback.criticScore} 分${stageFeedback.viral ? '，话题引爆全网！' : '，反响热烈。'}`,
    })
    for (const r of fanReactions) {
      logs.push({ day: state.day, text: r.text })
    }
  }

  const traineesWithFans = trainees.map((t) => {
    if (!memberIds.includes(t.id)) return t
    return { ...t, fans: t.fans + Math.round(totalNewFans / Math.max(1, members.length)) }
  })

  return {
    success: true,
    state: {
      ...state,
      money: state.money - totalStylingCost,
      totalExpenses: state.totalExpenses + totalStylingCost,
      fans: state.fans + totalNewFans,
      trainees: traineesWithFans,
      groups,
      logs,
      pendingRating: false,
      lastStylingDay: { ...(state.lastStylingDay || {}), [groupId]: state.day },
      stylingHistory: {
        ...(state.stylingHistory || {}),
        [groupId]: styling ? [{ ...styling }] : [],
      },
    },
    styling,
    stageFeedback,
    groupId,
    visualScore: styling?.visualScore,
  }
}

export function releaseSingle(state, groupId) {
  const group = state.groups.find((g) => g.id === groupId)
  if (!group) return { success: false, message: '组合不存在' }

  const lastDay = state.lastSingleDay[groupId] || 0
  if (state.day - lastDay < CFG.single.cooldownDays) {
    return {
      success: false,
      message: `距上次发歌还需 ${CFG.single.cooldownDays - (state.day - lastDay)} 天`,
    }
  }

  if (state.money < CFG.single.creationCost) {
    return { success: false, message: '资金不足' }
  }

  const members = state.trainees.filter((t) => group.memberIds.includes(t.id))
  const statAvg =
    CFG.stats.reduce((s, k) => s + group.avgStats[k], 0) / CFG.stats.length
  const charmAvg = group.avgStats.charm
  const popularity = state.fans + members.reduce((s, m) => s + m.fans, 0)

  const feedback = calcStageFeedback(group, members, state.fans)

  const sales = Math.round(
    (CFG.single.baseSales +
      statAvg * CFG.single.statWeight * 50 +
      popularity * CFG.single.fansWeight * 0.08 +
      charmAvg * CFG.single.charmWeight * 30 +
      randInt(-200, 400)) *
      feedback.salesBoost *
      (1 + (feedback.score - 50) * 0.008)
  )

  const revenue = sales * CFG.single.revenuePerSale
  const groups = state.groups.map((g) => {
    if (g.id !== groupId) return g
    return {
      ...g,
      totalSales: g.totalSales + sales,
      singles: [
        ...g.singles,
        {
          day: state.day,
          sales,
          revenue,
          title: `单曲 Vol.${g.singles.length + 1}`,
          styling: g.styling,
          stageFeedback: feedback,
        },
      ],
    }
  })

  const fansGainFromSingle = Math.round(sales * 0.02) + feedback.extraFans
  const trainees = state.trainees.map((t) => {
    if (!group.memberIds.includes(t.id)) return t
    return {
      ...t,
      singlesReleased: t.singlesReleased + 1,
      fans: t.fans + Math.round(sales * 0.05) + Math.round(feedback.extraFans / Math.max(1, members.length)),
    }
  })

  const logs = [
    ...state.logs,
    {
      day: state.day,
      text: `💿 ${group.name} 发行新单曲，销量 ${sales.toLocaleString()}，收入 ¥${revenue.toLocaleString()}！`,
    },
  ]

  if (group.styling) {
    logs.push({
      day: state.day,
      text: `🎬 舞台造型评分 ${feedback.score}，媒体评价 ${feedback.criticScore} 分${feedback.viral ? '，🔥 造型引爆话题！' : ''}`,
    })
  }

  if (feedback.extraFans > 0) {
    logs.push({
      day: state.day,
      text: `💖 舞台造型吸引 ${feedback.extraFans.toLocaleString()} 新粉入坑！`,
    })
  }

  const reactions = generateStylingFanReaction(group, members, feedback)
  for (const r of reactions) {
    logs.push({ day: state.day, text: r.text })
    if (r.fansGain) {
      for (const t of trainees) {
        if (group.memberIds.includes(t.id)) {
          t.fans += Math.round(r.fansGain / members.length)
        }
      }
    }
  }

  return {
    success: true,
    state: {
      ...state,
      money: state.money - CFG.single.creationCost + revenue,
      totalRevenue: state.totalRevenue + revenue,
      totalExpenses: state.totalExpenses + CFG.single.creationCost,
      fans: state.fans + fansGainFromSingle + reactions.reduce((s, r) => s + (r.fansGain || 0), 0),
      groups,
      trainees,
      logs,
      lastSingleDay: { ...state.lastSingleDay, [groupId]: state.day },
    },
    sales,
    revenue,
    stageFeedback: feedback,
  }
}

export function calcStylingBudget(conceptKey, tierKey, isDebut = false) {
  const concept = CFG.styling.concepts[conceptKey]
  const tier = CFG.styling.budgetTiers[tierKey]
  if (!concept || !tier) return null
  const base = randInt(tier.minBudget, tier.maxBudget)
  const discount = isDebut ? CFG.styling.debutStylingDiscount : 1
  return Math.round(base * discount)
}

export function generateStylingPlan(conceptKey, tierKey, isDebut, members, relationships, fans) {
  const concept = CFG.styling.concepts[conceptKey]
  const tier = CFG.styling.budgetTiers[tierKey]
  if (!concept || !tier) return null

  const discount = isDebut ? CFG.styling.debutStylingDiscount : 1
  const budget = Math.round(((tier.minBudget + tier.maxBudget) / 2) * discount)

  const visual = calcStylingVisualScore(
    { relationships },
    { conceptKey, tierKey },
    members
  )

  const sf = CFG.styling.stageFeedback
  const bonusAvg = Object.values(concept.statBonus).reduce(
    (s, r) => s + (r[0] + r[1]) / 2,
    0
  )
  const criticScore = Math.max(
    40,
    Math.min(100, Math.round(visual + tier.baseMultiplier * 8 + bonusAvg * 0.6))
  )

  const viralChance = sf.viralChanceBase * tier.baseMultiplier * concept.stageEnergy
  const viral = criticScore >= 70 && viralChance >= 0.06

  let extraFans = 0
  let salesBoost = 1
  if (viral) {
    extraFans = Math.round(
      ((sf.viralFansGain[0] + sf.viralFansGain[1]) / 2) * tier.fansMultiplier
    )
    salesBoost = (sf.viralSalesBoost[0] + sf.viralSalesBoost[1]) / 2
  }

  const stageFeedback = {
    score: visual,
    viral,
    extraFans,
    salesBoost,
    criticScore,
    concept: concept.label,
    keywords: concept.keywords,
    initialFans: extraFans,
  }

  const memberBonuses = {}
  for (const t of members) {
    const bonuses = {}
    for (const [stat, range] of Object.entries(concept.statBonus)) {
      const gain = Math.round(((range[0] + range[1]) / 2) * tier.baseMultiplier)
      bonuses[stat] = gain
    }
    memberBonuses[t.id] = bonuses
  }

  let reactionFansGain = 0
  if (tier.baseMultiplier >= 1.2) {
    reactionFansGain = members.reduce(
      (s, m) => s + Math.round((visual - 50) * 5 * tier.fansMultiplier),
      0
    )
    reactionFansGain = Math.max(0, reactionFansGain)
  }

  return {
    styling: {
      conceptKey,
      tierKey,
      budget,
      conceptLabel: concept.label,
      tierLabel: tier.label,
      icon: concept.icon,
      color: concept.color,
      visualScore: visual,
    },
    stageFeedback,
    memberBonuses,
    reactionFansGain,
    viralChance: Math.round(viralChance * 100),
  }
}

function applyPrecomputedMemberBonuses(trainees, memberIds, memberBonuses) {
  return trainees.map((t) => {
    if (!memberIds.includes(t.id)) return t
    const bonuses = memberBonuses[t.id] || {}
    const newStats = { ...t.stats }
    for (const [stat, gain] of Object.entries(bonuses)) {
      newStats[stat] = clamp(newStats[stat] + gain, 0, CFG.thresholds.statCap)
    }
    return { ...t, stats: newStats }
  })
}

export function calcStylingVisualScore(group, styling, members) {
  const sf = CFG.styling.stageFeedback
  const tier = CFG.styling.budgetTiers[styling.tierKey]
  const concept = CFG.styling.concepts[styling.conceptKey]
  if (!tier || !concept) return 0

  const budgetScore = tier.baseMultiplier * 100
  const avgLooks =
    members.reduce((s, m) => s + m.stats.looks, 0) / Math.max(1, members.length)
  const looksScore = avgLooks * 1.2

  let synergyScore = 0
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const rel = getRelationship(group.relationships || {}, members[i].id, members[j].id)
      synergyScore += rel * 0.5
    }
  }
  synergyScore = synergyScore / Math.max(1, members.length)

  const raw =
    sf.baseVisualScore +
    budgetScore * sf.stylingWeight +
    looksScore * sf.memberLooksWeight +
    synergyScore * sf.synergyWeight

  return Math.round(clamp(raw, 30, 100))
}

export function applyStylingStatBonuses(state, groupId, styling) {
  const concept = CFG.styling.concepts[styling.conceptKey]
  const tier = CFG.styling.budgetTiers[styling.tierKey]
  if (!concept || !tier) return state.trainees

  const trainees = state.trainees.map((t) => ({ ...t, stats: { ...t.stats } }))
  const group = state.groups.find((g) => g.id === groupId)
  if (!group) return trainees

  for (const t of trainees) {
    if (!group.memberIds.includes(t.id)) continue
    for (const [stat, range] of Object.entries(concept.statBonus)) {
      const gain = Math.round(randInt(range[0], range[1]) * tier.baseMultiplier)
      t.stats[stat] = clamp(t.stats[stat] + gain, 0, CFG.thresholds.statCap)
    }
  }
  return trainees
}

export function planStyling(state, groupId, stylingPayload = null) {
  const group = state.groups.find((g) => g.id === groupId)
  if (!group) return { success: false, message: '组合不存在' }

  if (!stylingPayload || !stylingPayload.styling || !stylingPayload.memberBonuses) {
    return { success: false, message: '造型参数无效' }
  }

  const lastDay = state.lastStylingDay?.[groupId] || 0
  if (state.day - lastDay < CFG.styling.restyleCooldownDays && group.styling) {
    return {
      success: false,
      message: `距上次造型还需 ${CFG.styling.restyleCooldownDays - (state.day - lastDay)} 天`,
    }
  }

  const styling = { ...stylingPayload.styling, day: state.day }
  const budget = styling.budget
  if (state.money < budget) {
    return { success: false, message: `资金不足（需 ¥${budget.toLocaleString()}）` }
  }

  const members = state.trainees.filter((t) => group.memberIds.includes(t.id))
  let trainees = state.trainees.map((t) => ({ ...t, stats: { ...t.stats } }))
  trainees = applyPrecomputedMemberBonuses(trainees, group.memberIds, stylingPayload.memberBonuses)

  const visualScore = styling.visualScore
  const groups = state.groups.map((g) => {
    if (g.id !== groupId) return g
    return {
      ...g,
      styling,
      stylingHistory: [...(g.stylingHistory || []), { ...styling }],
    }
  })

  const logs = [
    ...state.logs,
    {
      day: state.day,
      text: `👗 「${group.name}」完成${styling.icon}${styling.conceptLabel}造型企划（${styling.tierLabel}），花费 ¥${budget.toLocaleString()}，视觉评分 ${visualScore}！`,
    },
  ]

  if (stylingPayload.reactionFansGain > 0) {
    logs.push({
      day: state.day,
      text: `💖 造型引发讨论，组合获得 ${stylingPayload.reactionFansGain.toLocaleString()} 新粉关注！`,
    })
  }

  const traineesWithFans = trainees.map((t) => {
    if (!group.memberIds.includes(t.id)) return t
    const perMember = Math.round(stylingPayload.reactionFansGain / Math.max(1, members.length))
    return { ...t, fans: t.fans + perMember }
  })

  return {
    success: true,
    state: {
      ...state,
      money: state.money - budget,
      totalExpenses: state.totalExpenses + budget,
      fans: state.fans + stylingPayload.reactionFansGain,
      trainees: traineesWithFans,
      groups,
      logs,
      lastStylingDay: { ...(state.lastStylingDay || {}), [groupId]: state.day },
      stylingHistory: {
        ...(state.stylingHistory || {}),
        [groupId]: [...(state.stylingHistory?.[groupId] || []), { ...styling }],
      },
    },
    styling,
    visualScore,
  }
}

export function calcStageFeedback(group, members, currentFans) {
  const sf = CFG.styling.stageFeedback
  const styling = group.styling
  if (!styling) {
    return { score: 50, viral: false, extraFans: 0, salesBoost: 1, criticScore: 55 }
  }

  const tier = CFG.styling.budgetTiers[styling.tierKey]
  const concept = CFG.styling.concepts[styling.conceptKey]
  const baseScore = styling.visualScore || calcStylingVisualScore(group, styling, members)

  const criticScore = Math.round(
    baseScore +
      tier.baseMultiplier * 8 +
      Object.values(concept.statBonus).reduce((s, r) => s + (r[0] + r[1]) / 4, 0) * sf.criticBonusBase * 10
  )

  const viralRoll = Math.random()
  const viralChance = sf.viralChanceBase * tier.baseMultiplier * concept.stageEnergy
  const viral = viralRoll < viralChance && criticScore >= 70

  let extraFans = 0
  let salesBoost = 1
  if (viral) {
    extraFans = Math.round(randInt(sf.viralFansGain[0], sf.viralFansGain[1]) * tier.fansMultiplier)
    salesBoost = randFloat(sf.viralSalesBoost[0], sf.viralSalesBoost[1])
  }

  return {
    score: clamp(Math.round(baseScore), 30, 100),
    viral,
    extraFans,
    salesBoost,
    criticScore: clamp(criticScore, 40, 100),
    concept: concept.label,
    keywords: concept.keywords,
  }
}

export function generateStylingFanReaction(group, members, feedback) {
  const concept = CFG.styling.concepts[group.styling?.conceptKey]
  if (!concept) return []

  const reactions = []
  if (feedback.viral) {
    reactions.push({
      day: group.debutedDay,
      type: 'viral',
      text: `🔥 「${group.name}」的${concept.label}舞台造型引爆社交平台！话题阅读量破亿！`,
    })
  }

  if (feedback.criticScore >= 85) {
    reactions.push({
      day: group.debutedDay,
      type: 'critic',
      text: `⭐ 时尚评论家高度评价「${group.name}」造型：完美诠释${concept.keywords.join('·')}概念！`,
    })
  } else if (feedback.criticScore >= 70) {
    reactions.push({
      day: group.debutedDay,
      type: 'positive',
      text: `✨ 粉丝纷纷称赞「${group.name}」的${concept.label}造型：太适合她们了！`,
    })
  }

  const tier = CFG.styling.budgetTiers[group.styling?.tierKey]
  if (tier && tier.baseMultiplier >= 1.2) {
    const fansGain = members.reduce(
      (s, m) => s + Math.round((feedback.score - 50) * 5 * tier.fansMultiplier),
      0
    )
    reactions.push({
      day: group.debutedDay,
      type: 'fans_gain',
      fansGain: Math.max(0, fansGain),
      text: `💖 造型吸睛度爆表，「${group.name}」狂揽 ${Math.max(0, fansGain).toLocaleString()} 新粉！`,
    })
  }

  return reactions
}

export function getRatingResults(state) {
  return getActiveTrainees(state)
    .filter((t) => t.status === 'trainee')
    .map((t) => ({
      ...t,
      score: calcTraineeScore(t),
      canDebut: calcTraineeScore(t) >= CFG.rating.debutScoreThreshold,
    }))
    .sort((a, b) => b.score - a.score)
}
