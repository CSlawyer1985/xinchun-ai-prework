<script setup lang="ts">
import { ref } from 'vue'
import { withBase } from 'vitepress'
import MotionWordmark from './MotionWordmark.vue'
import StudentVoices from './StudentVoices.vue'
import StudentShowcase from './StudentShowcase.vue'
import AnthemCard from './AnthemCard.vue'
import EcosystemNav from './EcosystemNav.vue'
import DonateModal from './DonateModal.vue'

const showDonate = ref(false)

const steps = [
  { n: '01', tool: 'WorkBuddy', title: '第 1 步：WorkBuddy 工作台', duration: '30–45 分钟', text: '从官方入口下载安装 WorkBuddy，完成微信扫码登录，并跑通第一个小任务，约 30 - 45 分钟。', link: '/prework/01_WorkBuddy_安装与配置指南', icon: 'M6 7h12v12H6z M9 7V4h6v3 M9 11h6 M9 15h4' },
  { n: '02', tool: 'Claude Code', title: '第 2 步：Claude Code 全套环境', duration: '45–75 分钟', text: '使用官方原生安装器完成 Claude Code 安装、登录与本地文件任务验证，约 45 - 75 分钟。', link: '/prework/02_Claude_Code_安装与配置指南', icon: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16' },
  { n: '03', tool: 'Checklist / FAQ', title: '第 3 步：环境验证 + FAQ', duration: '约 10 分钟', text: '最后跑一遍环境验证清单；如果卡住，再查 FAQ 或截图到群里求助，约 10 分钟。', link: '/prework/03_环境验证清单', icon: 'M9 6h11 M9 12h11 M9 18h11 M3 5l1 1 2-2 M3 11l1 1 2-2 M3 17l1 1 2-2' }
]
</script>

<template>
  <div class="night-home">
    <section class="nh-hero" aria-labelledby="night-school-title">
      <div class="nh-hero-atmosphere" aria-hidden="true">
        <div class="nh-grid"></div>
        <div class="nh-track nh-track-a"><i></i><b></b></div>
        <div class="nh-track nh-track-b"><i></i><b></b></div>
        <div class="nh-track nh-track-c"><i></i><b></b></div>
        <div class="nh-track nh-track-d"><i></i><b></b></div>
      </div>
      <div class="nh-hero-content">
        <a class="nh-chip nh-chip--opensource" :href="withBase('/courses/00_开源课程')">
          <span></span>
          <em class="nh-chip-badge">课程开源</em>
          历史课程全面免费开放 · 7 节完整录播
          <span aria-hidden="true">→</span>
        </a>
        <h1 id="night-school-title" class="nh-sr-only">四明山法师 AI 夜校</h1>
        <MotionWordmark />
        <h2 class="nh-hero-title">培养业务与技术的<span>双语者。</span></h2>
        <p class="nh-hero-tagline">法律人AI实操夜校——培养业务与技术的双语者。<br>一个寻找快乐、制造正向飞轮的地方。</p>
        <div class="nh-actions">
          <a class="nh-button nh-button-primary" :href="withBase('/courses/00_开源课程')">进入开源课程 <span aria-hidden="true">→</span></a>
          <a class="nh-button" :href="withBase('/finale/wall')">2026 记忆墙 ✦</a>
          <button type="button" class="nh-button nh-button-donate" @click="showDonate = true">为夜校加油 ♡</button>
          <span class="nh-registration"><i></i>2026 四期收官 · 暂停常规招生</span>
        </div>
      </div>
      <div class="nh-hero-foot">
        <span>核心入口</span>
        <a :href="withBase('/courses/00_开源课程')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z M10 9l5 3-5 3z" /></svg>开源课程录播</a>
        <a :href="withBase('/prework/00_课前准备总览')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12v12H6z M9 7V4h6v3" /></svg>课前准备总览</a>
        <button type="button" class="nh-foot-btn" @click="showDonate = true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z" /></svg>为夜校加油 <small>赞赏</small></button>
      </div>
    </section>

    <section class="nh-section nh-preparation" id="preparation" aria-labelledby="preparation-title">
      <header class="nh-section-heading">
        <div><p class="nh-eyebrow"><span>01</span>课前准备</p><h2 id="preparation-title">3 步完成<br><span>课前准备。</span></h2></div>
        <a class="nh-text-link" :href="withBase('/prework/00_课前准备总览')">先看准备总览 <span aria-hidden="true">↗</span></a>
      </header>
      <div class="nh-step-grid">
        <a v-for="step in steps" :key="step.n" class="nh-step" :href="withBase(step.link)">
          <div class="nh-step-top"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="step.icon" /></svg><span>{{ step.n }} / 03</span></div>
          <div class="nh-step-preview" aria-hidden="true"><span>{{ step.tool }}</span><div class="nh-code-line"></div><div class="nh-code-line"></div><div class="nh-code-line"></div><span class="nh-terminal-cursor">_</span></div>
          <div class="nh-step-copy"><p class="nh-step-duration">{{ step.duration }}</p><h3>{{ step.title }}</h3><p>{{ step.text }}</p><span class="nh-step-arrow" aria-hidden="true">↗</span></div>
        </a>
      </div>
      <div class="nh-facts">
        <article><p>开源课程</p><h3>先导课 + 6 节主课完整录播</h3><p>免费开源自学，按课前指引配好环境后，点击申请查看权限即可边看边练。</p></article>
        <article><p>至少准备</p><h3>2 类模型账号</h3><p>1 个国内可直连，1 个国际模型备用。</p></article>
        <article><p>核心入口</p><h3>3 条工具线</h3><p>WorkBuddy、Claude Code，以及 ChatGPT / Codex 可选入口。</p></article>
      </div>
    </section>

    <section class="nh-section nh-voices-section" aria-label="学员心声">
      <p class="nh-eyebrow"><span>02</span>学员心声</p>
      <StudentVoices />
    </section>

    <section class="nh-section nh-alumni-section" aria-labelledby="alumni-title">
      <header class="nh-section-heading"><div><p class="nh-eyebrow"><span>03</span>往期学员</p><h2 id="alumni-title">业务与技术，<br><span>与同行者一起。</span></h2></div><a class="nh-text-link" :href="withBase('/students/00_往期学员名录')">往期学员名录 <span aria-hidden="true">↗</span></a></header>
      <StudentShowcase />
    </section>

    <section class="nh-section nh-anthem-section" aria-label="夜校校歌">
      <p class="nh-eyebrow"><span>04</span>校歌</p>
      <AnthemCard />
    </section>

    <section class="nh-section nh-ecosystem-section" aria-label="法律AI作品">
      <p class="nh-eyebrow"><span>05</span>法律AI作品</p>
      <EcosystemNav :show-slogan="false" />
    </section>

    <ClientOnly>
      <DonateModal :open="showDonate" @close="showDonate = false" />
    </ClientOnly>
  </div>
</template>
