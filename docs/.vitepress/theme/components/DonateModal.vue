<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const qrFailed = ref(false)
const qrSrc = withBase('/images/support-qr.jpg')

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (val) => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = val ? 'hidden' : ''
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="donate-fade">
      <div
        v-if="open"
        class="donate-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="donate-modal-title"
        @click.self="emit('close')"
      >
        <div class="donate-dialog">
          <button
            type="button"
            class="donate-close"
            aria-label="关闭弹窗"
            @click="emit('close')"
          >
            ✕
          </button>

          <p class="donate-eyebrow">SUPPORT · 为夜校加油</p>
          <h3 id="donate-modal-title" class="donate-title">为夜校加油，让灯一直亮着</h3>
          <p class="donate-desc">
            历史课程免费开源、不设付费墙。如果这些内容对你有一点启发，欢迎微信扫码赞赏，支持夜校官网与开源资料的持续维护。
          </p>

          <div class="donate-qr-frame">
            <img
              v-if="!qrFailed"
              :src="qrSrc"
              alt="四明山法师 AI 夜校赞赏二维码"
              class="donate-qr-img"
              @error="qrFailed = true"
            />
            <div v-else class="donate-qr-fallback">
              <span>赞赏二维码加载中</span>
            </div>
          </div>

          <p class="donate-foot">完全自愿 · 随缘赞赏 · 与课程观看无绑定</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.donate-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(1, 4, 9, 0.78);
  backdrop-filter: blur(8px);
}

.donate-dialog {
  position: relative;
  width: 100%;
  max-width: 380px;
  padding: 32px 28px 26px;
  border-radius: 18px;
  border: 1px solid rgba(242, 204, 96, 0.34);
  background:
    radial-gradient(ellipse 80% 50% at 50% 0%, rgba(242, 204, 96, 0.12), transparent 70%),
    #0d1117;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
  text-align: center;
  color: #e6edf3;
}

.donate-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border: 1px solid #30363d;
  border-radius: 50%;
  background: rgba(22, 27, 34, 0.8);
  color: #8b949e;
  font-size: 13px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.donate-close:hover {
  color: #ffffff;
  border-color: #79c0ff;
}

.donate-eyebrow {
  margin: 0 0 8px;
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.14em;
  color: #f2cc60;
}

.donate-title {
  margin: 0 0 10px;
  font-size: 21px;
  font-weight: 750;
  color: #f0f6fc;
  line-height: 1.3;
}

.donate-desc {
  margin: 0 0 22px;
  font-size: 14px;
  line-height: 1.75;
  color: #9fb0c3;
}

.donate-qr-frame {
  width: 244px;
  margin: 0 auto 18px;
  border-radius: 14px;
  background: #141414;
  border: 1px solid rgba(242, 204, 96, 0.36);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.donate-qr-img {
  width: 100%;
  height: auto;
  display: block;
}

.donate-qr-fallback {
  width: 100%;
  height: 100%;
  border-radius: 8px;
  border: 1px dashed #cbd5e1;
  background: #f8fafc;
  color: #334155;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
}

.donate-qr-fallback span {
  font-size: 14px;
  font-weight: 700;
}

.donate-qr-fallback small {
  font-size: 11px;
  color: #64748b;
  line-height: 1.5;
}

.donate-foot {
  margin: 0;
  font-size: 12.5px;
  color: #8b949e;
}

.donate-fade-enter-active,
.donate-fade-leave-active {
  transition: opacity 0.18s ease;
}

.donate-fade-enter-from,
.donate-fade-leave-to {
  opacity: 0;
}
</style>
