/**
 * 偶像养成事务所 — 全部数值规则集中配置
 * 调整平衡性时只需修改此文件
 */
export const GAME_CONFIG = {
  // ── 胜利 / 失败条件 ──
  victory: {
    targetGroups: 3,        // 需培养出道组合数
    totalDays: 1095,        // 3 年（天）
    requirePositiveProfit: true,
  },

  // ── 初始资源 ──
  initial: {
    money: 80000,
    fans: 200,
    traineeCount: 5,
    statMin: 18,
    statMax: 42,
    fatigue: 10,
    stress: 8,
  },

  // ── 五维属性键名 ──
  stats: ['vocal', 'dance', 'rap', 'looks', 'charm'],
  statLabels: {
    vocal: '唱功',
    dance: '舞蹈',
    rap: '说唱',
    looks: '颜值',
    charm: '魅力',
  },

  // ── 日程活动 ──
  activities: {
    vocal: {
      label: '声乐课',
      icon: '🎤',
      statGain: { vocal: [4, 7] },
      fatigue: [10, 14],
      stress: [2, 4],
      moneyCost: 400,
      requiresTraining: true,
    },
    dance: {
      label: '舞蹈课',
      icon: '💃',
      statGain: { dance: [4, 7] },
      fatigue: [12, 16],
      stress: [2, 4],
      moneyCost: 400,
      requiresTraining: true,
    },
    rap: {
      label: '说唱课',
      icon: '🎧',
      statGain: { rap: [4, 7] },
      fatigue: [10, 14],
      stress: [3, 5],
      moneyCost: 400,
      requiresTraining: true,
    },
    physical: {
      label: '体能训练',
      icon: '🏋️',
      statGain: { dance: [1, 3], looks: [0, 1] },
      fatigue: [6, 10],
      stress: [-2, 0],
      moneyCost: 250,
      requiresTraining: true,
    },
    rest: {
      label: '休息',
      icon: '😴',
      statGain: {},
      fatigue: [-28, -18],
      stress: [-10, -5],
      moneyCost: 0,
      requiresTraining: false,
    },
    pr: {
      label: '公关活动',
      icon: '📸',
      statGain: { charm: [2, 4], looks: [1, 3] },
      fatigue: [5, 8],
      stress: [6, 14],
      fansGain: [80, 250],
      moneyCost: 1200,
      requiresTraining: false,
    },
  },

  // ── 疲劳 / 压力阈值 ──
  thresholds: {
    fatigueExhausted: 75,   // 训练效果减半
    fatigueCollapse: 92,    // 强制休息
    stressHigh: 65,         // 训练效果 -20%
    stressBreakdown: 88,    // 当天无法训练
    statCap: 100,
  },

  // ── 每日运营成本 ──
  dailyCosts: {
    baseOperatingCost: 600,
    perTraineeCost: 250,
    perDebutedCost: 800,
    perGroupCost: 500,
  },

  // ── 周末内部评级 ──
  rating: {
    interval: 7,
    debutScoreThreshold: 58,  // 综合评分达标可出道
    minGroupSize: 2,
    maxGroupSize: 5,
    scoreWeights: {
      vocal: 0.22,
      dance: 0.22,
      rap: 0.16,
      looks: 0.2,
      charm: 0.2,
    },
  },

  // ── 单曲发行 ──
  single: {
    creationCost: 15000,
    baseSales: 800,
    statWeight: 0.45,
    fansWeight: 0.35,
    charmWeight: 0.2,
    revenuePerSale: 6,
    cooldownDays: 30,
  },

  // ── 练习生关系 ──
  relationships: {
    min: -100,
    max: 100,
    synergyThreshold: 55,       // 默契线
    competitionThreshold: -35,    // 竞争线
    synergyBonus: 0.25,           // 默契训练加成
    competitionStress: [12, 22],
    dailyDrift: [-3, 3],
    trainingTogether: [4, 9],
    statGapCompetition: 18,
    initialRange: [-15, 25],
  },

  // ── 随机事件 ──
  events: {
    dailyChance: 0.18,
    types: {
      negative_news: {
        label: '负面新闻',
        weight: 22,
        fansLoss: [150, 600],
        stressGain: [8, 18],
        description: '媒体曝出练习生训练期间发生冲突，粉丝舆论下滑。',
      },
      poaching: {
        label: '挖角危机',
        weight: 14,
        successChance: 0.28,
        description: '竞争对手试图挖走你旗下最有潜力的练习生！',
      },
      illness: {
        label: '生病',
        weight: 20,
        duration: [2, 4],
        statDecay: [1, 3],
        stressGain: [5, 10],
        description: '一名练习生身体不适，需要休养。',
      },
      inspiration: {
        label: '灵感爆发',
        weight: 22,
        statBoost: [6, 14],
        description: '一名练习生突然迸发出创作灵感，能力大幅提升！',
      },
      fan_surge: {
        label: '粉丝暴涨',
        weight: 22,
        fansGain: [300, 900],
        description: '一段练习室花絮意外走红，粉丝数激增！',
      },
    },
  },

  // ── 练习生名字池 ──
  names: [
    '林星遥', '苏晚晴', '陈予安', '顾念初', '沈知夏',
    '江月白', '陆清欢', '唐小满', '许未央', '韩鹿鸣',
    '方念慈', '宋时雨', '叶知秋', '周慕青', '赵星河',
  ],

  // ── 服装造型企划 ──
  styling: {
    budgetTiers: {
      economy: {
        label: '经济型',
        icon: '💰',
        minBudget: 8000,
        maxBudget: 15000,
        baseMultiplier: 0.85,
        fansMultiplier: 0.8,
        description: '控制成本，基础款造型',
      },
      standard: {
        label: '标准型',
        icon: '💎',
        minBudget: 20000,
        maxBudget: 35000,
        baseMultiplier: 1.0,
        fansMultiplier: 1.0,
        description: '均衡投入，品质可靠',
      },
      premium: {
        label: '豪华型',
        icon: '👑',
        minBudget: 45000,
        maxBudget: 70000,
        baseMultiplier: 1.2,
        fansMultiplier: 1.25,
        description: '大牌定制，完美呈现',
      },
      luxury: {
        label: '奢侈型',
        icon: '✨',
        minBudget: 80000,
        maxBudget: 120000,
        baseMultiplier: 1.4,
        fansMultiplier: 1.6,
        description: '不计成本，话题制造',
      },
    },
    concepts: {
      cute: {
        label: '清新可爱',
        icon: '🌸',
        color: '#ffb6c1',
        statBonus: { charm: [8, 14], looks: [4, 8] },
        fanAppeal: 'teen',
        stageEnergy: 1.05,
        keywords: ['元气', '少女', '甜美', '校园'],
        description: '清新甜美的校园风，吸引青少年粉丝',
      },
      girlcrush: {
        label: 'Girl Crush',
        icon: '🔥',
        color: '#8b0000',
        statBonus: { charm: [6, 12], dance: [4, 10] },
        fanAppeal: 'young_adult',
        stageEnergy: 1.15,
        keywords: ['强势', '酷飒', '自信', '街头'],
        description: '强势酷飒的街头风，展现女性力量',
      },
      elegant: {
        label: '优雅知性',
        icon: '🌹',
        color: '#4a0080',
        statBonus: { charm: [10, 16], looks: [6, 10] },
        fanAppeal: 'adult',
        stageEnergy: 0.95,
        keywords: ['优雅', '成熟', '知性', '高贵'],
        description: '高贵优雅的成熟风，吸引高净值粉丝',
      },
      fantasy: {
        label: '奇幻梦幻',
        icon: '🦋',
        color: '#6a5acd',
        statBonus: { looks: [10, 16], vocal: [2, 6] },
        fanAppeal: 'all',
        stageEnergy: 1.1,
        keywords: ['梦幻', '童话', '神秘', '星空'],
        description: '梦幻唯美的概念风，打造视觉盛宴',
      },
      retro: {
        label: '复古怀旧',
        icon: '📻',
        color: '#cd853f',
        statBonus: { vocal: [6, 12], charm: [4, 8] },
        fanAppeal: 'nostalgic',
        stageEnergy: 0.9,
        keywords: ['复古', '年代', '经典', '怀旧'],
        description: '跨越年代的复古风，引发情感共鸣',
      },
      futuristic: {
        label: '未来科技',
        icon: '🚀',
        color: '#00ced1',
        statBonus: { rap: [6, 12], dance: [4, 8] },
        fanAppeal: 'trendy',
        stageEnergy: 1.2,
        keywords: ['科技', '赛博', '前卫', '未来'],
        description: '前卫科技的未来风，引领潮流话题',
      },
      hiphop: {
        label: 'Hip-Hop',
        icon: '🎤',
        color: '#2f4f4f',
        statBonus: { rap: [10, 18], dance: [4, 8] },
        fanAppeal: 'youth',
        stageEnergy: 1.18,
        keywords: ['嘻哈', '街头', '自由', '态度'],
        description: '街头嘻哈风，展现真实态度与实力',
      },
      pure: {
        label: '纯白圣洁',
        icon: '🤍',
        color: '#f5f5f5',
        statBonus: { looks: [8, 14], vocal: [4, 8] },
        fanAppeal: 'core',
        stageEnergy: 0.92,
        keywords: ['纯洁', '清新', '天使', '白裙'],
        description: '纯净无暇的白裙风，触动核心粉丝心灵',
      },
    },
    stageFeedback: {
      baseVisualScore: 60,
      stylingWeight: 0.35,
      memberLooksWeight: 0.45,
      synergyWeight: 0.2,
      viralChanceBase: 0.04,
      viralFansGain: [3000, 12000],
      viralSalesBoost: [1.15, 1.4],
      criticBonusBase: 0.06,
    },
    restyleCooldownDays: 45,
    debutStylingDiscount: 0.8,
  },

  // ── 存档 ──
  storage: {
    savesKey: 'idol-agency-saves-v1',
    themeKey: 'idol-agency-theme',
    maxSlots: 5,
  },
}
