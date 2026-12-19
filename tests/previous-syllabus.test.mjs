import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = path.join(projectRoot, 'docs', '.vitepress', 'dist')

test('首页显示收官停招状态与开源课程醒目标签，且开源课程专题页包含 7 节录播与为夜校加油入口', () => {
  const build = spawnSync('npm', ['run', 'docs:build'], {
    cwd: projectRoot,
    encoding: 'utf8'
  })

  assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`)

  const openCoursePath = path.join(distRoot, 'courses', '00_开源课程.html')
  const syllabusPath = path.join(distRoot, 'courses', '00_上期课程大纲.html')
  assert.ok(existsSync(openCoursePath), '应构建开源课程专题页')
  assert.ok(existsSync(syllabusPath), '应保留上期课程大纲历史页面以兼容旧链接')

  const homeHtml = readFileSync(path.join(distRoot, 'index.html'), 'utf8')
  const openCourseHtml = readFileSync(openCoursePath, 'utf8')
  const syllabusHtml = readFileSync(syllabusPath, 'utf8')

  // 首页断言
  assert.match(homeHtml, /2026 四期收官 · 暂停常规招生/)
  assert.match(homeHtml, /课程开源/)
  assert.match(homeHtml, /2026 记忆墙/)
  assert.match(homeHtml, /为夜校加油/)
  assert.doesNotMatch(homeHtml, /看看合不合适|第四期报名进行中|xeikezlmp0\.feishu\.cn\/share\/base\/form/)

  // 开源课程专题页断言：规则 + 7 条腾讯会议录播地址 + 捐资助学
  assert.match(openCourseHtml, /仅申请「查看权限」/)
  assert.match(openCourseHtml, /静默处理、不予通过/)
  assert.match(openCourseHtml, /为夜校加油/)
  const expectedUrls = [
    'https://meeting.tencent.com/crm/2y3awBaM3d',
    'https://meeting.tencent.com/crm/Kzge1OGp17',
    'https://meeting.tencent.com/crm/KnjeeGRw9a',
    'https://meeting.tencent.com/crm/2qrVjQxZ71',
    'https://meeting.tencent.com/crm/lJMdmGwb35',
    'https://meeting.tencent.com/crm/ldzQpo8080',
    'https://meeting.tencent.com/crm/NQmO6ZZV0f'
  ]
  for (const url of expectedUrls) {
    assert.ok(openCourseHtml.includes(url), `开源课程专题页应包含录播链接 ${url}`)
  }

  // 历史大纲页兼容断言
  assert.match(syllabusHtml, /第四期报名已截止/)
  assert.doesNotMatch(syllabusHtml, /xeikezlmp0\.feishu\.cn\/share\/base\/form/)
})
