// 四明山法师 AI 夜校 · 统一 API Worker
// 1. 访问计数: GET /api/counter (KV: COUNTER)
// 2. 2026 记忆墙: GET/POST /api/stories, PATCH /api/stories/:id, GET /api/stories/export (KV: STORIES)

const IP_TTL = 30 * 24 * 60 * 60 // 30 天
const VALID_COHORTS = ['第一期', '第二期', '第三期', '第四期', '嘉宾与好友']

function isAllowedOrigin(origin) {
  if (!origin) return false
  if (
    origin === 'https://legalagi.cn' ||
    origin === 'https://www.legalagi.cn' ||
    origin === 'https://cslawyer1985.github.io'
  ) {
    return true
  }
  return /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)
}

function corsHeaders(origin) {
  const allow = isAllowedOrigin(origin) ? origin : 'https://legalagi.cn'
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function jsonResponse(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headers,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function sha256(text) {
  const data = new TextEncoder().encode(text)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function isAdmin(request, env, url) {
  const expected = (env.ADMIN_TOKEN || '').trim()
  if (!expected) return false
  const provided = (
    request.headers.get('X-Admin-Token') ||
    url.searchParams.get('token') ||
    ''
  ).trim()
  if (!provided || provided.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i)
  }
  return diff === 0
}

async function loadAllStories(env) {
  const raw = await env.STORIES.get('stories:all')
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function saveAllStories(env, list) {
  await env.STORIES.put('stories:all', JSON.stringify(list))
}

function formatBeijingTime(ts) {
  const d = new Date(ts + 8 * 3600 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

function buildMarkdownExport(items) {
  const visible = items.filter((it) => !it.hidden)
  const lines = [
    '# 四明山法师 AI 夜校 · 2026 记忆墙导出',
    '',
    `> 导出时间：${formatBeijingTime(Date.now())}（北京时间）｜有效记录：${visible.length} 条`,
    '',
  ]

  for (const cohort of VALID_COHORTS) {
    const group = visible.filter((it) => it.cohort === cohort)
    if (!group.length) continue
    lines.push(`## ${cohort}（${group.length} 条）`, '')
    for (const it of group) {
      const tag = it.allowPublic ? '已授权公开引用' : '仅内部留存'
      const pin = it.pinned ? '｜精选置顶' : ''
      const author = it.anonymous ? '匿名同行者' : it.name
      lines.push(`### #${it.seq} ${author}（${tag}${pin}）`)
      lines.push(`- **时间**：${formatBeijingTime(it.createdAt)}`)
      lines.push(`- **一句话寄语**：${it.wish}`)
      if (it.story) {
        lines.push(`- **与夜校的故事**：\n\n  ${it.story.replace(/\n/g, '\n  ')}`)
      }
      lines.push('')
    }
  }
  return lines.join('\n')
}

async function handleCounter(request, env, headers) {
  let pv = parseInt(await env.COUNTER.get('pv'), 10)
  let uv = parseInt(await env.COUNTER.get('uv'), 10)
  if (!Number.isFinite(pv)) pv = 0
  if (!Number.isFinite(uv)) uv = 0

  pv += 1
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  const ipKey = 'ip:' + (await sha256(ip))
  const seen = await env.COUNTER.get(ipKey)
  if (!seen) {
    uv += 1
    await env.COUNTER.put(ipKey, '1', { expirationTtl: IP_TTL })
    await env.COUNTER.put('uv', String(uv))
  }
  await env.COUNTER.put('pv', String(pv))
  return jsonResponse({ pv, uv }, headers)
}

async function handleGetStories(request, env, url, headers) {
  const admin = isAdmin(request, env, url)
  const includeHidden = admin && url.searchParams.get('includeHidden') === '1'
  const since = parseInt(url.searchParams.get('since') || '0', 10) || 0

  const all = await loadAllStories(env)
  const visibleAll = all.filter((it) => !it.hidden)
  const cohortCounts = {}
  for (const c of VALID_COHORTS) cohortCounts[c] = 0
  for (const it of visibleAll) {
    if (cohortCounts[it.cohort] !== undefined) cohortCounts[it.cohort] += 1
  }

  let list = includeHidden ? all : visibleAll
  if (since > 0) {
    list = list.filter((it) => it.createdAt > since)
  }

  list = [...list].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
    return b.createdAt - a.createdAt
  })

  return jsonResponse(
    {
      total: visibleAll.length,
      cohorts: cohortCounts,
      items: list,
      serverTime: Date.now(),
    },
    headers
  )
}

async function handlePostStory(request, env, headers) {
  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: '请求格式错误' }, headers, 400)
  }

  const cohort = String(body.cohort || '').trim()
  const wish = String(body.wish || '').trim()
  const story = String(body.story || '').trim()
  const anonymous = Boolean(body.anonymous)
  const rawName = String(body.name || '').trim()
  const name = anonymous || !rawName ? '匿名同行者' : rawName.slice(0, 32)
  const allowPublic = body.allowPublic !== false

  if (!VALID_COHORTS.includes(cohort)) {
    return jsonResponse({ error: '请选择有效的期次或身份' }, headers, 400)
  }
  if (wish.length < 2 || wish.length > 200) {
    return jsonResponse({ error: '一句话寄语需在 2 到 200 字之间' }, headers, 400)
  }
  if (story.length > 3000) {
    return jsonResponse({ error: '故事内容请控制在 3000 字以内' }, headers, 400)
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'local'
  const rlKey = 'rl:' + (await sha256(ip))
  const rlCount = parseInt((await env.STORIES.get(rlKey)) || '0', 10)
  if (rlCount >= 5) {
    return jsonResponse({ error: '提交太快了，请稍等一分钟再试' }, headers, 429)
  }
  await env.STORIES.put(rlKey, String(rlCount + 1), { expirationTtl: 60 })

  const all = await loadAllStories(env)
  const nextSeq = (all.reduce((max, it) => Math.max(max, Number(it.seq) || 0), 0) || 0) + 1
  const now = Date.now()
  const rand = Math.random().toString(36).slice(2, 6)
  const item = {
    id: `st_${now}_${rand}`,
    seq: nextSeq,
    name,
    anonymous: anonymous || !rawName,
    cohort,
    wish,
    story,
    allowPublic,
    pinned: false,
    hidden: false,
    createdAt: now,
  }

  await env.STORIES.put(`story:${item.id}`, JSON.stringify(item))
  all.push(item)
  await saveAllStories(env, all)

  return jsonResponse({ ok: true, item }, headers, 201)
}

async function handlePatchStory(request, env, url, id, headers) {
  if (!isAdmin(request, env, url)) {
    return jsonResponse({ error: 'Unauthorized' }, headers, 401)
  }
  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, headers, 400)
  }

  const all = await loadAllStories(env)
  const idx = all.findIndex((it) => it.id === id)
  if (idx === -1) {
    return jsonResponse({ error: 'Not Found' }, headers, 404)
  }

  if (typeof body.hidden === 'boolean') all[idx].hidden = body.hidden
  if (typeof body.pinned === 'boolean') all[idx].pinned = body.pinned
  all[idx].updatedAt = Date.now()

  await env.STORIES.put(`story:${id}`, JSON.stringify(all[idx]))
  await saveAllStories(env, all)

  return jsonResponse({ ok: true, item: all[idx] }, headers)
}

async function handleExportStories(request, env, url, headers) {
  if (!isAdmin(request, env, url)) {
    return jsonResponse({ error: 'Unauthorized' }, headers, 401)
  }
  const all = await loadAllStories(env)
  const format = (url.searchParams.get('format') || 'md').toLowerCase()
  if (format === 'json') {
    return jsonResponse({ exportedAt: Date.now(), count: all.length, items: all }, headers)
  }
  const md = buildMarkdownExport(all)
  return new Response(md, {
    status: 200,
    headers: {
      ...headers,
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': 'attachment; filename="siming-2026-stories.md"',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin') || ''
    const headers = corsHeaders(origin)
    const path = url.pathname

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers })
    }

    if (request.method === 'GET' && (path === '/' || path === '/api/counter')) {
      return handleCounter(request, env, headers)
    }

    if (path === '/api/stories') {
      if (request.method === 'GET') return handleGetStories(request, env, url, headers)
      if (request.method === 'POST') return handlePostStory(request, env, headers)
    }

    if (path === '/api/stories/export' && request.method === 'GET') {
      return handleExportStories(request, env, url, headers)
    }

    if (path.startsWith('/api/stories/') && request.method === 'PATCH') {
      const id = decodeURIComponent(path.slice('/api/stories/'.length))
      if (id) return handlePatchStory(request, env, url, id, headers)
    }

    return new Response('Not Found', { status: 404, headers })
  },
}
