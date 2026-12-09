<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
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

const COHORTS = ['第一期', '第二期', '第三期', '第四期', '嘉宾与好友'] as const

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
const loading = ref(true)
const errorMsg = ref('')

// 星空夜灯粒子 Canvas
const canvasRef = ref<HTMLCanvasElement | null>(null)
let animFrameId: number | null = null

// BGM 校歌控制
const audioRef = ref<HTMLAudioElement | null>(null)
const isPlaying = ref(false)
const volume = ref(0.35)

// 全屏与二维码面板
const isFullscreen = ref(false)
const showQr = ref(true)

// 场控抽屉
const showAdmin = ref(false)
const adminToken = ref('')
const adminAuthed = ref(false)
const adminError = ref('')
const adminItems = ref<StoryItem[]>([])

let pollTimer: number | null = null
const seenIds = new Set<string>()

const activeCohortCount = computed(() =>
  COHORTS.filter((c) => (cohortCounts.value[c] || 0) > 0).length
)

const filteredItems = computed(() => {
  if (activeCohort.value === '全部') return items.value
  return items.value.filter((it) => it.cohort === activeCohort.value)
})

// 真正的独立弹幕调度：每条留言只渲染 1 次，永不克隆重复
const DANMAKU_LANES = 5
const danmakuItems = computed(() => {
  const src = filteredItems.value
  const totalCount = src.length
  return src.map((it, idx) => {
    const lane = idx % DANMAKU_LANES
    const posInLane = Math.floor(idx / DANMAKU_LANES)
    // 每条穿越屏幕耗时 11–14.5 秒，轻快且清晰可读
    const duration = 11.5 + (lane % 3) * 1.35 + (it.wish.length > 45 ? 1.8 : 0)
    // 同轨道内的多条错峰发车，不同轨道也错峰，避免重叠
    const gap = Math.max(3.6, duration / Math.max(1, Math.ceil(totalCount / DANMAKU_LANES)))
    const delay = posInLane * gap + lane * 1.15
    return { item: it, lane, duration, delay }
  })
})

function formatTime(ts: number) {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function fetchStories(initial = false) {
  try {
    const res = await fetch(API_BASE, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const list: StoryItem[] = Array.isArray(data.items) ? data.items : []
    total.value = Number(data.total) || list.length
    cohortCounts.value = data.cohorts || {}

    if (!initial) {
      const newlyArrived: string[] = []
      for (const it of list) {
        if (!seenIds.has(it.id)) {
          newlyArrived.push(it.id)
        }
      }
      if (newlyArrived.length) {
        const nextSet = new Set(freshIds.value)
        newlyArrived.forEach((id) => nextSet.add(id))
        freshIds.value = nextSet
        window.setTimeout(() => {
          const clean = new Set(freshIds.value)
          newlyArrived.forEach((id) => clean.delete(id))
          freshIds.value = clean
        }, 6500)
      }
    }

    list.forEach((it) => seenIds.add(it.id))
    items.value = list
    errorMsg.value = ''
  } catch {
    if (initial) errorMsg.value = '暂时无法连接记忆墙服务，稍后自动重试…'
  } finally {
    loading.value = false
  }
}

function initStarfield() {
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

  // 48 颗缓慢上升的暖金夜灯光点 + 静谧微星
  const particles = Array.from({ length: 48 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: i < 16 ? 1.6 + Math.random() * 1.8 : 0.7 + Math.random() * 1.1,
    vy: i < 16 ? -(0.18 + Math.random() * 0.28) : -(0.04 + Math.random() * 0.08),
    vx: (Math.random() - 0.5) * 0.16,
    phase: Math.random() * Math.PI * 2,
    speed: 0.012 + Math.random() * 0.02,
    warm: i < 20,
  }))

  const render = () => {
    ctx.clearRect(0, 0, w, h)
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.phase += p.speed
      if (p.y < -12) {
        p.y = h + 12
        p.x = Math.random() * w
      }
      if (p.x < -12) p.x = w + 12
      if (p.x > w + 12) p.x = -12

      const alpha = 0.22 + 0.52 * (0.5 + 0.5 * Math.sin(p.phase))
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = p.warm
        ? `rgba(235, 202, 128, ${alpha.toFixed(3)})`
        : `rgba(165, 198, 245, ${(alpha * 0.75).toFixed(3)})`
      ctx.fill()

      if (p.warm && p.r > 2) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(226, 192, 120, ${(alpha * 0.12).toFixed(3)})`
        ctx.fill()
      }
    }
    animFrameId = window.requestAnimationFrame(render)
  }

  render()
  return () => {
    window.removeEventListener('resize', onResize)
    if (animFrameId !== null) window.cancelAnimationFrame(animFrameId)
  }
}

let cleanupStars: (() => void) | undefined

function toggleMusic() {
  const el = audioRef.value
  if (!el) return
  el.volume = volume.value
  if (el.paused) {
    el.play().then(() => {
      isPlaying.value = true
    }).catch(() => {})
  } else {
    el.pause()
    isPlaying.value = false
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
  cleanupStars = initStarfield()
  pollTimer = window.setInterval(() => fetchStories(false), 3000)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

onUnmounted(() => {
  if (pollTimer !== null) window.clearInterval(pollTimer)
  cleanupStars?.()
  document.removeEventListener('fullscreenchange', onFullscreenChange)
})
</script>

<template>
  <div class="fw-stage">
    <div class="fw-bg-glow" aria-hidden="true"></div>
    <canvas ref="canvasRef" class="fw-stars" aria-hidden="true"></canvas>
    <audio ref="audioRef" :src="withBase('/anthem.mp3')" loop preload="none" />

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
          :style="{ '--stagger': `${Math.min(idx, 12) * 55}ms` }"
          :class="{
            'fw-card--pinned': it.pinned,
            'fw-card--fresh': freshIds.has(it.id),
            'fw-card--clickable': Boolean(it.story)
          }"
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

      <!-- 视图二：独立星空弹幕流（单条独立飞过，永不克隆重复） -->
      <section v-else class="fw-stream" aria-live="polite">
        <div
          v-for="laneIdx in DANMAKU_LANES"
          :key="laneIdx"
          class="fw-lane"
        >
          <div
            v-for="entry in danmakuItems.filter((e) => e.lane === laneIdx - 1)"
            :key="entry.item.id"
            class="fw-danmaku"
            :class="{
              'fw-danmaku--pinned': entry.item.pinned,
              'fw-danmaku--fresh': freshIds.has(entry.item.id)
            }"
            :style="{
              '--fly-duration': `${entry.duration}s`,
              '--fly-delay': `${entry.delay}s`
            }"
            @click="entry.item.story ? (selectedItem = entry.item) : null"
          >
            <span class="fw-badge">{{ entry.item.cohort }}</span>
            <span class="fw-danmaku-wish">{{ entry.item.wish }}</span>
            <span class="fw-danmaku-author">—— {{ entry.item.anonymous ? '匿名同行者' : entry.item.name }}</span>
          </div>
        </div>
      </section>
    </main>

    <!-- 右下角扫码浮窗 -->
    <aside v-if="showQr" class="fw-qr-dock">
      <button type="button" class="fw-qr-close" title="收起二维码" @click="showQr = false">×</button>
      <div class="fw-qr-frame">
        <img :src="withBase('/images/finale-submit-qr.svg')" alt="扫码写下你与夜校的故事和寄语" />
      </div>
      <div class="fw-qr-meta">
        <p class="fw-qr-title">微信扫码 · 点亮夜灯</p>
        <p class="fw-qr-desc">写下你与 AI 夜校的故事和寄语</p>
        <p class="fw-qr-url">legalagi.cn/finale/submit</p>
      </div>
    </aside>

    <!-- 左下角控台 -->
    <div class="fw-controls">
      <button type="button" class="fw-ctrl-btn" @click="toggleMusic">
        {{ isPlaying ? '❚❚ 暂停校歌' : '▶ 校歌《逐法之光》' }}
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
      <button
        type="button"
        class="fw-ctrl-btn"
        @click="viewMode = viewMode === 'wall' ? 'stream' : 'wall'"
      >
        {{ viewMode === 'wall' ? '切换弹幕流' : '切换卡片墙' }}
      </button>
      <button v-if="!showQr" type="button" class="fw-ctrl-btn" @click="showQr = true">显示二维码</button>
      <button type="button" class="fw-ctrl-btn" @click="toggleFullscreen">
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
  background: radial-gradient(circle at 18% 12%, #13223b 0%, #070d18 46%, #010409 100%);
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
  background:
    radial-gradient(680px circle at 82% 85%, rgba(226, 192, 120, 0.11), transparent 65%),
    radial-gradient(580px circle at 14% 22%, rgba(84, 132, 214, 0.12), transparent 62%),
    radial-gradient(460px circle at 52% 48%, rgba(226, 192, 120, 0.05), transparent 60%);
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

.fw-header {
  position: relative;
  z-index: 2;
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
  font-size: clamp(26px, 3.2vw, 40px);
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
  z-index: 2;
}

.fw-empty {
  min-height: 54vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
}

.fw-lantern-pulse {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(226, 192, 120, 0.24), rgba(226, 192, 120, 0.02));
  border: 1px solid rgba(226, 192, 120, 0.45);
  color: #f3d58d;
  font-size: 30px;
  animation: fwLanternFloat 3.6s ease-in-out infinite;
}

.fw-lantern-pulse::after {
  content: '';
  position: absolute;
  inset: -10px;
  border-radius: 50%;
  border: 1px solid rgba(226, 192, 120, 0.3);
  animation: fwRingExpand 2.8s ease-out infinite;
}

@keyframes fwLanternFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-7px); }
}

@keyframes fwRingExpand {
  0% { transform: scale(0.92); opacity: 0.7; }
  100% { transform: scale(1.45); opacity: 0; }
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

.fw-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  padding-right: 220px;
}

.fw-card {
  background: rgba(12, 22, 38, 0.82);
  border: 1px solid rgba(154, 178, 212, 0.18);
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  backdrop-filter: blur(8px);
  animation: fwCardRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--stagger, 0ms);
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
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
  border-color: rgba(226, 192, 120, 0.48);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
}

.fw-card--clickable {
  cursor: pointer;
}

.fw-card--pinned {
  border-color: rgba(226, 192, 120, 0.72);
  background: linear-gradient(155deg, rgba(30, 38, 56, 0.94), rgba(14, 22, 36, 0.92));
  animation: fwCardRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both, fwPinnedBreath 4.2s ease-in-out infinite;
}

@keyframes fwPinnedBreath {
  0%, 100% { box-shadow: 0 0 22px rgba(226, 192, 120, 0.15); }
  50% { box-shadow: 0 0 34px rgba(226, 192, 120, 0.32); }
}

.fw-card--fresh {
  animation: fwPopIn 0.75s cubic-bezier(0.16, 1, 0.3, 1), fwGlow 6s ease;
}

@keyframes fwPopIn {
  from { opacity: 0; transform: translateY(22px) scale(0.95); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes fwGlow {
  0%, 35% { border-color: #f3d58d; box-shadow: 0 0 38px rgba(226, 192, 120, 0.45); }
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

/* 独立星空弹幕流：无克隆、不重复、速度轻快 */
.fw-stream {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 28px 0 40px;
  overflow: hidden;
  min-height: 58vh;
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
  background: rgba(14, 24, 42, 0.88);
  border: 1px solid rgba(226, 192, 120, 0.28);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  white-space: nowrap;
  font-size: 16px;
  will-change: transform;
  transform: translate3d(105vw, 0, 0);
  animation: fwFly var(--fly-duration, 12s) linear var(--fly-delay, 0s) infinite;
}

.fw-danmaku:hover {
  animation-play-state: paused;
  border-color: #e2c078;
  z-index: 10;
}

@keyframes fwFly {
  0% { transform: translate3d(102vw, 0, 0); }
  100% { transform: translate3d(calc(-100% - 8vw), 0, 0); }
}

.fw-danmaku--pinned {
  border-color: #e2c078;
  background: linear-gradient(135deg, rgba(36, 44, 64, 0.95), rgba(18, 28, 46, 0.95));
  box-shadow: 0 0 22px rgba(226, 192, 120, 0.26);
}

.fw-danmaku--fresh {
  border-color: #f3d58d;
  box-shadow: 0 0 28px rgba(226, 192, 120, 0.45);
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
  background: rgba(10, 18, 32, 0.94);
  border: 1px solid rgba(226, 192, 120, 0.45);
  border-radius: 18px;
  padding: 26px 14px 14px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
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

/* 左下角控台 */
.fw-controls {
  position: fixed;
  left: 24px;
  bottom: 24px;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  background: rgba(8, 15, 28, 0.88);
  border: 1px solid rgba(154, 178, 212, 0.2);
  padding: 8px 10px;
  border-radius: 14px;
  backdrop-filter: blur(8px);
}

.fw-ctrl-btn {
  border: 1px solid rgba(226, 192, 120, 0.28);
  background: rgba(20, 32, 54, 0.85);
  color: #edf2f7;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.fw-ctrl-btn:hover {
  border-color: #e2c078;
  background: rgba(226, 192, 120, 0.14);
}

.fw-ctrl-btn--subtle {
  opacity: 0.72;
}

.fw-volume {
  width: 72px;
  accent-color: #e2c078;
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
  .fw-qr-dock {
    display: none;
  }
}
</style>
