import { Context, Schema } from 'koishi'


export const name = 'good-morning-and-night'

// 默认早安文本库
const defaultMorningTexts = [
  '早上好呀~ 新的一天开始了呢！(｡◕‿◕｡)',
  '早安喵~ 今天也要加油哦！(๑•̀ㅂ•́)و✧',
  '早上好！愿你今天充满阳光和快乐~ ✨',
  '早安呀~ 又是美好的一天呢！(◕‿◕)♡',
  '早上好！今天也要元气满满哦~ (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
  '早安喵~ 新的一天，新的开始！(๑˃̵ᴗ˂̵)و',
  '早上好呀~ 愿你今天一切顺利！(｡♥‿♥｡)',
  '早安！今天也要开开心心的哦~ ✧(>o<)ﾉ✧',
]

// 默认晚安文本库
const defaultNightTexts = [
  '晚安呀~ 做个好梦哦！(｡◕‿◕｡)',
  '晚安喵~ 愿你梦里有星星和月亮~ ✨',
  '晚安！今天辛苦啦，好好休息吧~ (๑•̀ㅂ•́)و✧',
  '晚安呀~ 愿你睡得香甜，梦得美好~ (◕‿◕)♡',
  '晚安喵~ 明天又是新的一天呢！(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
  '晚安！愿你今晚有个好梦~ (๑˃̵ᴗ˂̵)و',
  '晚安呀~ 好好休息，明天见！(｡♥‿♥｡)',
  '晚安喵~ 愿你睡得安稳，梦得甜蜜~ ✧(>o<)ﾉ✧',
]

export interface Config {
  morningKeywords: string[]
  nightKeywords: string[]
  enableTimeLimit: boolean
  morningStartHour: number
  morningEndHour: number
  nightStartHour: number
  nightEndHour: number
}

export const Config: Schema<Config> = Schema.object({
  morningKeywords: Schema.array(String).default(['早', '早安', '早上好', 'morning', 'おはよう']).description('早安触发关键词列表'),
  nightKeywords: Schema.array(String).default(['晚', '晚安', '晚上好', 'night', 'おやすみ']).description('晚安触发关键词列表'),
  enableTimeLimit: Schema.boolean().default(true).description('是否启用时间限制'),
  morningStartHour: Schema.number().default(5).min(0).max(23).description('早安允许开始时间（小时）'),
  morningEndHour: Schema.number().default(12).min(0).max(23).description('早安允许结束时间（小时）'),
  nightStartHour: Schema.number().default(18).min(0).max(23).description('晚安允许开始时间（小时）'),
  nightEndHour: Schema.number().default(6).min(0).max(23).description('晚安允许结束时间（小时，可跨天）'),
})

export function apply(ctx: Context, config: Config) {
  // 存储用户自定义的早晚安文本
  const userTexts = new Map<string, { morning?: string[], night?: string[] }>()
  // 存储用户的上次晚安时间和上次早安时间
  const userTimes = new Map<string, { lastNight?: Date, lastMorning?: Date }>()

  // 获取当前小时
  function getCurrentHour(): number {
    return new Date().getHours()
  }

  // 格式化时间差（小时和分钟，具体到分钟）
  function formatTimeDiff(ms: number): string {
    const hours = Math.floor(ms / (1000 * 60 * 60))
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60))
    if (hours > 0) {
      return `${hours}小时${minutes}分钟`
    } else if (minutes > 0) {
      return `${minutes}分钟`
    } else {
      return '不到1分钟'
    }
  }

  // 检查时间是否在允许范围内
  function isTimeAllowed(isMorning: boolean): boolean {
    if (!config.enableTimeLimit) return true

    const hour = getCurrentHour()
    
    if (isMorning) {
      // 早安时间检查
      if (config.morningStartHour <= config.morningEndHour) {
        return hour >= config.morningStartHour && hour <= config.morningEndHour
      } else {
        // 跨天情况（如 5-12 表示 5点到12点）
        return hour >= config.morningStartHour || hour <= config.morningEndHour
      }
    } else {
      // 晚安时间检查
      if (config.nightStartHour <= config.nightEndHour) {
        return hour >= config.nightStartHour && hour <= config.nightEndHour
      } else {
        // 跨天情况（如 18-6 表示 18点到次日6点）
        return hour >= config.nightStartHour || hour <= config.nightEndHour
      }
    }
  }

  // 获取用户的早晚安文本（优先使用自定义，否则使用默认）
  function getUserTexts(userId: string, isMorning: boolean): string[] {
    const user = userTexts.get(userId)
    if (isMorning) {
      return user?.morning || defaultMorningTexts
    } else {
      return user?.night || defaultNightTexts
    }
  }

  // 随机选择一条文本
  function getRandomText(texts: string[]): string {
    return texts[Math.floor(Math.random() * texts.length)]
  }

  // 处理早安和晚安 - 使用中间件处理，但需要检查是否是命令
  ctx.middleware(async (session, next) => {
    if (!session?.content) return next()
    const content = session.content.trim()
    
    // 如果消息以命令前缀开头（如 / 或 !），则跳过处理
    if (content.startsWith('/') || content.startsWith('!')) {
      return next()
    }
    
    // 精确匹配关键词（避免"早安设置"这样的命令被误触发）
    const isMorningKeyword = config.morningKeywords.some(keyword => 
      content === keyword
    )
    const isNightKeyword = config.nightKeywords.some(keyword => 
      content === keyword
    )

    if (isMorningKeyword) {
      if (!isTimeAllowed(true)) {
        return `现在不是早安时间哦~ 早安时间：${config.morningStartHour}:00 - ${config.morningEndHour}:00 (｡•́︿•̀｡)`
      }
      const userId = session.userId || ''
      const now = new Date()
      
      // 获取或创建用户时间记录
      if (!userTimes.has(userId)) {
        userTimes.set(userId, {})
      }
      const userTime = userTimes.get(userId)!
      
      // 计算睡眠时间（从上次晚安到现在）
      let sleepTimeText = ''
      if (userTime.lastNight) {
        const sleepMs = now.getTime() - userTime.lastNight.getTime()
        const sleepTime = formatTimeDiff(sleepMs)
        sleepTimeText = `\n你睡了 ${sleepTime} 呢~ (◕‿◕)♡`
      } else {
        sleepTimeText = '\n这是你第一次说早安呢~ 记得晚上说晚安哦！(｡◕‿◕｡)'
      }
      
      // 更新上次早安时间
      userTime.lastMorning = now
      
      const texts = getUserTexts(userId, true)
      const text = getRandomText(texts)
      return text + sleepTimeText
    }

    if (isNightKeyword) {
      if (!isTimeAllowed(false)) {
        return `现在不是晚安时间哦~ 晚安时间：${config.nightStartHour}:00 - ${config.nightEndHour}:00 (｡•́︿•̀｡)`
      }
      const userId = session.userId || ''
      const now = new Date()
      
      // 获取或创建用户时间记录
      if (!userTimes.has(userId)) {
        userTimes.set(userId, {})
      }
      const userTime = userTimes.get(userId)!
      
      // 计算清醒时间（从上次早安到现在）
      let awakeTimeText = ''
      if (userTime.lastMorning) {
        const awakeMs = now.getTime() - userTime.lastMorning.getTime()
        const awakeTime = formatTimeDiff(awakeMs)
        awakeTimeText = `\n你今天清醒了 ${awakeTime} 呢~ 辛苦啦！(◕‿◕)♡`
      } else {
        awakeTimeText = '\n这是你第一次说晚安呢~ 记得早上说早安哦！(｡◕‿◕｡)'
      }
      
      // 更新上次晚安时间
      userTime.lastNight = now
      
      const texts = getUserTexts(userId, false)
      const text = getRandomText(texts)
      return text + awakeTimeText
    }

    return next()
  })

  // 设置自定义早安文本
  ctx.command('早安设置 <text:text>', '设置你的自定义早安文本（可爱点喵~）')
    .action(({ session }, text) => {
      if (!session) return
      if (!text) {
        return '请提供你要设置的早安文本哦~ 例如：早安设置 早上好呀~ 今天也要加油！(｡◕‿◕｡)'
      }
      const userId = session.userId || ''
      if (!userTexts.has(userId)) {
        userTexts.set(userId, {})
      }
      const user = userTexts.get(userId)
      if (!user) return
      if (!user.morning) {
        user.morning = []
      }
      user.morning.push(text)
      return `已添加你的自定义早安文本：${text} 喵~ (◕‿◕)♡`
    })

  // 设置自定义晚安文本
  ctx.command('晚安设置 <text:text>', '设置你的自定义晚安文本（可爱点喵~）')
    .action(({ session }, text) => {
      if (!session) return
      if (!text) {
        return '请提供你要设置的晚安文本哦~ 例如：晚安设置 晚安呀~ 做个好梦！(｡◕‿◕｡)'
      }
      const userId = session.userId || ''
      if (!userTexts.has(userId)) {
        userTexts.set(userId, {})
      }
      const user = userTexts.get(userId)
      if (!user) return
      if (!user.night) {
        user.night = []
      }
      user.night.push(text)
      return `已添加你的自定义晚安文本：${text} 喵~ (◕‿◕)♡`
    })

  // 查看我的早晚安文本列表
  ctx.command('我的早晚安', '查看你设置的自定义早晚安文本列表')
    .action(({ session }) => {
      if (!session) return
      const userId = session.userId || ''
      const user = userTexts.get(userId)
      
      if (!user || (!user.morning && !user.night)) {
        return '你还没有设置自定义的早晚安文本哦~ 使用"早安设置"或"晚安设置"来添加吧！(｡◕‿◕｡)'
      }

      let result = '你的自定义文本列表：\n'
      if (user.morning && user.morning.length > 0) {
        result += '\n早安文本：\n'
        user.morning.forEach((text, index) => {
          result += `${index + 1}. ${text}\n`
        })
      }
      if (user.night && user.night.length > 0) {
        result += '\n晚安文本：\n'
        user.night.forEach((text, index) => {
          result += `${index + 1}. ${text}\n`
        })
      }
      return result
    })

  // 删除自定义文本
  ctx.command('删除早安 <index:number>', '删除指定编号的自定义早安文本')
    .action(({ session }, index) => {
      if (!session) return
      const userId = session.userId || ''
      const user = userTexts.get(userId)
      if (!user || !user.morning || user.morning.length === 0) {
        return '你还没有设置自定义早安文本哦~ (｡•́︿•̀｡)'
      }
      if (index < 1 || index > user.morning.length) {
        return `编号无效哦~ 请输入 1-${user.morning.length} 之间的数字 (｡•́︿•̀｡)`
      }
      const deleted = user.morning.splice(index - 1, 1)[0]
      if (user.morning.length === 0) {
        delete user.morning
      }
      return `已删除：${deleted} 喵~ (◕‿◕)♡`
    })

  ctx.command('删除晚安 <index:number>', '删除指定编号的自定义晚安文本')
    .action(({ session }, index) => {
      if (!session) return
      const userId = session.userId || ''
      const user = userTexts.get(userId)
      if (!user || !user.night || user.night.length === 0) {
        return '你还没有设置自定义晚安文本哦~ (｡•́︿•̀｡)'
      }
      if (index < 1 || index > user.night.length) {
        return `编号无效哦~ 请输入 1-${user.night.length} 之间的数字 (｡•́︿•̀｡)`
      }
      const deleted = user.night.splice(index - 1, 1)[0]
      if (user.night.length === 0) {
        delete user.night
      }
      return `已删除：${deleted} 喵~ (◕‿◕)♡`
    })

  // 清空自定义文本
  ctx.command('清空早安', '清空所有自定义早安文本')
    .action(({ session }) => {
      if (!session) return
      const userId = session.userId || ''
      const user = userTexts.get(userId)
      if (!user || !user.morning || user.morning.length === 0) {
        return '你还没有设置自定义早安文本哦~ (｡•́︿•̀｡)'
      }
      delete user.morning
      return '已清空所有自定义早安文本~ 现在会使用默认文本哦 (◕‿◕)♡'
    })

  ctx.command('清空晚安', '清空所有自定义晚安文本')
    .action(({ session }) => {
      if (!session) return
      const userId = session.userId || ''
      const user = userTexts.get(userId)
      if (!user || !user.night || user.night.length === 0) {
        return '你还没有设置自定义晚安文本哦~ (｡•́︿•̀｡)'
      }
      delete user.night
      return '已清空所有自定义晚安文本~ 现在会使用默认文本哦 (◕‿◕)♡'
    })
}

