<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'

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

const COHORTS = ['第一期', '第二期', '第三期', '第四期', '嘉宾与好友'] as const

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
const viewMode = ref<'wall' | 'stream'>('wall')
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

watch(
  [viewMode, activeCohort],
  ([mode]) => {
    if (mode === 'stream') {
      seedDanmakuWave()
      startDanmakuLoop()
    } else {
      stopDanmakuLoop()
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

  // 58 颗夜灯微尘与星光
  const particles = Array.from({ length: 58 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: i < 20 ? 1.5 + Math.random() * 2.0 : 0.7 + Math.random() * 1.1,
    vy: i < 20 ? -(0.22 + Math.random() * 0.34) : -(0.04 + Math.random() * 0.08),
    vx: (Math.random() - 0.5) * 0.18,
    phase: Math.random() * Math.PI * 2,
    speed: 0.014 + Math.random() * 0.022,
    warm: i < 26,
  }))

  let angle = 0

  const render = () => {
    ctx.clearRect(0, 0, w, h)
    angle += 0.0022

    // 1. 抽象“正向飞轮星轨”（双椭圆轨道 + 沿轨光点）
    const cx = w * 0.5
    const cy = h * 0.44
    const rx1 = Math.min(w * 0.38, 520)
    const ry1 = rx1 * 0.34
    const rx2 = rx1 * 0.72
    const ry2 = rx2 * 0.38

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-0.14)

    ctx.beginPath()
    ctx.ellipse(0, 0, rx1, ry1, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(226, 192, 120, 0.08)'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 10])
    ctx.stroke()

    ctx.beginPath()
    ctx.ellipse(0, 0, rx2, ry2, 0.18, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(126, 168, 232, 0.08)'
    ctx.setLineDash([2, 8])
    ctx.stroke()
    ctx.setLineDash([])

    // 3 颗沿正向飞轮轨道运行的流光
    const orbitNodes = [
      { rx: rx1, ry: ry1, a: angle * 1.6, color: 'rgba(241, 215, 152, 0.72)', r: 2.6 },
      { rx: rx1, ry: ry1, a: angle * 1.6 + Math.PI, color: 'rgba(226, 192, 120, 0.45)', r: 2.0 },
      { rx: rx2, ry: ry2, a: -angle * 2.1, color: 'rgba(147, 197, 253, 0.58)', r: 2.2 },
    ]
    for (const n of orbitNodes) {
      const ox = Math.cos(n.a) * n.rx
      const oy = Math.sin(n.a) * n.ry
      ctx.beginPath()
      ctx.arc(ox, oy, n.r, 0, Math.PI * 2)
      ctx.fillStyle = n.color
      ctx.fill()
      ctx.beginPath()
      ctx.arc(ox, oy, n.r * 4.5, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(226, 192, 120, 0.09)'
      ctx.fill()
    }
    ctx.restore()

    // 2. 新夜灯点亮涟漪
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]
      rp.r += 5.5
      rp.alpha *= 0.968
      ctx.beginPath()
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(235, 202, 128, ${rp.alpha.toFixed(3)})`
      ctx.lineWidth = 1.6
      ctx.stroke()
      if (rp.r >= rp.maxR || rp.alpha < 0.015) {
        ripples.splice(i, 1)
      }
    }

    // 3. 上升的暖金夜灯粒子
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.phase += p.speed
      if (p.y < -14) {
        p.y = h + 14
        p.x = Math.random() * w
      }
      if (p.x < -14) p.x = w + 14
      if (p.x > w + 14) p.x = -14

      const alpha = 0.2 + 0.56 * (0.5 + 0.5 * Math.sin(p.phase))
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = p.warm
        ? `rgba(235, 202, 128, ${alpha.toFixed(3)})`
        : `rgba(165, 198, 245, ${(alpha * 0.72).toFixed(3)})`
      ctx.fill()

      if (p.warm && p.r > 2) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * 3.6, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(226, 192, 120, ${(alpha * 0.13).toFixed(3)})`
        ctx.fill()
      }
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
  if (key === 'v') viewMode.value = viewMode.value === 'wall' ? 'stream' : 'wall'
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
  cleanupNarrative?.()
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="fw-stage">
    <!-- 抽象夜校故事背景层：星云 + 正向飞轮星轨Canvas + 四明山层峦与四期光路SVG -->
    <div class="fw-bg-glow" aria-hidden="true"></div>
    <canvas ref="canvasRef" class="fw-stars" aria-hidden="true"></canvas>

    <svg
      class="fw-mountain-scene"
      viewBox="0 0 1440 340"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fwMtnFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#192c4d" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#050b16" stop-opacity="0.1" />
        </linearGradient>
        <linearGradient id="fwMtnMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f1e38" stop-opacity="0.65" />
          <stop offset="100%" stop-color="#030711" stop-opacity="0.25" />
        </linearGradient>
        <linearGradient id="fwMtnNear" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0a1529" stop-opacity="0.88" />
          <stop offset="100%" stop-color="#010409" stop-opacity="0.96" />
        </linearGradient>
        <linearGradient id="fwTrailGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#e2c078" stop-opacity="0.12" />
          <stop offset="50%" stop-color="#f3d58d" stop-opacity="0.58" />
          <stop offset="100%" stop-color="#e2c078" stop-opacity="0.22" />
        </linearGradient>
        <filter id="fwBeaconGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- 远山层峦 -->
      <path
        class="fw-ridge fw-ridge-far"
        d="M0,245 C180,175 310,210 470,152 C650,88 820,165 1010,122 C1190,82 1320,140 1440,115 L1440,340 L0,340 Z"
        fill="url(#fwMtnFar)"
      />
      <!-- 中山层峦 -->
      <path
        class="fw-ridge fw-ridge-mid"
        d="M0,272 C190,220 350,255 540,192 C730,130 900,205 1110,164 C1260,135 1350,185 1440,168 L1440,340 L0,340 Z"
        fill="url(#fwMtnMid)"
      />
      <!-- 近山层峦 -->
      <path
        class="fw-ridge fw-ridge-near"
        d="M0,304 C220,256 410,290 620,234 C810,184 980,248 1190,212 C1310,192 1385,222 1440,208 L1440,340 L0,340 Z"
        fill="url(#fwMtnNear)"
      />

      <!-- 2026 四期登山光路（四座灯塔节点，避开左下控台与右下二维码） -->
      <path
        class="fw-trail"
        d="M150,248 C300,234 400,206 530,192 C670,178 780,160 890,148 C990,138 1060,130 1130,122"
        fill="none"
        stroke="url(#fwTrailGrad)"
        stroke-width="1.6"
        stroke-linecap="round"
      />

      <g class="fw-beacons" filter="url(#fwBeaconGlow)">
        <g transform="translate(260, 232)">
          <circle r="11" class="fw-beacon-ring" />
          <circle r="3.2" fill="#f3d58d" />
          <text y="22" class="fw-beacon-text">I · 黄埔 19</text>
        </g>
        <g transform="translate(535, 191)">
          <circle r="11" class="fw-beacon-ring fw-beacon-ring--d2" />
          <circle r="3.2" fill="#f3d58d" />
          <text y="22" class="fw-beacon-text">II · 逐法之光</text>
        </g>
        <g transform="translate(810, 157)">
          <circle r="11" class="fw-beacon-ring fw-beacon-ring--d3" />
          <circle r="3.2" fill="#f3d58d" />
          <text y="22" class="fw-beacon-text">III · legalagi</text>
        </g>
        <g transform="translate(1065, 130)">
          <circle r="13" class="fw-beacon-ring fw-beacon-ring--d4" />
          <circle r="3.8" fill="#fae2a2" />
          <text y="24" class="fw-beacon-text">IV · 同行者 167</text>
        </g>
      </g>
    </svg>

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
        <p class="fw-eyebrow">SIMING AI NIGHT SCHOOL · 2026 FINALE</p>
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
            <span class="fw-author">{{ it.anonymous ? '匿名同行者' : it.name }}</span>
            <span class="fw-time">{{ formatTime(it.createdAt) }}</span>
          </footer>
        </article>
      </TransitionGroup>

      <!-- 视图二：独立右进左出循环弹幕引擎（60fps rAF，绝不重复克隆） -->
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

      <button
        type="button"
        class="fw-ctrl-btn"
        title="快捷键 V"
        @click="viewMode = viewMode === 'wall' ? 'stream' : 'wall'"
      >
        {{ viewMode === 'wall' ? '切换弹幕流' : '切换卡片墙' }}
      </button>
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
  background: radial-gradient(circle at 18% 12%, #13223b 0%, #070d18 48%, #010409 100%);
  color: #edf2f7;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  padding: 28px 36px 96px;
  overflow-x: hidden;
  overscroll-behavior: none;
}

.fw-bg-glow {
  position: fixed;
  inset: -10%;
  pointer-events: none;
  z-index: 0;
  background:
    radial-gradient(720px circle at 82% 84%, rgba(226, 192, 120, 0.12), transparent 65%),
    radial-gradient(600px circle at 14% 22%, rgba(84, 132, 214, 0.14), transparent 62%),
    radial-gradient(480px circle at 52% 48%, rgba(226, 192, 120, 0.05), transparent 60%);
  animation: fwAurora 16s ease-in-out infinite alternate;
}

@keyframes fwAurora {
  0% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.85; }
  100% { transform: translate3d(-2%, 2%, 0) scale(1.06); opacity: 1; }
}

.fw-stars {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
}

/* 四明山层峦与四期登山光路背景 */
.fw-mountain-scene {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: clamp(210px, 34vh, 360px);
  pointer-events: none;
  z-index: 1;
  opacity: 0.92;
}

.fw-ridge-far {
  animation: fwRidgeFloat 22s ease-in-out infinite alternate;
}

.fw-ridge-mid {
  animation: fwRidgeFloat 18s ease-in-out infinite alternate-reverse;
}

@keyframes fwRidgeFloat {
  from { transform: translateX(-8px); }
  to { transform: translateX(8px); }
}

.fw-trail {
  stroke-dasharray: 8 10;
  animation: fwTrailFlow 26s linear infinite;
}

@keyframes fwTrailFlow {
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: -360; }
}

.fw-beacon-ring {
  fill: none;
  stroke: rgba(243, 213, 141, 0.45);
  stroke-width: 1.1;
  transform-box: fill-box;
  transform-origin: center;
  animation: fwBeaconPulse 3.6s ease-out infinite;
}

.fw-beacon-ring--d2 { animation-delay: 0.9s; }
.fw-beacon-ring--d3 { animation-delay: 1.8s; }
.fw-beacon-ring--d4 { animation-delay: 2.7s; }

@keyframes fwBeaconPulse {
  0% { transform: scale(0.5); opacity: 0.85; }
  100% { transform: scale(2.1); opacity: 0; }
}

.fw-beacon-text {
  fill: rgba(226, 192, 120, 0.46);
  font-size: 11px;
  text-anchor: middle;
  letter-spacing: 0.08em;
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
  background: rgba(12, 22, 38, 0.78);
  border: 1px solid rgba(154, 178, 212, 0.18);
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  backdrop-filter: blur(10px);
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
  background: rgba(12, 22, 40, 0.86);
  border: 1px solid rgba(226, 192, 120, 0.3);
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(8px);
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
