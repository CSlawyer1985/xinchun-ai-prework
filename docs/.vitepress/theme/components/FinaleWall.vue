<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import { alumniCohorts, type AlumniMember } from './alumni-data'

type StoryItem = {
  id: string
  seq: number
  name: string
  anonymous: boolean
  cohort: string
  wish: string
  story?: string
  allowPublic: boolean
  pinned: boolean
  hidden: boolean
  createdAt: number
}

type LyricLine = { t: number; line: string }

type ActiveBullet = {
  uid: string
  item: StoryItem
  lane: number
  x: number
  speed: number
  estWidth: number
  paused: boolean
}

type ActiveLantern = {
  uid: string
  item: StoryItem
  depth: number // 0.25 (远景) ~ 1.0 (近景)
  layer: 'far' | 'mid' | 'near'
  baseX: number // 0 ~ 1 视口横向比例
  y: number // 当前纵向像素（从底部往上减小）
  speed: number // px/s
  swayAmp: number
  swayFreq: number
  phase: number
  age: number
  paused: boolean
  isFresh?: boolean
}

const COHORTS = ['第一期', '第二期', '第三期', '第四期', '嘉宾与好友'] as const

// 学员姓名 -> 头像智能匹配（支持去“律师/同学”尾缀、大小写忽略、note 别名如 Cathy/王琳）
function normalizeAlumniName(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/(律师|同学|老师|法官|检察官)$/g, '')
    .replace(/[\s·\-_（）()「」【】|｜.,，。]+/g, '')
}

type IndexedAlumni = {
  cohortPrefix: string
  member: AlumniMember
  keys: string[]
}

const indexedAlumni: IndexedAlumni[] = alumniCohorts.flatMap((group) => {
  const cohortPrefix = group.title.replace(/学员$/, '') // 第一期 / 第二期 / 第三期 / 第四期
  return group.members.map((member) => {
    const keys = new Set<string>()
    const n1 = normalizeAlumniName(member.name)
    if (n1) keys.add(n1)
    if (member.note) {
      const n2 = normalizeAlumniName(member.note)
      if (n2 && n2.length >= 2) keys.add(n2)
      const combined = normalizeAlumniName(`${member.name}${member.note}`)
      if (combined) keys.add(combined)
    }
    return { cohortPrefix, member, keys: Array.from(keys) }
  })
})

const avatarCache = new Map<string, string | null>()

function matchAlumniAvatar(item: StoryItem): string | null {
  if (item.anonymous || !item.name) return null
  const cacheKey = `${item.cohort}::${item.name}`
  if (avatarCache.has(cacheKey)) return avatarCache.get(cacheKey) ?? null

  const norm = normalizeAlumniName(item.name)
  if (!norm || norm.length < 2) {
    avatarCache.set(cacheKey, null)
    return null
  }

  // 1. 优先在同期学员中精确匹配
  const sameCohortExact = indexedAlumni.find(
    (entry) => entry.cohortPrefix === item.cohort && entry.keys.includes(norm)
  )
  if (sameCohortExact) {
    const url = withBase(sameCohortExact.member.image)
    avatarCache.set(cacheKey, url)
    return url
  }

  // 2. 全期精确匹配
  const anyExact = indexedAlumni.find((entry) => entry.keys.includes(norm))
  if (anyExact) {
    const url = withBase(anyExact.member.image)
    avatarCache.set(cacheKey, url)
    return url
  }

  // 3. 容错匹配（如输入“张三-海泰”包含真实姓名 >= 2 字）
  const fuzzy = indexedAlumni.find(
    (entry) =>
      entry.cohortPrefix === item.cohort &&
      entry.keys.some((k) => k.length >= 2 && (norm.includes(k) || k.includes(norm)))
  )
  const url = fuzzy ? withBase(fuzzy.member.image) : null
  avatarCache.set(cacheKey, url)
  return url
}

const ANTHEM_LYRICS: LyricLine[] = [
  { t: 0, line: '♪ 《逐法之光》前奏' },
  { t: 26.4, line: '夜色落下，灯火升起，我们相聚在四明山下' },
  { t: 33.4, line: '有人来自审判的席前，有人奔走在庭审路上' },
  { t: 40.0, line: '有人守着企业的边界，有人追问制度的方向' },
  { t: 55.3, line: '法官思考裁判的分寸，律师寻找破局的方法' },
  { t: 74.6, line: '不同的身份，不同的困惑，都在这里重新出发' },
  { t: 82.2, line: '做业务和技术的双语者，听得懂需求，也看得清方向' },
  { t: 88.8, line: '懂法律的判断，懂工具的力量，让专业穿过新的浪潮' },
  { t: 102.0, line: '了解本质，掌握技法，把知识传给更多同行的人啊' },
  { t: 125.9, line: '我们不只追逐工具，也不迷信神奇回答' },
  { t: 138.7, line: '我们不把技术藏在高墙，也不让焦虑变成沉默' },
  { t: 145.1, line: '有人先走一步，就点一盏灯，照见后来者脚下的路' },
  { t: 186.8, line: '模型会更新，工具会变样，不变的是清醒的目光' },
  { t: 199.7, line: '不是一个人的独行，不是少数人的魔法' },
  { t: 215.5, line: '做业务和技术的双语者，在四明山下并肩生长' },
  { t: 235.2, line: '以 AI 为桨，以智慧为舟，一起驶向法律新的远方' },
  { t: 253.9, line: '以 AI 为桨，以智慧为舟，我们就是新的晨光' },
]

const API_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'legalagi.cn' || window.location.hostname === 'www.legalagi.cn')
    ? '/api/stories'
    : 'https://legalagi.cn/api/stories'

const items = ref<StoryItem[]>([])
const total = ref(0)
const cohortCounts = ref<Record<string, number>>({})
const activeCohort = ref<string>('全部')
const viewMode = ref<'wall' | 'lantern' | 'stream'>('lantern')
const freshIds = ref<Set<string>>(new Set())
const selectedItem = ref<StoryItem | null>(null)
const toastBanner = ref<string>('')
const loading = ref(true)
const errorMsg = ref('')

// 背景叙事 Canvas（正向飞轮星轨 + 夜灯粒子 + 新灯涟漪）
const canvasRef = ref<HTMLCanvasElement | null>(null)
let starFrameId: number | null = null
const ripples: Array<{ x: number; y: number; r: number; maxR: number; alpha: number }> = []

// BGM 校歌状态（带缓冲提示、错误兜底与实时歌词）
const audioRef = ref<HTMLAudioElement | null>(null)
const audioSrc = ref(withBase('/anthem.mp3'))
const isPlaying = ref(false)
const isBuffering = ref(false)
const audioError = ref('')
const volume = ref(0.35)
const currentLyric = ref('')

// 全屏与二维码面板
const isFullscreen = ref(false)
const showQr = ref(true)

// 场控抽屉
const showAdmin = ref(false)
const adminToken = ref('')
const adminAuthed = ref(false)
const adminError = ref('')
const adminItems = ref<StoryItem[]>([])

// 独立右进左出循环弹幕引擎（永不重复克隆，实时调度）
const DANMAKU_LANES = 5
const activeBullets = ref<ActiveBullet[]>([])
let danmakuFrameId: number | null = null
let lastDanmakuTs = 0
let rrCursor = 0
let bulletSeq = 0
const priorityQueue: StoryItem[] = []

// 孔明灯升空透视引擎（三层景深 + 视差速度 + 微风摇曳 + 高空收敛）
const activeLanterns = ref<ActiveLantern[]>([])
let lanternFrameId: number | null = null
let lastLanternTs = 0
let lanternCursor = 0
let lanternSeq = 0
let lanternSpawnCooldown = 0
let lastSlotIdx = -1
const LANTERN_SLOTS = [0.13, 0.26, 0.40, 0.54, 0.68, 0.80]

let pollTimer: number | null = null
let toastTimer: number | null = null
const seenIds = new Set<string>()

const activeCohortCount = computed(() =>
  COHORTS.filter((c) => (cohortCounts.value[c] || 0) > 0).length
)

const filteredItems = computed(() => {
  if (activeCohort.value === '全部') return items.value
  return items.value.filter((it) => it.cohort === activeCohort.value)
})

function formatTime(ts: number) {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function triggerRipple() {
  if (typeof window === 'undefined') return
  ripples.push({
    x: window.innerWidth * (0.35 + Math.random() * 0.3),
    y: window.innerHeight * 0.72,
    r: 18,
    maxR: Math.max(window.innerWidth, window.innerHeight) * 0.55,
    alpha: 0.55,
  })
}

function showNewLanternToast(item: StoryItem) {
  const who = item.anonymous ? '匿名同行者' : item.name
  toastBanner.value = `✦ 第 ${String(item.seq).padStart(3, '0')} 盏夜灯点亮 · ${item.cohort} ${who}`
  triggerRipple()
  if (toastTimer !== null) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastBanner.value = ''
  }, 4200)
}

function estimateBulletWidth(it: StoryItem) {
  const authorLen = (it.anonymous ? '匿名同行者' : it.name).length
  const wishLen = it.wish.length
  return Math.min(720, Math.max(240, 140 + (wishLen + authorLen) * 15))
}

function pickNextBulletItem(): StoryItem | null {
  const pool = filteredItems.value
  if (!pool.length) return null
  const flyingIds = new Set(activeBullets.value.map((b) => b.item.id))

  // 优先发射刚扫码进来的新留言
  while (priorityQueue.length) {
    const next = priorityQueue.shift()!
    if (!flyingIds.has(next.id) && pool.some((p) => p.id === next.id)) {
      return next
    }
  }

  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(rrCursor + i) % pool.length]
    if (!flyingIds.has(candidate.id)) {
      rrCursor = (rrCursor + i + 1) % pool.length
      return candidate
    }
  }
  return null
}

function seedDanmakuWave() {
  activeBullets.value = []
  rrCursor = 0
  const pool = filteredItems.value
  if (!pool.length || typeof window === 'undefined') return
  const vw = window.innerWidth
  const initialCount = Math.min(pool.length, DANMAKU_LANES)
  for (let lane = 0; lane < initialCount; lane++) {
    const item = pickNextBulletItem()
    if (!item) break
    const estWidth = estimateBulletWidth(item)
    // 首屏立即可见，错峰从右侧偏入，向右→左流畅移动
    const startX = vw * (0.68 + (lane % 3) * 0.14) + lane * 48
    activeBullets.value.push({
      uid: `b_${++bulletSeq}`,
      item,
      lane,
      x: startX,
      speed: 122 + (lane % 3) * 18,
      estWidth,
      paused: false,
    })
  }
}

function startDanmakuLoop() {
  stopDanmakuLoop()
  lastDanmakuTs = performance.now()

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastDanmakuTs) / 1000))
    lastDanmakuTs = now
    const vw = window.innerWidth

    // 1. 匀速右进左出移动，移出左边界即回收
    const nextList: ActiveBullet[] = []
    for (const b of activeBullets.value) {
      if (!b.paused) {
        b.x -= b.speed * dt
      }
      if (b.x + b.estWidth > -60) {
        nextList.push(b)
      }
    }

    // 2. 检查每条轨道右侧是否有足够间距，有空位即从右边缘发射下一条（绝不与在屏留言重复）
    for (let lane = 0; lane < DANMAKU_LANES; lane++) {
      const laneBullets = nextList.filter((b) => b.lane === lane)
      let rightmostEdge = -Infinity
      for (const lb of laneBullets) {
        rightmostEdge = Math.max(rightmostEdge, lb.x + lb.estWidth)
      }
      if (rightmostEdge < vw - 110) {
        const nextItem = pickNextBulletItem()
        if (nextItem) {
          nextList.push({
            uid: `b_${++bulletSeq}`,
            item: nextItem,
            lane,
            x: vw + 28 + Math.random() * 48,
            speed: 124 + (lane % 3) * 18 + Math.random() * 12,
            estWidth: estimateBulletWidth(nextItem),
            paused: false,
          })
        }
      }
    }

    activeBullets.value = nextList
    danmakuFrameId = window.requestAnimationFrame(tick)
  }

  danmakuFrameId = window.requestAnimationFrame(tick)
}

function stopDanmakuLoop() {
  if (danmakuFrameId !== null) {
    window.cancelAnimationFrame(danmakuFrameId)
    danmakuFrameId = null
  }
}

function pickNextLanternItem(): { item: StoryItem; isFresh: boolean } | null {
  const pool = filteredItems.value
  if (!pool.length) return null
  const flyingIds = new Set(activeLanterns.value.map((l) => l.item.id))

  // 刚扫码提交的新留言优先 C 位升空
  while (priorityQueue.length) {
    const next = priorityQueue.shift()!
    if (!flyingIds.has(next.id) && pool.some((p) => p.id === next.id)) {
      return { item: next, isFresh: true }
    }
  }

  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(lanternCursor + i) % pool.length]
    if (!flyingIds.has(candidate.id)) {
      lanternCursor = (lanternCursor + i + 1) % pool.length
      return { item: candidate, isFresh: false }
    }
  }
  return null
}

function pickDepth(forceNear: boolean): { depth: number; layer: 'far' | 'mid' | 'near' } {
  if (forceNear) return { depth: 0.92 + Math.random() * 0.08, layer: 'near' }
  const nearCount = activeLanterns.value.filter((l) => l.layer === 'near').length
  const midCount = activeLanterns.value.filter((l) => l.layer === 'mid').length
  const r = Math.random()
  if (nearCount < 4 && r < 0.36) {
    return { depth: 0.78 + Math.random() * 0.22, layer: 'near' }
  }
  if (midCount < 5 && r < 0.72) {
    return { depth: 0.48 + Math.random() * 0.24, layer: 'mid' }
  }
  return { depth: 0.26 + Math.random() * 0.16, layer: 'far' }
}

function pickLanternSlot(forceCenter: boolean): number {
  if (forceCenter) return 0.38 + Math.random() * 0.24
  let idx = Math.floor(Math.random() * LANTERN_SLOTS.length)
  if (idx === lastSlotIdx) idx = (idx + 2) % LANTERN_SLOTS.length
  lastSlotIdx = idx
  const jitter = (Math.random() - 0.5) * 0.07
  return Math.max(0.08, Math.min(0.84, LANTERN_SLOTS[idx] + jitter))
}

function createLantern(item: StoryItem, initialY: number, forceNear = false): ActiveLantern {
  const { depth, layer } = pickDepth(forceNear || item.pinned)
  const baseSpeed = 14 + depth * 32
  return {
    uid: `l_${++lanternSeq}`,
    item,
    depth,
    layer,
    baseX: pickLanternSlot(forceNear),
    y: initialY,
    speed: baseSpeed * (0.9 + Math.random() * 0.2),
    swayAmp: 10 + depth * 18,
    swayFreq: 0.32 + Math.random() * 0.26,
    phase: Math.random() * Math.PI * 2,
    age: Math.random() * 6,
    paused: false,
    isFresh: forceNear,
  }
}

function seedLanternSky() {
  activeLanterns.value = []
  lanternCursor = 0
  const pool = filteredItems.value
  if (!pool.length || typeof window === 'undefined') return
  const vh = window.innerHeight
  const maxOnScreen = Math.min(pool.length, 14)
  for (let i = 0; i < maxOnScreen; i++) {
    const picked = pickNextLanternItem()
    if (!picked) break
    const y = vh * (0.16 + (i / Math.max(1, maxOnScreen)) * 0.78) + (Math.random() - 0.5) * 48
    activeLanterns.value.push(createLantern(picked.item, y, picked.isFresh))
  }
}

function startLanternLoop() {
  stopLanternLoop()
  lastLanternTs = performance.now()
  lanternSpawnCooldown = 0.8

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastLanternTs) / 1000))
    lastLanternTs = now
    const vh = window.innerHeight
    const targetCount = Math.min(filteredItems.value.length, 15)

    const nextList: ActiveLantern[] = []
    for (const l of activeLanterns.value) {
      if (!l.paused) {
        l.y -= l.speed * dt
        l.age += dt
      }
      if (l.y > -280) {
        nextList.push(l)
      }
    }

    lanternSpawnCooldown -= dt
    const hasPriority = priorityQueue.length > 0
    if ((hasPriority || (nextList.length < targetCount && lanternSpawnCooldown <= 0)) && filteredItems.value.length > 0) {
      const picked = pickNextLanternItem()
      if (picked) {
        nextList.push(createLantern(picked.item, vh + 60, picked.isFresh))
        lanternSpawnCooldown = hasPriority ? 0.5 : 1.15 + Math.random() * 0.8
      }
    }

    activeLanterns.value = nextList
    lanternFrameId = window.requestAnimationFrame(tick)
  }

  lanternFrameId = window.requestAnimationFrame(tick)
}

function stopLanternLoop() {
  if (lanternFrameId !== null) {
    window.cancelAnimationFrame(lanternFrameId)
    lanternFrameId = null
  }
}

function lanternStyle(l: ActiveLantern) {
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
  const progress = Math.max(0, Math.min(1, 1 - l.y / vh))
  const converge = progress * 0.11
  const currentXRatio = l.baseX + (0.48 - l.baseX) * converge
  const swayX = Math.sin(l.age * l.swayFreq + l.phase) * l.swayAmp
  const tilt = l.paused ? 0 : Math.cos(l.age * l.swayFreq + l.phase) * (1.4 + l.depth * 1.4)
  const baseScale = 0.44 + l.depth * 0.64
  const altitudeScale = 1 - progress * 0.22
  const finalScale = l.paused ? Math.max(1.06, baseScale * 1.12) : baseScale * altitudeScale

  const edgeFade =
    progress < 0.08 ? progress / 0.08 : progress > 0.84 ? Math.max(0, (1 - progress) / 0.16) : 1
  const depthOpacity = 0.48 + l.depth * 0.52
  const opacity = l.paused ? 1 : Math.min(1, edgeFade * depthOpacity)
  const blurPx = l.paused ? 0 : l.layer === 'far' ? 0.9 : 0

  const px = currentXRatio * vw + swayX
  return {
    transform: `translate3d(${px.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translateX(-50%) scale(${finalScale.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`,
    opacity: opacity.toFixed(3),
    zIndex: l.paused ? 95 : Math.round(l.depth * 60),
    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
  }
}

function lanternWishText(l: ActiveLantern) {
  const w = l.item.wish || ''
  if (l.layer === 'near') return w.length > 38 ? w.slice(0, 38) + '…' : w
  if (l.layer === 'mid') return w.length > 18 ? w.slice(0, 18) + '…' : w
  return w.length > 8 ? w.slice(0, 8) + '…' : w
}

function cycleViewMode() {
  const order: Array<'lantern' | 'wall' | 'stream'> = ['lantern', 'wall', 'stream']
  const idx = order.indexOf(viewMode.value)
  viewMode.value = order[(idx + 1) % order.length]
}

watch(
  [viewMode, activeCohort],
  ([mode]) => {
    if (mode === 'stream') {
      stopLanternLoop()
      seedDanmakuWave()
      startDanmakuLoop()
    } else if (mode === 'lantern') {
      stopDanmakuLoop()
      seedLanternSky()
      startLanternLoop()
    } else {
      stopDanmakuLoop()
      stopLanternLoop()
    }
  }
)

async function fetchStories(initial = false) {
  try {
    const res = await fetch(API_BASE, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const list: StoryItem[] = Array.isArray(data.items) ? data.items : []
    total.value = Number(data.total) || list.length
    cohortCounts.value = data.cohorts || {}

    if (!initial) {
      const newlyArrived: StoryItem[] = []
      for (const it of list) {
        if (!seenIds.has(it.id)) {
          newlyArrived.push(it)
        }
      }
      if (newlyArrived.length) {
        const nextSet = new Set(freshIds.value)
        newlyArrived.forEach((it) => {
          nextSet.add(it.id)
          priorityQueue.push(it)
        })
        freshIds.value = nextSet
        showNewLanternToast(newlyArrived[0])
        window.setTimeout(() => {
          const clean = new Set(freshIds.value)
          newlyArrived.forEach((it) => clean.delete(it.id))
          freshIds.value = clean
        }, 6500)
      }
    }

    list.forEach((it) => seenIds.add(it.id))
    items.value = list
    errorMsg.value = ''

    if (initial && viewMode.value === 'stream') {
      seedDanmakuWave()
      startDanmakuLoop()
    } else if (initial && viewMode.value === 'lantern') {
      seedLanternSky()
      startLanternLoop()
    }
  } catch {
    if (initial) errorMsg.value = '暂时无法连接记忆墙服务，稍后自动重试…'
  } finally {
    loading.value = false
  }
}

function onCardPointerMove(e: MouseEvent) {
  const card = e.currentTarget as HTMLElement | null
  if (!card) return
  const rect = card.getBoundingClientRect()
  card.style.setProperty('--mx', `${e.clientX - rect.left}px`)
  card.style.setProperty('--my', `${e.clientY - rect.top}px`)
}

function initNarrativeCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  let w = (canvas.width = window.innerWidth)
  let h = (canvas.height = window.innerHeight)

  const onResize = () => {
    w = canvas.width = window.innerWidth
    h = canvas.height = window.innerHeight
  }
  window.addEventListener('resize', onResize)

  // 42 颗从四明山谷缓缓升起的暖金孔明灯 / 萤火光点 + 20 颗高空微星
  const particles = Array.from({ length: 62 }, (_, i) => ({
    x: Math.random() * w,
    y: i < 42 ? h * (0.45 + Math.random() * 0.58) : Math.random() * h * 0.55,
    r: i < 14 ? 2.1 + Math.random() * 2.2 : i < 42 ? 1.0 + Math.random() * 1.4 : 0.6 + Math.random() * 0.9,
    vy: i < 14 ? -(0.28 + Math.random() * 0.32) : i < 42 ? -(0.14 + Math.random() * 0.22) : -(0.02 + Math.random() * 0.04),
    vx: (Math.random() - 0.5) * 0.22,
    sway: Math.random() * Math.PI * 2,
    swayAmp: i < 42 ? 0.18 + Math.random() * 0.25 : 0.03,
    phase: Math.random() * Math.PI * 2,
    speed: 0.015 + Math.random() * 0.025,
    lantern: i < 14,
    warm: i < 42,
  }))

  const render = () => {
    ctx.clearRect(0, 0, w, h)

    // 1. 新夜灯点亮时的星光涟漪
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]
      rp.r += 5.2
      rp.alpha *= 0.966
      ctx.beginPath()
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(243, 213, 141, ${rp.alpha.toFixed(3)})`
      ctx.lineWidth = 1.6
      ctx.stroke()
      if (rp.r >= rp.maxR || rp.alpha < 0.015) {
        ripples.splice(i, 1)
      }
    }

    // 2. 暖金孔明灯与萤火微粒（与精绘四明山画作自然融合）
    for (const p of particles) {
      p.sway += 0.012
      p.x += p.vx + Math.sin(p.sway) * p.swayAmp
      p.y += p.vy
      p.phase += p.speed
      if (p.y < -18) {
        p.y = h + 18
        p.x = Math.random() * w
      }
      if (p.x < -18) p.x = w + 18
      if (p.x > w + 18) p.x = -18

      const pulse = 0.5 + 0.5 * Math.sin(p.phase)
      const alpha = p.lantern ? 0.42 + 0.48 * pulse : p.warm ? 0.22 + 0.5 * pulse : 0.14 + 0.36 * pulse

      if (p.lantern) {
        // 孔明灯外围暖光晕
        const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 5.2)
        grad.addColorStop(0, `rgba(255, 224, 150, ${(alpha * 0.65).toFixed(3)})`)
        grad.addColorStop(0.4, `rgba(232, 184, 96, ${(alpha * 0.22).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(226, 192, 120, 0)')
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * 5.2, 0, Math.PI * 2)
        ctx.fillStyle = grad
        ctx.fill()
      }

      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = p.warm
        ? `rgba(252, 226, 160, ${alpha.toFixed(3)})`
        : `rgba(182, 210, 250, ${alpha.toFixed(3)})`
      ctx.fill()
    }

    starFrameId = window.requestAnimationFrame(render)
  }

  render()
  return () => {
    window.removeEventListener('resize', onResize)
    if (starFrameId !== null) window.cancelAnimationFrame(starFrameId)
  }
}

let cleanupNarrative: (() => void) | undefined

// 校歌播放与状态同步（修复缓冲、回退地址与歌词联动）
function toggleMusic() {
  const el = audioRef.value
  if (!el) return
  audioError.value = ''
  el.volume = volume.value
  if (isPlaying.value || !el.paused) {
    el.pause()
  } else {
    isBuffering.value = true
    const playPromise = el.play()
    if (playPromise) {
      playPromise.catch(() => {
        isBuffering.value = false
        // 若相对路径在特定托管下失败，自动回退到线上完整域名
        if (audioSrc.value !== 'https://legalagi.cn/anthem.mp3') {
          audioSrc.value = 'https://legalagi.cn/anthem.mp3'
          el.load()
          el.play().catch(() => {
            audioError.value = '请再次点击播放校歌'
          })
        } else {
          audioError.value = '浏览器限制自动播放，请再次点击'
        }
      })
    }
  }
}

function onAudioPlay() {
  isPlaying.value = true
  isBuffering.value = false
  audioError.value = ''
}

function onAudioPause() {
  isPlaying.value = false
  isBuffering.value = false
}

function onAudioWaiting() {
  isBuffering.value = true
}

function onAudioPlaying() {
  isBuffering.value = false
  isPlaying.value = true
}

function onAudioTimeUpdate() {
  const t = audioRef.value?.currentTime || 0
  let line = ''
  for (let i = 0; i < ANTHEM_LYRICS.length; i++) {
    if (t >= ANTHEM_LYRICS[i].t) line = ANTHEM_LYRICS[i].line
  }
  currentLyric.value = line
}

function onAudioError() {
  isBuffering.value = false
  isPlaying.value = false
  if (audioSrc.value !== 'https://legalagi.cn/anthem.mp3') {
    audioSrc.value = 'https://legalagi.cn/anthem.mp3'
  } else {
    audioError.value = '音频加载失败，请检查网络'
  }
}

function onVolumeChange(e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  volume.value = val
  if (audioRef.value) audioRef.value.volume = val
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.().catch(() => {})
  }
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

function onKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  const key = e.key.toLowerCase()
  if (key === 'f') toggleFullscreen()
  if (key === 'm') toggleMusic()
  if (key === 'v') cycleViewMode()
  if (key === 'q') showQr.value = !showQr.value
  if (key === 'escape') {
    selectedItem.value = null
    showAdmin.value = false
  }
}

async function loginAdmin() {
  adminError.value = ''
  const tok = adminToken.value.trim()
  if (!tok) {
    adminError.value = '请输入场控口令'
    return
  }
  try {
    const res = await fetch(`${API_BASE}?includeHidden=1`, {
      headers: { 'X-Admin-Token': tok },
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('口令无效')
    const data = await res.json()
    const check = await fetch(`${API_BASE}/export?format=json`, {
      headers: { 'X-Admin-Token': tok },
    })
    if (check.status === 401) {
      adminError.value = '场控口令不正确'
      return
    }
    sessionStorage.setItem('siming_admin_token', tok)
    adminAuthed.value = true
    adminItems.value = data.items || []
  } catch {
    adminError.value = '验证失败，请检查口令或网络'
  }
}

async function refreshAdminList() {
  if (!adminAuthed.value || !adminToken.value) return
  const res = await fetch(`${API_BASE}?includeHidden=1`, {
    headers: { 'X-Admin-Token': adminToken.value },
    cache: 'no-store',
  })
  if (res.ok) {
    const data = await res.json()
    adminItems.value = data.items || []
  }
}

async function patchItem(it: StoryItem, patch: { pinned?: boolean; hidden?: boolean }) {
  const res = await fetch(`${API_BASE}/${encodeURIComponent(it.id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken.value,
    },
    body: JSON.stringify(patch),
  })
  if (res.ok) {
    await Promise.all([fetchStories(false), refreshAdminList()])
  }
}

async function downloadExport(format: 'md' | 'json') {
  const res = await fetch(`${API_BASE}/export?format=${format}`, {
    headers: { 'X-Admin-Token': adminToken.value },
  })
  if (!res.ok) return
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = format === 'md' ? 'siming-2026-stories.md' : 'siming-2026-stories.json'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  const saved = sessionStorage.getItem('siming_admin_token')
  if (saved) {
    adminToken.value = saved
    adminAuthed.value = true
  }
  fetchStories(true)
  cleanupNarrative = initNarrativeCanvas()
  pollTimer = window.setInterval(() => fetchStories(false), 3000)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  if (pollTimer !== null) window.clearInterval(pollTimer)
  if (toastTimer !== null) window.clearTimeout(toastTimer)
  stopDanmakuLoop()
  stopLanternLoop()
  cleanupNarrative?.()
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="fw-stage">
    <!-- 电影级精绘四明山夜色全景画 + 呼吸运镜 + 山谷流雾 + 动态孔明灯粒子Canvas -->
    <div
      class="fw-art-backdrop"
      :style="{ backgroundImage: `url(${withBase('/images/finale-siming-bg.webp')})` }"
      aria-hidden="true"
    ></div>
    <div class="fw-art-vignette" aria-hidden="true"></div>
    <div class="fw-mist-drift" aria-hidden="true"></div>
    <canvas ref="canvasRef" class="fw-stars" aria-hidden="true"></canvas>

    <audio
      ref="audioRef"
      :src="audioSrc"
      loop
      preload="metadata"
      @play="onAudioPlay"
      @pause="onAudioPause"
      @waiting="onAudioWaiting"
      @playing="onAudioPlaying"
      @timeupdate="onAudioTimeUpdate"
      @error="onAudioError"
    />

    <!-- 新夜灯点亮实时庆祝横幅 -->
    <Transition name="fw-toast">
      <div v-if="toastBanner" class="fw-toast" role="status">
        {{ toastBanner }}
      </div>
    </Transition>

    <!-- 顶栏 -->
    <header class="fw-header">
      <div class="fw-brand">
        <p class="fw-eyebrow">AI NIGHT SCHOOL FOR LEGAL PROFESSIONALS · 2026 FINALE</p>
        <h1 class="fw-title">四明山夜灯记忆墙</h1>
      </div>

      <div class="fw-stats">
        <div class="fw-counter">
          <span class="fw-live-dot" aria-hidden="true"></span>
          <span class="fw-counter-num">{{ total }}</span>
          <span class="fw-counter-label">盏夜灯已点亮 · 覆盖 {{ activeCohortCount }} 个群组</span>
        </div>
        <div class="fw-filters" role="tablist" aria-label="按期次筛选">
          <button
            type="button"
            class="fw-pill"
            :class="{ active: activeCohort === '全部' }"
            @click="activeCohort = '全部'"
          >
            全部
          </button>
          <button
            v-for="c in COHORTS"
            :key="c"
            type="button"
            class="fw-pill"
            :class="{ active: activeCohort === c }"
            @click="activeCohort = c"
          >
            {{ c }}
            <small v-if="cohortCounts[c]">{{ cohortCounts[c] }}</small>
          </button>
        </div>
      </div>
    </header>

    <!-- 主舞台 -->
    <main class="fw-main">
      <div v-if="loading" class="fw-empty">
        <div class="fw-lantern-pulse" aria-hidden="true"><span>✦</span></div>
        <p class="fw-empty-title">正在点亮四明山夜空…</p>
      </div>

      <div v-else-if="errorMsg" class="fw-empty">
        <p class="fw-empty-title">{{ errorMsg }}</p>
      </div>

      <div v-else-if="filteredItems.length === 0" class="fw-empty">
        <div class="fw-lantern-pulse" aria-hidden="true"><span>✦</span></div>
        <p class="fw-empty-title">夜色已起，等待第一盏夜灯亮起</p>
        <p class="fw-empty-sub">
          微信扫描右下角二维码，写下你与四明山法师 AI 夜校的故事与寄语
        </p>
      </div>

      <!-- 视图一：夜灯卡片墙 -->
      <TransitionGroup
        v-else-if="viewMode === 'wall'"
        name="fw-card-list"
        tag="section"
        class="fw-grid"
        aria-live="polite"
      >
        <article
          v-for="(it, idx) in filteredItems"
          :key="it.id"
          class="fw-card"
          :style="{ '--stagger': `${Math.min(idx, 12) * 50}ms` }"
          :class="{
            'fw-card--pinned': it.pinned,
            'fw-card--fresh': freshIds.has(it.id),
            'fw-card--clickable': Boolean(it.story)
          }"
          @mousemove="onCardPointerMove"
          @click="it.story ? (selectedItem = it) : null"
        >
          <header class="fw-card-head">
            <span class="fw-badge" :data-cohort="it.cohort">{{ it.cohort }}</span>
            <span v-if="it.pinned" class="fw-pin-tag">★ 精选</span>
            <span class="fw-seq">#{{ String(it.seq).padStart(3, '0') }}</span>
          </header>

          <p class="fw-wish">“{{ it.wish }}”</p>

          <p v-if="it.story" class="fw-story-preview">
            {{ it.story.length > 90 ? it.story.slice(0, 90) + '…' : it.story }}
            <span class="fw-read-more">展开故事 →</span>
          </p>

          <footer class="fw-card-foot">
            <span class="fw-author">
              <img
                v-if="matchAlumniAvatar(it)"
                :src="matchAlumniAvatar(it)!"
                :alt="it.name"
                class="fw-author-avatar"
                loading="lazy"
              />
              {{ it.anonymous ? '匿名同行者' : it.name }}
            </span>
            <span class="fw-time">{{ formatTime(it.createdAt) }}</span>
          </footer>
        </article>
      </TransitionGroup>

      <!-- 视图二：孔明灯升空模式（三层景深 + 仰望透视 + 宣纸灯罩 + 烛火微光） -->
      <section v-else-if="viewMode === 'lantern'" class="fw-sky" aria-live="polite">
        <div
          v-for="l in activeLanterns"
          :key="l.uid"
          class="fw-lantern"
          :class="[
            `fw-lantern--${l.layer}`,
            {
              'fw-lantern--pinned': l.item.pinned,
              'fw-lantern--fresh': l.isFresh || freshIds.has(l.item.id),
              'fw-lantern--paused': l.paused
            }
          ]"
          :style="lanternStyle(l)"
          @mouseenter="l.paused = true"
          @mouseleave="l.paused = false"
          @click="selectedItem = l.item"
        >
          <div class="fw-lantern-glow" aria-hidden="true"></div>
          <div class="fw-lantern-body">
            <div class="fw-lantern-ribs" aria-hidden="true"></div>
            <div class="fw-lantern-content">
              <p class="fw-lantern-wish">“{{ lanternWishText(l) }}”</p>
            </div>
            <div class="fw-lantern-rim" aria-hidden="true">
              <span class="fw-lantern-flame"></span>
            </div>
          </div>
          <div
            class="fw-lantern-pendant"
            :class="{ 'fw-lantern-pendant--basket': Boolean(matchAlumniAvatar(l.item)) }"
          >
            <img
              v-if="matchAlumniAvatar(l.item)"
              :src="matchAlumniAvatar(l.item)!"
              :alt="l.item.name"
              class="fw-lantern-avatar"
              loading="lazy"
            />
            <div class="fw-lantern-pendant-meta">
              <span class="fw-lantern-pendant-cohort">{{ l.item.cohort }}</span>
              <span class="fw-lantern-pendant-name">{{ l.item.anonymous ? '匿名同行者' : l.item.name }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 视图三：独立右进左出循环弹幕引擎（60fps rAF，绝不重复克隆） -->
      <section v-else class="fw-stream" aria-live="polite">
        <div
          v-for="laneIdx in DANMAKU_LANES"
          :key="laneIdx"
          class="fw-lane"
        >
          <div
            v-for="b in activeBullets.filter((x) => x.lane === laneIdx - 1)"
            :key="b.uid"
            class="fw-danmaku"
            :class="{
              'fw-danmaku--pinned': b.item.pinned,
              'fw-danmaku--fresh': freshIds.has(b.item.id),
              'fw-danmaku--clickable': Boolean(b.item.story)
            }"
            :style="{ transform: `translate3d(${b.x}px, 0, 0)` }"
            @mouseenter="b.paused = true"
            @mouseleave="b.paused = false"
            @click="b.item.story ? (selectedItem = b.item) : null"
          >
            <span class="fw-badge">{{ b.item.cohort }}</span>
            <span class="fw-danmaku-wish">{{ b.item.wish }}</span>
            <span class="fw-danmaku-author">—— {{ b.item.anonymous ? '匿名同行者' : b.item.name }}</span>
          </div>
        </div>
      </section>
    </main>

    <!-- 右下角扫码浮窗 -->
    <aside v-if="showQr" class="fw-qr-dock">
      <button type="button" class="fw-qr-close" title="收起二维码 (Q)" @click="showQr = false">×</button>
      <div class="fw-qr-frame">
        <img :src="withBase('/images/finale-submit-qr.svg')" alt="扫码写下你与夜校的故事和寄语" />
      </div>
      <div class="fw-qr-meta">
        <p class="fw-qr-title">微信扫码 · 点亮夜灯</p>
        <p class="fw-qr-desc">写下你与 AI 夜校的故事和寄语</p>
        <p class="fw-qr-url">legalagi.cn/finale/submit</p>
      </div>
    </aside>

    <!-- 左下角控台（含校歌实时声波与歌词） -->
    <div class="fw-controls">
      <button
        type="button"
        class="fw-ctrl-btn fw-ctrl-music"
        :class="{ playing: isPlaying }"
        title="快捷键 M"
        @click="toggleMusic"
      >
        <span v-if="isPlaying" class="fw-eq" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>
          {{ isBuffering ? '缓冲中…' : isPlaying ? '暂停校歌' : '▶ 校歌《逐法之光》' }}
        </span>
      </button>
      <input
        v-if="isPlaying"
        type="range"
        min="0.05"
        max="1"
        step="0.05"
        :value="volume"
        class="fw-volume"
        aria-label="音量"
        @input="onVolumeChange"
      />
      <span v-if="isPlaying && currentLyric" class="fw-lyric-pill">{{ currentLyric }}</span>
      <span v-if="audioError" class="fw-audio-err">{{ audioError }}</span>

      <div class="fw-mode-group" role="group" aria-label="切换展示模式 (快捷键 V)">
        <button
          type="button"
          class="fw-mode-btn"
          :class="{ active: viewMode === 'lantern' }"
          @click="viewMode = 'lantern'"
        >
          孔明灯
        </button>
        <button
          type="button"
          class="fw-mode-btn"
          :class="{ active: viewMode === 'wall' }"
          @click="viewMode = 'wall'"
        >
          卡片墙
        </button>
        <button
          type="button"
          class="fw-mode-btn"
          :class="{ active: viewMode === 'stream' }"
          @click="viewMode = 'stream'"
        >
          弹幕流
        </button>
      </div>
      <button v-if="!showQr" type="button" class="fw-ctrl-btn" title="快捷键 Q" @click="showQr = true">
        显示二维码
      </button>
      <button type="button" class="fw-ctrl-btn" title="快捷键 F" @click="toggleFullscreen">
        {{ isFullscreen ? '退出全屏' : '全屏投屏' }}
      </button>
      <button
        type="button"
        class="fw-ctrl-btn fw-ctrl-btn--subtle"
        @click="showAdmin = true; refreshAdminList()"
      >
        场控
      </button>
    </div>

    <!-- 故事详情弹窗 -->
    <div v-if="selectedItem" class="fw-modal-mask" @click.self="selectedItem = null">
      <div class="fw-modal">
        <header class="fw-card-head">
          <span class="fw-badge">{{ selectedItem.cohort }}</span>
          <span class="fw-seq">#{{ String(selectedItem.seq).padStart(3, '0') }}</span>
          <button type="button" class="fw-modal-close" @click="selectedItem = null">×</button>
        </header>
        <blockquote class="fw-modal-wish">“{{ selectedItem.wish }}”</blockquote>
        <div class="fw-modal-story">{{ selectedItem.story }}</div>
        <footer class="fw-card-foot">
          <span class="fw-author">{{ selectedItem.anonymous ? '匿名同行者' : selectedItem.name }}</span>
          <span class="fw-time">{{ formatTime(selectedItem.createdAt) }}</span>
        </footer>
      </div>
    </div>

    <!-- 场控抽屉 -->
    <div v-if="showAdmin" class="fw-modal-mask" @click.self="showAdmin = false">
      <div class="fw-drawer">
        <header class="fw-drawer-head">
          <h2>场控管理台</h2>
          <button type="button" class="fw-modal-close" @click="showAdmin = false">×</button>
        </header>

        <div v-if="!adminAuthed" class="fw-admin-login">
          <p>请输入场控口令以置顶、隐藏或导出全部记录：</p>
          <input
            v-model="adminToken"
            type="password"
            placeholder="输入 ADMIN_TOKEN"
            class="fw-input"
            @keyup.enter="loginAdmin"
          />
          <p v-if="adminError" class="fw-err">{{ adminError }}</p>
          <button type="button" class="fw-primary-btn" @click="loginAdmin">验证口令</button>
        </div>

        <div v-else class="fw-admin-body">
          <div class="fw-admin-actions">
            <button type="button" class="fw-primary-btn" @click="downloadExport('md')">
              导出 Markdown（长文素材）
            </button>
            <button type="button" class="fw-ctrl-btn" @click="downloadExport('json')">
              导出 JSON
            </button>
            <button type="button" class="fw-ctrl-btn" @click="refreshAdminList">刷新</button>
          </div>

          <div class="fw-admin-list">
            <div v-for="it in adminItems" :key="it.id" class="fw-admin-row" :class="{ muted: it.hidden }">
              <div class="fw-admin-info">
                <strong>#{{ it.seq }} {{ it.name }}</strong>
                <span class="fw-badge">{{ it.cohort }}</span>
                <span class="fw-admin-tag">{{ it.allowPublic ? '可公开' : '仅内部' }}</span>
                <p>{{ it.wish }}</p>
              </div>
              <div class="fw-admin-btns">
                <button type="button" class="fw-ctrl-btn" @click="patchItem(it, { pinned: !it.pinned })">
                  {{ it.pinned ? '取消置顶' : '置顶' }}
                </button>
                <button type="button" class="fw-ctrl-btn" @click="patchItem(it, { hidden: !it.hidden })">
                  {{ it.hidden ? '恢复显示' : '隐藏' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fw-stage {
  position: relative;
  min-height: 100vh;
  background: #010409;
  color: #edf2f7;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  padding: 28px 36px 96px;
  overflow-x: hidden;
  overscroll-behavior: none;
}

/* AI 精绘四明山夜色底图 + 电影级缓慢呼吸运镜 */
.fw-art-backdrop {
  position: fixed;
  inset: -3%;
  z-index: 0;
  pointer-events: none;
  background-size: cover;
  background-position: center bottom;
  background-repeat: no-repeat;
  will-change: transform;
  animation: fwKenBurns 28s ease-in-out infinite alternate;
}

@keyframes fwKenBurns {
  0% { transform: scale(1.01) translate3d(0, 0, 0); }
  50% { transform: scale(1.055) translate3d(-0.8%, -0.6%, 0); }
  100% { transform: scale(1.03) translate3d(0.7%, 0.4%, 0); }
}

/* 顶部深空融合暗角，确保标题、卡片与弹幕 100% 清晰可读 */
.fw-art-vignette {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(1, 4, 9, 0.72) 0%, rgba(4, 9, 18, 0.24) 42%, rgba(4, 9, 18, 0.08) 72%, rgba(1, 4, 9, 0.52) 100%),
    radial-gradient(circle at 50% 45%, transparent 52%, rgba(1, 4, 9, 0.48) 100%);
}

/* 山谷柔雾缓慢飘移光层 */
.fw-mist-drift {
  position: fixed;
  left: -15%;
  right: -15%;
  bottom: 0;
  height: 46vh;
  z-index: 1;
  pointer-events: none;
  background:
    radial-gradient(48% 60% at 28% 72%, rgba(124, 162, 218, 0.12), transparent 72%),
    radial-gradient(45% 58% at 74% 68%, rgba(235, 198, 120, 0.1), transparent 70%);
  filter: blur(22px);
  animation: fwMistGlide 20s ease-in-out infinite alternate;
}

@keyframes fwMistGlide {
  0% { transform: translate3d(-3%, 0, 0) scale(1); opacity: 0.65; }
  100% { transform: translate3d(3%, -1.5%, 0) scale(1.05); opacity: 0.95; }
}

.fw-stars {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
}

/* 新夜灯点亮实时横幅 */
.fw-toast {
  position: fixed;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  padding: 10px 22px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(32, 44, 68, 0.96), rgba(16, 24, 42, 0.96));
  border: 1px solid rgba(235, 202, 128, 0.72);
  color: #fae2a2;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.04em;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 24px rgba(226, 192, 120, 0.25);
}

.fw-toast-enter-active,
.fw-toast-leave-active {
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.fw-toast-enter-from,
.fw-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -14px) scale(0.96);
}

.fw-header {
  position: relative;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 22px;
  border-bottom: 1px solid rgba(226, 192, 120, 0.22);
  margin-bottom: 28px;
}

.fw-eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  letter-spacing: 0.22em;
  color: #e2c078;
  opacity: 0.92;
}

.fw-title {
  margin: 0;
  padding: 2px 0;
  font-size: clamp(26px, 3.2vw, 40px);
  line-height: 1.32;
  font-weight: 700;
  letter-spacing: 0.04em;
  background: linear-gradient(120deg, #faf8f4 20%, #f1d798 52%, #faf8f4 84%);
  background-size: 220% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: fwShimmer 8s linear infinite;
}

@keyframes fwShimmer {
  from { background-position: 0% center; }
  to { background-position: 220% center; }
}

.fw-stats {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.fw-counter {
  display: flex;
  align-items: center;
  gap: 10px;
}

.fw-live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #e2c078;
  box-shadow: 0 0 12px rgba(226, 192, 120, 0.9);
  animation: fwLivePulse 2.4s ease-in-out infinite;
}

@keyframes fwLivePulse {
  0%, 100% { transform: scale(1); opacity: 0.9; }
  50% { transform: scale(1.4); opacity: 0.45; }
}

.fw-counter-num {
  font-size: 34px;
  font-weight: 700;
  color: #e2c078;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.fw-counter-label {
  font-size: 14px;
  color: #a8b7cc;
}

.fw-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fw-pill {
  border: 1px solid rgba(226, 192, 120, 0.25);
  background: rgba(14, 24, 42, 0.72);
  color: #cfd9e6;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.22s ease;
}

.fw-pill small {
  margin-left: 5px;
  opacity: 0.75;
}

.fw-pill.active,
.fw-pill:hover {
  border-color: #e2c078;
  background: rgba(226, 192, 120, 0.18);
  color: #faf8f4;
  transform: translateY(-1px);
}

.fw-main {
  position: relative;
  z-index: 3;
}

.fw-empty {
  min-height: 52vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
}

.fw-lantern-pulse {
  position: relative;
  width: 74px;
  height: 74px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(226, 192, 120, 0.26), rgba(226, 192, 120, 0.02));
  border: 1px solid rgba(226, 192, 120, 0.48);
  color: #f3d58d;
  font-size: 30px;
  animation: fwLanternFloat 3.6s ease-in-out infinite;
}

.fw-lantern-pulse::after {
  content: '';
  position: absolute;
  inset: -10px;
  border-radius: 50%;
  border: 1px solid rgba(226, 192, 120, 0.32);
  animation: fwRingExpand 2.8s ease-out infinite;
}

@keyframes fwLanternFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes fwRingExpand {
  0% { transform: scale(0.92); opacity: 0.7; }
  100% { transform: scale(1.48); opacity: 0; }
}

.fw-empty-title {
  margin: 0;
  font-size: 22px;
  color: #faf8f4;
}

.fw-empty-sub {
  margin: 0;
  font-size: 15px;
  color: #93a6bf;
}

/* 卡片墙：鼠标跟随暖金聚光 */
.fw-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  padding-right: 220px;
}

.fw-card {
  position: relative;
  overflow: hidden;
  background: rgba(7, 14, 26, 0.56);
  border: 1px solid rgba(226, 192, 120, 0.22);
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  animation: fwCardRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--stagger, 0ms);
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.fw-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), rgba(226, 192, 120, 0.14), transparent 70%);
  transition: opacity 0.25s ease;
}

.fw-card:hover::before {
  opacity: 1;
}

@keyframes fwCardRise {
  from { opacity: 0; transform: translateY(16px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.fw-card-list-move {
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.fw-card:hover {
  transform: translateY(-3px);
  border-color: rgba(226, 192, 120, 0.52);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.38);
}

.fw-card--clickable {
  cursor: pointer;
}

.fw-card--pinned {
  border-color: rgba(226, 192, 120, 0.74);
  background: linear-gradient(155deg, rgba(30, 38, 56, 0.9), rgba(14, 22, 36, 0.88));
  animation: fwCardRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both, fwPinnedBreath 4.2s ease-in-out infinite;
}

@keyframes fwPinnedBreath {
  0%, 100% { box-shadow: 0 0 22px rgba(226, 192, 120, 0.16); }
  50% { box-shadow: 0 0 36px rgba(226, 192, 120, 0.34); }
}

.fw-card--fresh {
  animation: fwPopIn 0.75s cubic-bezier(0.16, 1, 0.3, 1), fwGlow 6s ease;
}

@keyframes fwPopIn {
  from { opacity: 0; transform: translateY(22px) scale(0.95); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes fwGlow {
  0%, 35% { border-color: #f3d58d; box-shadow: 0 0 38px rgba(226, 192, 120, 0.48); }
  100% { border-color: rgba(154, 178, 212, 0.18); box-shadow: none; }
}

.fw-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fw-badge {
  font-size: 12px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(226, 192, 120, 0.14);
  border: 1px solid rgba(226, 192, 120, 0.35);
  color: #f1d798;
}

.fw-pin-tag {
  font-size: 12px;
  color: #f6c96c;
}

.fw-seq {
  margin-left: auto;
  font-size: 12px;
  color: #7c90ab;
  font-variant-numeric: tabular-nums;
}

.fw-wish {
  margin: 0;
  font-size: 17px;
  line-height: 1.65;
  color: #f7f9fc;
  white-space: pre-wrap;
  word-break: break-word;
}

.fw-story-preview {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: #a6b7ce;
  padding-top: 8px;
  border-top: 1px dashed rgba(154, 178, 212, 0.16);
}

.fw-read-more {
  color: #e2c078;
  margin-left: 4px;
}

.fw-card-foot {
  margin-top: auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: #8ea1bc;
}

.fw-author {
  font-weight: 600;
  color: #d6e1f0;
}

/* 独立右进左出弹幕流（60fps rAF 实时驱动） */
.fw-stream {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 26px 0 40px;
  overflow: hidden;
  min-height: 58vh;
  margin: 0 -36px;
}

.fw-lane {
  position: relative;
  height: 56px;
  width: 100%;
  overflow: visible;
}

.fw-danmaku {
  position: absolute;
  top: 0;
  left: 0;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 11px 20px;
  border-radius: 999px;
  background: rgba(7, 14, 26, 0.64);
  border: 1px solid rgba(226, 192, 120, 0.32);
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  white-space: nowrap;
  font-size: 16px;
  will-change: transform;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.fw-danmaku--clickable {
  cursor: pointer;
}

.fw-danmaku:hover {
  border-color: #f3d58d;
  box-shadow: 0 0 24px rgba(226, 192, 120, 0.32);
  z-index: 10;
}

.fw-danmaku--pinned {
  border-color: #e2c078;
  background: linear-gradient(135deg, rgba(36, 44, 64, 0.94), rgba(18, 28, 46, 0.94));
  box-shadow: 0 0 24px rgba(226, 192, 120, 0.28);
}

.fw-danmaku--fresh {
  border-color: #f3d58d;
  box-shadow: 0 0 30px rgba(226, 192, 120, 0.5);
}

.fw-danmaku-author {
  color: #9cb0c9;
  font-size: 13px;
}

/* 右下角二维码浮窗 */
.fw-qr-dock {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 20;
  width: 196px;
  background: rgba(10, 18, 32, 0.92);
  border: 1px solid rgba(226, 192, 120, 0.45);
  border-radius: 18px;
  padding: 26px 14px 14px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(10px);
  text-align: center;
}

.fw-qr-close {
  position: absolute;
  top: 4px;
  right: 10px;
  background: transparent;
  border: none;
  color: #8ea1bc;
  font-size: 18px;
  cursor: pointer;
}

.fw-qr-frame {
  background: #faf8f4;
  border-radius: 12px;
  padding: 10px;
  margin-bottom: 10px;
}

.fw-qr-frame img {
  display: block;
  width: 100%;
  height: auto;
}

.fw-qr-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #f4d999;
}

.fw-qr-desc {
  margin: 3px 0 4px;
  font-size: 12px;
  color: #b7c6db;
}

.fw-qr-url {
  margin: 0;
  font-size: 11px;
  color: #7d92ae;
}

/* 左下角控台 + 音律条 + 歌词 */
.fw-controls {
  position: fixed;
  left: 24px;
  bottom: 24px;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 260px);
  background: rgba(8, 15, 28, 0.88);
  border: 1px solid rgba(154, 178, 212, 0.22);
  padding: 8px 10px;
  border-radius: 14px;
  backdrop-filter: blur(10px);
}

.fw-ctrl-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid rgba(226, 192, 120, 0.28);
  background: rgba(20, 32, 54, 0.85);
  color: #edf2f7;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.fw-ctrl-btn:hover,
.fw-ctrl-music.playing {
  border-color: #e2c078;
  background: rgba(226, 192, 120, 0.16);
}

.fw-ctrl-btn--subtle {
  opacity: 0.72;
}

.fw-eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}

.fw-eq i {
  display: block;
  width: 2.5px;
  background: #f1d798;
  border-radius: 2px;
  animation: fwEqBar 0.9s ease-in-out infinite;
}

.fw-eq i:nth-child(2) { animation-delay: 0.25s; }
.fw-eq i:nth-child(3) { animation-delay: 0.5s; }

@keyframes fwEqBar {
  0%, 100% { height: 4px; }
  50% { height: 12px; }
}

.fw-volume {
  width: 68px;
  accent-color: #e2c078;
}

.fw-lyric-pill {
  font-size: 12px;
  color: #f1d798;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(226, 192, 120, 0.1);
  border: 1px solid rgba(226, 192, 120, 0.22);
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fw-audio-err {
  font-size: 12px;
  color: #fca5a5;
}

/* 弹窗 & 场控抽屉 */
.fw-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(1, 4, 9, 0.76);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.fw-modal,
.fw-drawer {
  width: min(640px, 100%);
  max-height: 84vh;
  overflow-y: auto;
  background: #0d1728;
  border: 1px solid rgba(226, 192, 120, 0.4);
  border-radius: 18px;
  padding: 24px;
}

.fw-modal-close {
  margin-left: auto;
  background: transparent;
  border: none;
  color: #a8b7cc;
  font-size: 24px;
  cursor: pointer;
}

.fw-modal-wish {
  margin: 14px 0;
  padding: 12px 16px;
  border-left: 3px solid #e2c078;
  background: rgba(226, 192, 120, 0.08);
  font-size: 18px;
  line-height: 1.65;
  color: #faf8f4;
}

.fw-modal-story {
  font-size: 15px;
  line-height: 1.8;
  color: #d6e1f0;
  white-space: pre-wrap;
  margin-bottom: 18px;
}

.fw-drawer-head {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.fw-drawer-head h2 {
  margin: 0;
  font-size: 18px;
  color: #faf8f4;
}

.fw-admin-login {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fw-input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(154, 178, 212, 0.3);
  background: #070e1b;
  color: #faf8f4;
  font-size: 16px;
}

.fw-primary-btn {
  border: none;
  background: #e2c078;
  color: #0b1322;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 13px;
}

.fw-err {
  color: #f87171;
  font-size: 13px;
  margin: 0;
}

.fw-admin-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.fw-admin-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fw-admin-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(20, 32, 54, 0.6);
  border: 1px solid rgba(154, 178, 212, 0.16);
}

.fw-admin-row.muted {
  opacity: 0.45;
}

.fw-admin-info p {
  margin: 6px 0 0;
  font-size: 13px;
  color: #cfd9e6;
}

.fw-admin-tag {
  margin-left: 6px;
  font-size: 11px;
  color: #93a6bf;
}

.fw-admin-btns {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}

/* ============ 孔明灯升空透视视图 ============ */
.fw-sky {
  position: fixed;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}

.fw-lantern {
  position: absolute;
  top: 0;
  left: 0;
  width: 224px;
  transform-origin: center bottom;
  will-change: transform, opacity;
  pointer-events: auto;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: filter 0.22s ease;
}

.fw-lantern-glow {
  position: absolute;
  left: 50%;
  top: 56%;
  width: 300px;
  height: 300px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 198, 92, 0.42) 0%,
    rgba(255, 138, 52, 0.18) 38%,
    rgba(255, 108, 36, 0) 72%
  );
  pointer-events: none;
  animation: fw-lantern-breathe 3.6s ease-in-out infinite;
}

.fw-lantern--far .fw-lantern-glow {
  opacity: 0.65;
}

.fw-lantern--pinned .fw-lantern-glow,
.fw-lantern--fresh .fw-lantern-glow {
  width: 340px;
  height: 340px;
  background: radial-gradient(
    circle,
    rgba(255, 224, 130, 0.56) 0%,
    rgba(255, 152, 58, 0.26) 40%,
    rgba(255, 108, 36, 0) 74%
  );
}

.fw-lantern-body {
  position: relative;
  width: 100%;
  min-height: 236px;
  padding: 24px 20px 30px;
  border-radius: 44% 44% 26% 26% / 22% 22% 58% 58%;
  background:
    radial-gradient(ellipse 72% 48% at 50% 92%, #fff8dc 0%, #ffd882 32%, #f49b46 68%, #b94c1c 100%);
  box-shadow:
    inset 0 12px 24px rgba(102, 32, 8, 0.34),
    inset 0 -18px 28px rgba(255, 246, 206, 0.65),
    0 12px 34px rgba(255, 140, 48, 0.32);
  border: 1px solid rgba(255, 220, 148, 0.52);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  overflow: hidden;
}

.fw-lantern--paused .fw-lantern-body {
  box-shadow:
    inset 0 10px 22px rgba(102, 32, 8, 0.25),
    inset 0 -20px 30px rgba(255, 250, 224, 0.8),
    0 0 0 2px rgba(255, 232, 168, 0.78),
    0 18px 46px rgba(255, 160, 62, 0.52);
}

/* 宣纸竹骨竖筋纹理 */
.fw-lantern-ribs {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(
      90deg,
      transparent 23%,
      rgba(128, 44, 12, 0.14) 24%,
      transparent 25.5%,
      transparent 74.5%,
      rgba(128, 44, 12, 0.14) 76%,
      transparent 77%
    ),
    radial-gradient(ellipse 100% 22% at 50% 0%, rgba(72, 22, 6, 0.32), transparent 100%);
}

.fw-lantern-content {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 0 4px;
}

.fw-lantern-wish {
  margin: 0;
  font-family: "Songti SC", "STSong", "Noto Serif SC", Georgia, serif;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.58;
  color: #3a1806;
  text-shadow: 0 1px 0 rgba(255, 238, 198, 0.55);
  word-break: break-word;
}

.fw-lantern--mid .fw-lantern-wish {
  font-size: 16.5px;
}

.fw-lantern--far .fw-lantern-wish {
  font-size: 14.5px;
  opacity: 0.72;
}

/* 灯底竹圈与摇曳烛火 */
.fw-lantern-rim {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 54%;
  height: 14px;
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
  background: rgba(88, 32, 10, 0.55);
  border-top: 1.5px solid rgba(255, 226, 152, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
}

.fw-lantern-flame {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: radial-gradient(circle, #ffffff 0%, #fff4bf 45%, rgba(255, 168, 52, 0) 78%);
  transform: translateY(-4px);
  animation: fw-flame-flicker 1.4s ease-in-out infinite alternate;
}

/* 底部悬垂用户名灯签坠子 / 学员头像小吊篮 */
.fw-lantern-pendant {
  position: relative;
  margin-top: 14px;
  padding: 5px 12px 6px;
  border-radius: 8px;
  background: linear-gradient(180deg, rgba(168, 54, 24, 0.88), rgba(114, 30, 14, 0.92));
  border: 1px solid rgba(255, 214, 138, 0.54);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.38);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #fff2d4;
  white-space: nowrap;
}

.fw-lantern-pendant--basket {
  padding: 5px 12px 5px 6px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(140, 48, 22, 0.9), rgba(88, 26, 12, 0.94));
  border: 1.2px solid rgba(255, 218, 145, 0.68);
  box-shadow:
    0 6px 20px rgba(0, 0, 0, 0.42),
    0 0 16px rgba(255, 184, 82, 0.22);
}

/* 吊篮双绳/悬线效果 */
.fw-lantern-pendant::before {
  content: '';
  position: absolute;
  top: -15px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 15px;
  border-left: 1.2px solid rgba(255, 214, 138, 0.62);
  border-right: 1.2px solid rgba(255, 214, 138, 0.62);
  pointer-events: none;
}

.fw-lantern-pendant:not(.fw-lantern-pendant--basket)::before {
  width: 1.5px;
  border-right: 0;
}

.fw-lantern-pendant::after {
  content: '';
  position: absolute;
  bottom: -13px;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 13px;
  border-radius: 0 0 2px 2px;
  background: linear-gradient(180deg, rgba(242, 184, 96, 0.85), rgba(196, 68, 36, 0.22));
}

.fw-lantern-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid rgba(255, 228, 168, 0.88);
  box-shadow: 0 0 10px rgba(255, 196, 98, 0.42);
  flex-shrink: 0;
}

.fw-lantern-pendant-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.fw-lantern-pendant--basket .fw-lantern-pendant-meta {
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  line-height: 1.15;
}

.fw-lantern-pendant-cohort {
  font-size: 10px;
  color: #ffd996;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(255, 226, 168, 0.14);
}

.fw-lantern-pendant--basket .fw-lantern-pendant-cohort {
  padding: 0;
  background: transparent;
  font-size: 9.5px;
  opacity: 0.85;
}

.fw-lantern-pendant-name {
  font-family: "Songti SC", "STSong", "Noto Serif SC", Georgia, serif;
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: #fff6e2;
}

.fw-lantern--far .fw-lantern-pendant {
  opacity: 0.74;
  padding: 3px 8px;
}

.fw-lantern--far .fw-lantern-pendant--basket {
  padding: 3px 8px 3px 4px;
}

.fw-lantern--far .fw-lantern-avatar {
  width: 24px;
  height: 24px;
}

.fw-lantern--far .fw-lantern-pendant-cohort {
  display: none;
}

.fw-author {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.fw-author-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid rgba(255, 220, 148, 0.6);
  flex-shrink: 0;
}

@keyframes fw-lantern-breathe {
  0%, 100% { opacity: 0.86; transform: translate(-50%, -50%) scale(0.98); }
  50% { opacity: 1; transform: translate(-50%, -50%) scale(1.06); }
}

@keyframes fw-flame-flicker {
  0% { transform: translateY(-4px) scale(0.92); opacity: 0.88; }
  100% { transform: translateY(-5px) scale(1.12); opacity: 1; }
}

/* 左下角三段式视图切换器 */
.fw-mode-group {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border-radius: 999px;
  background: rgba(14, 24, 42, 0.78);
  border: 1px solid rgba(232, 200, 146, 0.24);
  backdrop-filter: blur(10px);
}

.fw-mode-btn {
  border: 0;
  background: transparent;
  color: #b7c6dc;
  font-size: 12.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease;
}

.fw-mode-btn:hover {
  color: #fff6e3;
}

.fw-mode-btn.active {
  background: linear-gradient(135deg, rgba(244, 198, 118, 0.28), rgba(240, 146, 72, 0.28));
  color: #ffe8b8;
  box-shadow: inset 0 0 0 1px rgba(244, 198, 118, 0.48);
}

@media (max-width: 1180px) {
  .fw-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding-right: 0;
  }
}

@media (max-width: 720px) {
  .fw-stage {
    padding: 18px 16px 110px;
  }
  .fw-stats {
    align-items: flex-start;
  }
  .fw-grid {
    grid-template-columns: 1fr;
  }
  .fw-stream {
    margin: 0 -16px;
  }
  .fw-controls {
    max-width: calc(100vw - 32px);
    left: 16px;
    bottom: 16px;
  }
  .fw-qr-dock {
    display: none;
  }
}
</style>
