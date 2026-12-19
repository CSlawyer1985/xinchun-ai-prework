<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { withBase } from 'vitepress'

const COHORTS = ['第一期', '第二期', '第三期', '第四期', '嘉宾与好友'] as const

const API_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'legalagi.cn' || window.location.hostname === 'www.legalagi.cn')
    ? '/api/stories'
    : 'https://legalagi.cn/api/stories'

const cohort = ref<string>('第四期')
const name = ref('')
const anonymous = ref(false)
const wish = ref('')
const story = ref('')
const allowPublic = ref(true)

const submitting = ref(false)
const errorMsg = ref('')
const submitted = ref<{
  seq: number
  name: string
  anonymous: boolean
  cohort: string
  wish: string
  createdAt: number
} | null>(null)

const PROMPTS = [
  '还记得第一次敲命令行 / 调通工具时的瞬间吗？',
  '哪一节课、哪位伙伴，或哪句课堂金句让你印象最深？',
  '想对 2026 年的四明山法师 AI 夜校和同行者说点什么？',
]

// 防止手机微信端按住滑动时页面横向/橡皮筋漂浮
onMounted(() => {
  document.documentElement.classList.add('fs-lock-viewport')
  document.body.classList.add('fs-lock-viewport')
})

onUnmounted(() => {
  document.documentElement.classList.remove('fs-lock-viewport')
  document.body.classList.remove('fs-lock-viewport')
})

async function handleSubmit() {
  errorMsg.value = ''
  const w = wish.value.trim()
  if (w.length < 2) {
    errorMsg.value = '请至少写下 2 个字的一句话寄语'
    return
  }
  if (!anonymous.value && !name.value.trim()) {
    errorMsg.value = '请填写称呼/昵称，或勾选“匿名同行者”'
    return
  }

  submitting.value = true
  try {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cohort: cohort.value,
        name: name.value.trim(),
        anonymous: anonymous.value,
        wish: w,
        story: story.value.trim(),
        allowPublic: allowPublic.value,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      errorMsg.value = data.error || '提交失败，请稍后重试'
      return
    }
    submitted.value = data.item
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch {
    errorMsg.value = '网络连接不稳定，请稍后重试'
  } finally {
    submitting.value = false
  }
}

function resetForMore() {
  submitted.value = null
  wish.value = ''
  story.value = ''
  errorMsg.value = ''
}
</script>

<template>
  <div class="fs-page">
    <div
      class="fs-bg-fixed"
      :style="{ backgroundImage: `url(${withBase('/images/finale-mobile-bg.webp')})` }"
      aria-hidden="true"
    ></div>
    <div class="fs-bg-vignette" aria-hidden="true"></div>
    <div class="fs-container">
      <header class="fs-header">
        <p class="fs-eyebrow">AI NIGHT SCHOOL FOR LEGAL PROFESSIONALS · 2026</p>
        <h1 class="fs-title">点亮四明山夜灯</h1>
        <p class="fs-sub">写下你与 AI 夜校的故事和寄语，提交后将实时出现在返场课记忆墙大屏上。</p>
      </header>

      <!-- 提交成功纪念卡 -->
      <section v-if="submitted" class="fs-ticket">
        <div class="fs-ticket-top">
          <div class="fs-ticket-lantern-wrap" aria-hidden="true">
            <span class="fs-ticket-lantern">✦</span>
          </div>
          <p class="fs-ticket-seq">你已点亮第 <strong>{{ submitted.seq }}</strong> 盏四明山夜灯</p>
        </div>

        <div class="fs-ticket-card">
          <div class="fs-ticket-meta">
            <span class="fs-badge">{{ submitted.cohort }}</span>
            <span>2026.12.20 · 年度收官</span>
          </div>
          <p class="fs-ticket-wish">“{{ submitted.wish }}”</p>
          <div class="fs-ticket-foot">
            <span>—— {{ submitted.anonymous ? '匿名同行者' : submitted.name }}</span>
            <span>四明山法师 AI 夜校</span>
          </div>
        </div>

        <p class="fs-ticket-tip">长按截屏即可留存这张专属纪念卡。谢谢你陪我们认真玩了一年 AI。</p>

        <div class="fs-ticket-actions">
          <a class="fs-primary-btn" :href="withBase('/finale/wall')">查看实时记忆墙 →</a>
          <button type="button" class="fs-ghost-btn" @click="resetForMore">再补写一段故事</button>
        </div>
      </section>

      <!-- 提交表单 -->
      <form v-else class="fs-form" @submit.prevent="handleSubmit">
        <div class="fs-field">
          <label class="fs-label">1. 你是哪一期的同行者？</label>
          <div class="fs-cohorts">
            <button
              v-for="c in COHORTS"
              :key="c"
              type="button"
              class="fs-cohort-btn"
              :class="{ active: cohort === c }"
              @click="cohort = c"
            >
              {{ c }}
            </button>
          </div>
        </div>

        <div class="fs-field">
          <div class="fs-label-row">
            <label class="fs-label" for="fs-name">2. 怎么称呼你？</label>
            <label class="fs-check-inline">
              <input v-model="anonymous" type="checkbox" />
              <span>匿名同行者</span>
            </label>
          </div>
          <input
            id="fs-name"
            v-model="name"
            type="text"
            maxlength="32"
            :disabled="anonymous"
            :placeholder="anonymous ? '将以“匿名同行者”显示' : '姓名或群昵称（如：小卢 / 张律师）'"
            class="fs-input"
          />
        </div>

        <div class="fs-field">
          <div class="fs-label-row">
            <label class="fs-label" for="fs-wish">3. 一句话寄语（实时上大屏）*</label>
            <span class="fs-count">{{ wish.trim().length }} / 200</span>
          </div>
          <textarea
            id="fs-wish"
            v-model="wish"
            rows="3"
            maxlength="200"
            placeholder="写一句最想留给四明山法师 AI 夜校、同学或 2026 年的话……"
            class="fs-textarea"
          />
          <ul class="fs-prompts">
            <li v-for="(p, i) in PROMPTS" :key="i">💡 {{ p }}</li>
          </ul>
        </div>

        <div class="fs-field">
          <div class="fs-label-row">
            <label class="fs-label" for="fs-story">4. 我和 AI 夜校的一个具体故事（选填）</label>
            <span class="fs-count">{{ story.trim().length }} / 3000</span>
          </div>
          <textarea
            id="fs-story"
            v-model="story"
            rows="4"
            maxlength="3000"
            placeholder="选填：一个难忘的瞬间、做成的第一个小工具、踩过的坑或收获。会后 24 小时内也可以随时回来补写。"
            class="fs-textarea"
          />
        </div>

        <label class="fs-consent">
          <input v-model="allowPublic" type="checkbox" />
          <span>允许在公众号年度回顾长信与 legalagi.cn「2026 记忆墙」中公开引用（按上方称呼/匿名展示）</span>
        </label>

        <p v-if="errorMsg" class="fs-error">{{ errorMsg }}</p>

        <button type="submit" class="fs-submit-btn" :disabled="submitting">
          {{ submitting ? '正在点亮夜灯…' : '✦ 点亮我的四明山夜灯' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style>
/* 页面级防微信端按住拖动漂浮 */
html.fs-lock-viewport,
body.fs-lock-viewport {
  margin: 0;
  padding: 0;
  width: 100%;
  max-width: 100%;
  overflow-x: hidden !important;
  overscroll-behavior: none !important;
  background-color: #010409 !important;
  -webkit-overflow-scrolling: touch;
}
</style>

<style scoped>
.fs-page {
  position: relative;
  min-height: 100dvh;
  width: 100%;
  max-width: 100vw;
  overflow-x: hidden;
  touch-action: pan-y;
  overscroll-behavior: none;
  color: #edf2f7;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  padding: 28px 16px 48px;
  box-sizing: border-box;
}

.fs-bg-fixed {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-color: #010409;
  background-size: cover;
  background-position: center bottom;
  background-repeat: no-repeat;
}

.fs-bg-vignette {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(1, 4, 9, 0.58) 0%, rgba(5, 11, 22, 0.28) 55%, rgba(1, 4, 9, 0.16) 100%);
}

.fs-container {
  position: relative;
  z-index: 1;
  max-width: 520px;
  margin: 0 auto;
}

.fs-header {
  text-align: center;
  margin-bottom: 24px;
  animation: fsFadeUp 0.55s ease both;
}

@keyframes fsFadeUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

.fs-eyebrow {
  margin: 0 0 6px;
  font-size: 11px;
  letter-spacing: 0.2em;
  color: #e2c078;
}

.fs-title {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 700;
  color: #faf8f4;
}

.fs-sub {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #9cb0c9;
}

.fs-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  background: rgba(8, 15, 28, 0.68);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(226, 192, 120, 0.28);
  border-radius: 20px;
  padding: 22px 16px;
  animation: fsFadeUp 0.65s ease 0.06s both;
}

.fs-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fs-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.fs-label {
  font-size: 14px;
  font-weight: 600;
  color: #f3ead4;
}

.fs-count {
  font-size: 12px;
  color: #7c90ab;
  font-variant-numeric: tabular-nums;
}

.fs-cohorts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fs-cohort-btn {
  border: 1px solid rgba(154, 178, 212, 0.28);
  background: rgba(8, 15, 28, 0.85);
  color: #cfd9e6;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}

.fs-cohort-btn.active {
  border-color: #e2c078;
  background: rgba(226, 192, 120, 0.2);
  color: #faf8f4;
  font-weight: 600;
}

.fs-check-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #b7c6db;
  cursor: pointer;
}

/* 16px 防止 iOS 微信聚焦自动缩放导致页面漂移 */
.fs-input,
.fs-textarea {
  width: 100%;
  box-sizing: border-box;
  border-radius: 12px;
  border: 1px solid rgba(154, 178, 212, 0.25);
  background: rgba(5, 11, 22, 0.92);
  color: #faf8f4;
  padding: 12px 14px;
  font-size: 16px;
  line-height: 1.55;
  font-family: inherit;
  -webkit-appearance: none;
  appearance: none;
}

.fs-input:focus,
.fs-textarea:focus {
  outline: none;
  border-color: #e2c078;
}

.fs-input:disabled {
  opacity: 0.55;
}

.fs-prompts {
  list-style: none;
  margin: 2px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #8ea1bc;
}

.fs-consent {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  line-height: 1.5;
  color: #a8b7cc;
  cursor: pointer;
}

.fs-consent input {
  margin-top: 3px;
  accent-color: #e2c078;
}

.fs-error {
  margin: 0;
  color: #fca5a5;
  font-size: 13px;
  background: rgba(239, 68, 68, 0.12);
  padding: 8px 12px;
  border-radius: 10px;
}

.fs-submit-btn {
  position: relative;
  overflow: hidden;
  border: none;
  border-radius: 14px;
  padding: 14px 20px;
  background: linear-gradient(135deg, #eccd86, #cfa54f);
  color: #09111f;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  letter-spacing: 0.04em;
  -webkit-tap-highlight-color: transparent;
}

.fs-submit-btn::after {
  content: '';
  position: absolute;
  top: 0;
  left: -75%;
  width: 50%;
  height: 100%;
  background: linear-gradient(120deg, transparent, rgba(255, 255, 255, 0.35), transparent);
  transform: skewX(-20deg);
  animation: fsBtnSheen 4s ease-in-out infinite;
}

@keyframes fsBtnSheen {
  0%, 70% { left: -75%; }
  100% { left: 135%; }
}

.fs-submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 纪念卡 */
.fs-ticket {
  display: flex;
  flex-direction: column;
  gap: 18px;
  text-align: center;
  animation: fsFadeUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.fs-ticket-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.fs-ticket-lantern-wrap {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(226, 192, 120, 0.28), transparent 72%);
  border: 1px solid rgba(226, 192, 120, 0.5);
  animation: fsTicketPop 0.7s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes fsTicketPop {
  0% { transform: scale(0.5); opacity: 0; }
  70% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.fs-ticket-lantern {
  font-size: 28px;
  color: #e2c078;
  text-shadow: 0 0 22px rgba(226, 192, 120, 0.65);
}

.fs-ticket-seq {
  margin: 0;
  font-size: 16px;
  color: #d6e1f0;
}

.fs-ticket-seq strong {
  font-size: 24px;
  color: #e2c078;
  margin: 0 4px;
}

.fs-ticket-card {
  text-align: left;
  background: linear-gradient(155deg, #132138, #09111f);
  border: 1px solid rgba(226, 192, 120, 0.6);
  border-radius: 20px;
  padding: 24px 22px;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.5);
}

.fs-ticket-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #9cb0c9;
  margin-bottom: 16px;
}

.fs-badge {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(226, 192, 120, 0.16);
  border: 1px solid rgba(226, 192, 120, 0.45);
  color: #f3d58d;
}

.fs-ticket-wish {
  margin: 0 0 20px;
  font-size: 19px;
  line-height: 1.7;
  color: #faf8f4;
  white-space: pre-wrap;
}

.fs-ticket-foot {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #a8b7cc;
  padding-top: 12px;
  border-top: 1px solid rgba(226, 192, 120, 0.2);
}

.fs-ticket-tip {
  margin: 0;
  font-size: 13px;
  color: #8ea1bc;
}

.fs-ticket-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fs-primary-btn {
  display: block;
  text-decoration: none;
  border-radius: 14px;
  padding: 13px 20px;
  background: linear-gradient(135deg, #eccd86, #cfa54f);
  color: #09111f;
  font-size: 15px;
  font-weight: 700;
}

.fs-ghost-btn {
  border: 1px solid rgba(226, 192, 120, 0.35);
  background: transparent;
  color: #d6e1f0;
  border-radius: 14px;
  padding: 12px 20px;
  font-size: 14px;
  cursor: pointer;
}
</style>
