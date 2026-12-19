<script setup lang="ts">
import { ref } from 'vue'
import { withBase } from 'vitepress'
import DonateModal from './DonateModal.vue'

const showDonate = ref(false)

interface OpenCourseItem {
  code: string
  tag: string
  date: string
  note?: string
  title: string
  subtitle: string
  highlights: string[]
  url: string
}

const courses: OpenCourseItem[] = [
  {
    code: '00',
    tag: '先导课',
    date: '2026-10-18',
    title: '先导课｜对齐预期与底层框架',
    subtitle: '不教具体按钮，先建立“业务与技术的双语者”认知坐标系。',
    highlights: [
      '拆解 AI 对法律等知识工作的影响，以及文科生如何用自然语言驾驭技术工具',
      '建立模型、算力与数据三要素框架，理解从 Chatbot 向 Agent 迁移的必然性',
      '划定法律实务底线：检索与依据必须回到权威来源独立核验，人始终在环中'
    ],
    url: 'https://meeting.tencent.com/crm/2y3awBaM3d'
  },
  {
    code: '01',
    tag: '第一节',
    date: '2026-10-25',
    title: 'WorkBuddy：让 AI 替你交付',
    subtitle: '看懂不同产品“外衣”之下的共同逻辑，迈出从聊天到执行任务的第一步。',
    highlights: [
      '区分网页 Chatbot、对话工作台与通用 Agent，理解“交付结果”与“聊天问答”的本质差异',
      '实操 WorkBuddy 本地文件读写、任务拆解与项目协作，降低文科律师上手门槛',
      '用真实法律材料对比：给足上下文与方法论，和只说“帮我写一份文书”之间的天壤之别'
    ],
    url: 'https://meeting.tencent.com/crm/Kzge1OGp17'
  },
  {
    code: '02',
    tag: '第二节',
    date: '2026-11-01',
    title: 'Claude Code 与 Harness：从对话到协作',
    subtitle: 'Agent 不等于模型，Agent 是模型与 Harness 共同作用的结果。',
    highlights: [
      '用“输入—计算—输出”拆解 Agent 循环，理解 Harness 如何约束工具、规则、权限与反馈',
      '上手 Claude Code 命令行与桌面形态，掌握工作区、文件引用、权限模式与模型切换',
      '认识 CLAUDE.md、规则文件与项目级配置，把个人习惯与专业边界写进 AI 的默认行为'
    ],
    url: 'https://meeting.tencent.com/crm/KnjeeGRw9a'
  },
  {
    code: '03',
    tag: '第三节',
    date: '2026-11-15',
    title: '上下文工程与 Agent 扩展',
    subtitle: '不是插件装得越多越好，而是让对的信息在对的时候进入模型。',
    highlights: [
      '理解上下文窗口占用、压缩与清理策略，避免带着历史噪音勉强推进复杂任务',
      '厘清 Skill、MCP、Subagent 与 Hooks 的分工：复用方法、连接外部数据、隔离任务与确定性触发',
      '认识 CLI 工具作为 Agent 的可执行手脚，打通网页抓取、Office 文档与本地批量处理'
    ],
    url: 'https://meeting.tencent.com/crm/2qrVjQxZ71'
  },
  {
    code: '04',
    tag: '第四节',
    date: '2026-08-23',
    note: '三期同主题录播替代',
    title: 'Git、脚本与法律工作区建设',
    subtitle: '让 AI 在一个能够留痕、回滚和持续迭代的工程化环境里干活。',
    highlights: [
      '理解本地目录、Git 仓库与远程仓库，掌握提交、差异对比、分支与安全回退',
      '善用私有仓库与 .gitignore，严防凭据、客户隐私及敏感法律材料外泄',
      '区分确定性脚本与大模型推理，将高频规则化动作沉淀为脚本，打造越用越稳的业务工作区'
    ],
    url: 'https://meeting.tencent.com/crm/lJMdmGwb35'
  },
  {
    code: '05',
    tag: '第五节',
    date: '2026-11-29',
    title: '算力篇：Agent 生态全景与模型路由',
    subtitle: '模型不是越贵越好，路由也不是切得越勤越省钱。',
    highlights: [
      '横向梳理 WorkBuddy、Claude Code、Codex 等多 Agent 生态，理解规则与 Skill 的跨宿主复用',
      '对比官方直连、云平台、中转服务与本地 Ollama 部署，权衡能力、延迟、成本与数据不出域',
      '拆解 Token 计费、输入输出价差与缓存命中逻辑，建立理性的模型选型与路由策略'
    ],
    url: 'https://meeting.tencent.com/crm/ldzQpo8080'
  },
  {
    code: '06',
    tag: '第六节',
    date: '2026-12-06',
    title: '数据篇：法律数据管线与知识资产',
    subtitle: '如果 Agent 没有读全、读对材料，再周延的分析也建立在错误地基上。',
    highlights: [
      '按“识别—采集—加工—管理—应用—发布”六步搭建数据管线，告别杂乱的资料收藏夹',
      '应对 PDF、扫描件、表格与音视频的信息损耗，关注格式解析、元数据保留与人工复核',
      '对比 RAG、关键词检索与 Agent 主动检索，将个人与团队知识沉淀为可检索、可迭代的私有资产'
    ],
    url: 'https://meeting.tencent.com/crm/NQmO6ZZV0f'
  }
]
</script>

<template>
  <div class="oc-page">
    <!-- Hero -->
    <section class="oc-hero" aria-labelledby="oc-title">
      <div class="oc-hero__bg" aria-hidden="true"></div>
      <div class="oc-container">
        <p class="oc-eyebrow">
          <span>OPEN SOURCE ARCHIVE · 2026</span>
          <i></i>
          <span>四明山法师 AI 夜校</span>
        </p>
        <h1 id="oc-title" class="oc-title">
          历史课程，<span>全面开源。</span>
        </h1>
        <p class="oc-lead">
          2026 年，四期夜校、167 位同行者圆满收官，常规培训班暂画句号。但四明山的灯还亮着——我们将完整的<strong>先导课 + 6 节主课</strong>腾讯会议录播向所有法律人免费开放，供你随时自学、反复回看。
        </p>

        <div class="oc-stats" aria-label="开源课程概览">
          <div>
            <strong>7 节</strong>
            <span>完整体系录播（1+6）</span>
          </div>
          <div>
            <strong>100% 免费</strong>
            <span>不设付费墙 · 公开自学</span>
          </div>
          <div>
            <strong>2026 第四期</strong>
            <span>主线实录（第四节三期替代）</span>
          </div>
          <div>
            <strong>配套齐全</strong>
            <span>课前指引 + 实用工具集</span>
          </div>
        </div>

        <div class="oc-hero__actions">
          <a class="oc-btn oc-btn--primary" href="#course-list">浏览 7 节开源录播 <span aria-hidden="true">↓</span></a>
          <a class="oc-btn oc-btn--ghost" :href="withBase('/prework/00_课前准备总览')">先看课前环境指引 <span aria-hidden="true">↗</span></a>
          <button type="button" class="oc-btn oc-btn--warm" @click="showDonate = true">为夜校加油 <span aria-hidden="true">♡</span></button>
        </div>
      </div>
    </section>

    <!-- 权限红线须知 -->
    <section class="oc-section oc-section--tight" aria-labelledby="oc-rules-title">
      <div class="oc-container">
        <div class="oc-notice">
          <div class="oc-notice__badge">
            <span>观看前必读</span>
            <small>ACCESS RULES</small>
          </div>
          <div class="oc-notice__body">
            <h2 id="oc-rules-title">腾讯会议录播权限申请规则</h2>
            <p class="oc-notice__intro">
              所有课程均托管于腾讯会议云录制，点击下方对应课程链接后需提交访问申请。为保障讲师与往期学员隐私、维持审核秩序，请严格遵守以下规则：
            </p>
            <ul class="oc-notice__list">
              <li>
                <span class="oc-pill oc-pill--ok">允许</span>
                <div><strong>仅申请「查看权限」</strong>：打开腾讯会议链接后，请只勾选或申请在线查看权限，审核通过后即可在线观看。</div>
              </li>
              <li>
                <span class="oc-pill oc-pill--ban">禁止</span>
                <div><strong>切勿申请「下载」或「编辑」权限</strong>：凡申请下载、编辑或超出查看范围的权限，将直接<strong>静默处理、不予通过</strong>，且不另行通知。</div>
              </li>
              <li>
                <span class="oc-pill oc-pill--info">边界</span>
                <div><strong>业余审核与个人学习</strong>：权限为业余时间人工核验，提交后请耐心等待；开源内容仅供个人学习，请勿录屏二次传播或用于商业用途，亦不提供逐台排障或社群陪跑服务。</div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- 自学 3 步路径 -->
    <section class="oc-section oc-section--tight" aria-labelledby="oc-path-title">
      <div class="oc-container">
        <header class="oc-heading">
          <p class="oc-section-eyebrow"><span>01</span>推荐自学路径</p>
          <h2 id="oc-path-title">边装、边看、边做，才算真正上手</h2>
        </header>
        <div class="oc-path-grid">
          <a class="oc-path-card" :href="withBase('/prework/00_课前准备总览')">
            <span class="oc-path-card__step">STEP 01</span>
            <h3>先配好本地工具环境</h3>
            <p>按课前准备总览装好 WorkBuddy 与 Claude Code，准备好国内与国际模型账号，避免听课时“只看不动手”。</p>
            <span class="oc-path-card__link">前往课前指引 ↗</span>
          </a>
          <a class="oc-path-card" href="#course-list">
            <span class="oc-path-card__step">STEP 02</span>
            <h3>按顺序观看 7 节录播</h3>
            <p>从先导课建立认知框架，经 WorkBuddy、Claude Code、上下文工程、Git 工作区，一路打通算力路由与数据管线。</p>
            <span class="oc-path-card__link">直达下方课程列表 ↓</span>
          </a>
          <a class="oc-path-card" :href="withBase('/tools/00_实用工具总览')">
            <span class="oc-path-card__step">STEP 03</span>
            <h3>搭配站内工具箱练习</h3>
            <p>用速查表、命令打字练习、法律 Agent 结构仪表盘与上下文纸带，把课上的概念落到真实的法律业务任务里。</p>
            <span class="oc-path-card__link">打开实用工具集 ↗</span>
          </a>
        </div>
      </div>
    </section>

    <!-- 7 节课程录播列表 -->
    <section id="course-list" class="oc-section" aria-labelledby="oc-list-title">
      <div class="oc-container">
        <header class="oc-heading">
          <p class="oc-section-eyebrow"><span>02</span>开源录播清单</p>
          <h2 id="oc-list-title">先导课 + 6 节主课（全套 7 讲）</h2>
          <p class="oc-heading__sub">
            以 2026 年第四期最新完整课程为主线；第四节因当期录制原因，采用第三期同主题高清录播替代，知识脉络完整衔接。
          </p>
        </header>

        <div class="oc-course-grid">
          <article v-for="item in courses" :key="item.code" class="oc-course-card">
            <div class="oc-course-card__head">
              <div class="oc-course-card__meta">
                <span class="oc-course-card__code">{{ item.code }}</span>
                <span class="oc-course-card__tag">{{ item.tag }}</span>
                <span class="oc-course-card__date">{{ item.date }}</span>
                <span v-if="item.note" class="oc-course-card__note">{{ item.note }}</span>
              </div>
              <a
                class="oc-watch-btn"
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>申请查看录播</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            <h3 class="oc-course-card__title">{{ item.title }}</h3>
            <p class="oc-course-card__sub">{{ item.subtitle }}</p>

            <ul class="oc-course-card__points">
              <li v-for="(pt, idx) in item.highlights" :key="idx">{{ pt }}</li>
            </ul>

            <div class="oc-course-card__foot">
              <span class="oc-course-card__url">{{ item.url }}</span>
              <span class="oc-course-card__tip">仅申请查看权限 · 勿申请下载/编辑</span>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 轻量化为夜校加油收束条 -->
    <section class="oc-section oc-section--tight" aria-label="为夜校加油">
      <div class="oc-container">
        <div class="oc-donate-bar">
          <div class="oc-donate-bar__text">
            <strong>课程免费开源，不设付费墙。</strong>
            <span>如果这些录播对你有所启发，欢迎扫码为夜校加油，支持官网与开源资料持续维护。</span>
          </div>
          <button type="button" class="oc-btn oc-btn--warm" @click="showDonate = true">
            为夜校加油 <span aria-hidden="true">♡</span>
          </button>
        </div>
      </div>
    </section>

    <!-- 底部衔接：2026 记忆墙与往期参考 -->
    <section class="oc-section oc-section--foot" aria-label="延伸入口">
      <div class="oc-container">
        <div class="oc-footer-links">
          <a class="oc-link-tile" :href="withBase('/finale/wall')">
            <span>2026 年度收官</span>
            <strong>点亮四明山夜灯记忆墙 ✦</strong>
            <p>看看 167 位一至四期同行者留下的真实寄语与故事切片。</p>
          </a>
          <a class="oc-link-tile" :href="withBase('/prework/00_课前准备总览')">
            <span>自学第一步</span>
            <strong>课前准备总览 ↗</strong>
            <p>按 3 步指引装好 WorkBuddy 与 Claude Code，边看录播边动手实操。</p>
          </a>
        </div>
      </div>
    </section>

    <ClientOnly>
      <DonateModal :open="showDonate" @close="showDonate = false" />
    </ClientOnly>
  </div>
</template>

<style scoped>
.oc-page {
  --oc-bg: #010409;
  --oc-surface: #0d1117;
  --oc-surface-2: #121822;
  --oc-border: #21262d;
  --oc-blue: #79c0ff;
  --oc-teal: #2dd4bf;
  --oc-purple: #a371f7;
  --oc-amber: #f2cc60;
  --oc-red: #ff7b72;
  --oc-text: #e6edf3;
  --oc-muted: #8b949e;
  background: var(--oc-bg);
  color: var(--oc-text);
  min-height: 100vh;
  padding-bottom: 64px;
  font-size: 16px;
  line-height: 1.75;
}

.oc-page a {
  text-decoration: none;
}

.oc-container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 28px;
}

/* Hero */
.oc-hero {
  position: relative;
  overflow: hidden;
  padding: 88px 0 64px;
  border-bottom: 1px solid var(--oc-border);
}

.oc-hero__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 45% 45% at 22% 20%, rgba(45, 212, 191, 0.12), transparent 72%),
    radial-gradient(ellipse 40% 45% at 78% 28%, rgba(121, 192, 255, 0.14), transparent 70%),
    radial-gradient(ellipse 30% 35% at 60% 80%, rgba(163, 113, 247, 0.1), transparent 70%);
}

.oc-hero__bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(139, 148, 158, 0.22) 0.75px, transparent 0.75px);
  background-size: 28px 28px;
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.7), transparent 92%);
}

.oc-hero .oc-container {
  position: relative;
  z-index: 1;
}

.oc-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 22px;
  padding: 6px 14px;
  border: 1px solid rgba(45, 212, 191, 0.28);
  border-radius: 999px;
  background: rgba(45, 212, 191, 0.08);
  color: var(--oc-teal);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.oc-eyebrow i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--oc-teal);
}

.oc-title {
  margin: 0;
  font-size: clamp(38px, 6vw, 66px);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.035em;
  color: #f0f6fc;
}

.oc-title span {
  background: linear-gradient(92deg, #79c0ff 0%, #2dd4bf 55%, #a371f7 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.oc-lead {
  max-width: 760px;
  margin: 22px 0 0;
  font-size: 18px;
  line-height: 1.85;
  color: #b1bac4;
}

.oc-lead strong {
  color: #f0f6fc;
  font-weight: 650;
}

.oc-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 36px;
}

.oc-stats > div {
  padding: 16px 18px;
  border: 1px solid var(--oc-border);
  border-radius: 12px;
  background: rgba(13, 17, 23, 0.78);
  backdrop-filter: blur(8px);
}

.oc-stats strong {
  display: block;
  font-size: 20px;
  font-weight: 750;
  color: #f0f6fc;
  line-height: 1.3;
}

.oc-stats span {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  color: var(--oc-muted);
}

.oc-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}

.oc-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 650;
  cursor: pointer;
  font-family: inherit;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.oc-btn:hover {
  transform: translateY(-1px);
}

.oc-btn--primary {
  background: linear-gradient(135deg, #2dd4bf, #58a6ff);
  color: #041016;
  box-shadow: 0 8px 26px rgba(45, 212, 191, 0.22);
}

.oc-btn--ghost {
  border: 1px solid #30363d;
  background: rgba(22, 27, 34, 0.72);
  color: #e6edf3;
}

.oc-btn--ghost:hover {
  border-color: var(--oc-blue);
  color: #ffffff;
}

.oc-btn--warm {
  border: 1px solid rgba(242, 204, 96, 0.36);
  background: rgba(242, 204, 96, 0.08);
  color: var(--oc-amber);
}

.oc-btn--warm:hover {
  border-color: rgba(242, 204, 96, 0.7);
  background: rgba(242, 204, 96, 0.14);
}

/* Sections */
.oc-section {
  padding: 56px 0 0;
}

.oc-section--tight {
  padding: 40px 0 0;
}

.oc-heading {
  margin-bottom: 28px;
}

.oc-section-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 10px;
  color: var(--oc-blue);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.oc-section-eyebrow span {
  font-family: var(--vp-font-family-mono);
  color: var(--oc-teal);
}

.oc-heading h2 {
  margin: 0;
  font-size: clamp(26px, 3.6vw, 36px);
  font-weight: 780;
  line-height: 1.25;
  color: #f0f6fc;
  letter-spacing: -0.02em;
}

.oc-heading__sub {
  max-width: 740px;
  margin: 10px 0 0;
  color: var(--oc-muted);
  font-size: 15px;
}

/* Notice */
.oc-notice {
  display: grid;
  grid-template-columns: 156px minmax(0, 1fr);
  border: 1px solid rgba(255, 123, 114, 0.32);
  border-left: 4px solid var(--oc-red);
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(255, 123, 114, 0.08), rgba(13, 17, 23, 0.92) 42%);
  overflow: hidden;
}

.oc-notice__badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px 16px;
  border-right: 1px solid rgba(255, 123, 114, 0.2);
  text-align: center;
}

.oc-notice__badge span {
  color: var(--oc-red);
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.oc-notice__badge small {
  color: rgba(255, 123, 114, 0.72);
  font-size: 10px;
  letter-spacing: 0.14em;
  font-family: var(--vp-font-family-mono);
}

.oc-notice__body {
  padding: 24px 28px;
}

.oc-notice__body h2 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 750;
  color: #f0f6fc;
}

.oc-notice__intro {
  margin: 0 0 18px;
  color: #b1bac4;
  font-size: 14.5px;
}

.oc-notice__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
}

.oc-notice__list li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 14.5px;
  color: #c9d1d9;
  line-height: 1.7;
}

.oc-notice__list strong {
  color: #ffffff;
}

.oc-pill {
  flex: 0 0 auto;
  margin-top: 3px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.5;
}

.oc-pill--ok {
  background: rgba(45, 212, 191, 0.15);
  color: var(--oc-teal);
  border: 1px solid rgba(45, 212, 191, 0.35);
}

.oc-pill--ban {
  background: rgba(255, 123, 114, 0.16);
  color: var(--oc-red);
  border: 1px solid rgba(255, 123, 114, 0.4);
}

.oc-pill--info {
  background: rgba(121, 192, 255, 0.14);
  color: var(--oc-blue);
  border: 1px solid rgba(121, 192, 255, 0.32);
}

/* Path grid */
.oc-path-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.oc-path-card {
  display: flex;
  flex-direction: column;
  padding: 22px 22px 20px;
  border: 1px solid var(--oc-border);
  border-radius: 14px;
  background: var(--oc-surface);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.oc-path-card:hover {
  border-color: rgba(121, 192, 255, 0.5);
  transform: translateY(-2px);
}

.oc-path-card__step {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--oc-teal);
  letter-spacing: 0.1em;
}

.oc-path-card h3 {
  margin: 10px 0 8px;
  font-size: 18px;
  font-weight: 720;
  color: #f0f6fc;
}

.oc-path-card p {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--oc-muted);
  line-height: 1.7;
  flex: 1;
}

.oc-path-card__link {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--oc-blue);
}

/* Course cards */
.oc-course-grid {
  display: grid;
  gap: 18px;
}

.oc-course-card {
  padding: 26px 28px 22px;
  border: 1px solid var(--oc-border);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(18, 24, 34, 0.92), rgba(13, 17, 23, 0.96));
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.oc-course-card:hover {
  border-color: rgba(121, 192, 255, 0.45);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}

.oc-course-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.oc-course-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.oc-course-card__code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 26px;
  border-radius: 7px;
  background: rgba(121, 192, 255, 0.14);
  border: 1px solid rgba(121, 192, 255, 0.3);
  color: var(--oc-blue);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-weight: 750;
}

.oc-course-card__tag {
  font-size: 13px;
  font-weight: 700;
  color: var(--oc-teal);
}

.oc-course-card__date {
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--oc-muted);
}

.oc-course-card__note {
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(242, 204, 96, 0.12);
  border: 1px solid rgba(242, 204, 96, 0.34);
  color: var(--oc-amber);
  font-size: 12px;
  font-weight: 650;
}

.oc-watch-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 18px;
  border-radius: 9px;
  background: rgba(45, 212, 191, 0.14);
  border: 1px solid rgba(45, 212, 191, 0.42);
  color: #5eead4;
  font-size: 14px;
  font-weight: 680;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.oc-watch-btn:hover {
  background: var(--oc-teal);
  color: #031215;
  transform: translateY(-1px);
}

.oc-course-card__title {
  margin: 14px 0 6px;
  font-size: 22px;
  font-weight: 750;
  color: #f0f6fc;
  line-height: 1.35;
}

.oc-course-card__sub {
  margin: 0 0 14px;
  color: #9fb0c3;
  font-size: 15px;
}

.oc-course-card__points {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 6px;
  color: #c9d1d9;
  font-size: 14.5px;
}

.oc-course-card__points li::marker {
  color: var(--oc-blue);
}

.oc-course-card__foot {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed rgba(139, 148, 158, 0.22);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12.5px;
}

.oc-course-card__url {
  font-family: var(--vp-font-family-mono);
  color: var(--oc-muted);
  word-break: break-all;
}

.oc-course-card__tip {
  color: rgba(255, 123, 114, 0.88);
  font-weight: 600;
}

/* Donate bar */
.oc-donate-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 20px 26px;
  border-radius: 14px;
  border: 1px solid rgba(242, 204, 96, 0.28);
  background: linear-gradient(90deg, rgba(242, 204, 96, 0.08), rgba(13, 17, 23, 0.92) 55%);
}

.oc-donate-bar__text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
  font-size: 14.5px;
  color: #b8c2cc;
}

.oc-donate-bar__text strong {
  color: #f0f6fc;
  font-size: 15.5px;
}

/* Footer tiles */
.oc-section--foot {
  padding-top: 40px;
}

.oc-footer-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.oc-link-tile {
  display: block;
  padding: 22px 24px;
  border-radius: 14px;
  border: 1px solid var(--oc-border);
  background: var(--oc-surface);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.oc-link-tile:hover {
  border-color: rgba(121, 192, 255, 0.5);
  transform: translateY(-2px);
}

.oc-link-tile span {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--oc-teal);
  letter-spacing: 0.08em;
}

.oc-link-tile strong {
  display: block;
  margin: 6px 0;
  font-size: 18px;
  color: #f0f6fc;
}

.oc-link-tile p {
  margin: 0;
  font-size: 14px;
  color: var(--oc-muted);
}

@media (max-width: 900px) {
  .oc-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .oc-notice {
    grid-template-columns: 1fr;
  }
  .oc-notice__badge {
    border-right: 0;
    border-bottom: 1px solid rgba(255, 123, 114, 0.2);
    flex-direction: row;
    justify-content: space-between;
    padding: 14px 22px;
  }
  .oc-path-grid,
  .oc-footer-links {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .oc-container {
    padding: 0 18px;
  }
  .oc-hero {
    padding: 56px 0 44px;
  }
  .oc-course-card {
    padding: 20px 18px;
  }
  .oc-donate-bar {
    padding: 18px 18px;
  }
}
</style>
