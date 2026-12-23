'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from '@/app/components/Toast'
import { createWorkflow, updateWorkflow, deleteWorkflowAction } from './actions'

type StepItem = {
  title: string
  desc: string
  tool_id: number | null
  tool_name: string
  prompt_sample: string
  tips: string
  output: string
}

export default function WorkflowsClient({
  initialWorkflows,
  allTools,
  allCourses,
  allPrompts,
  allProjects,
}: {
  initialWorkflows: any[]
  allTools: any[]
  allCourses: any[]
  allPrompts: any[]
  allProjects: any[]
}) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [deliverable, setDeliverable] = useState('')
  const [difficulty, setDifficulty] = useState('入门')
  const [estimatedTime, setEstimatedTime] = useState('')
  const [coverIcon, setCoverIcon] = useState('🎬')
  const [tagsText, setTagsText] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [steps, setSteps] = useState<StepItem[]>([])
  const [courseIds, setCourseIds] = useState<number[]>([])
  const [promptIds, setPromptIds] = useState<number[]>([])
  const [projectIds, setProjectIds] = useState<number[]>([])

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-void)',
    color: 'white',
  }

  const hintStyle: React.CSSProperties = {
    fontSize: '11px',
    color: 'var(--text-dim)',
    marginTop: '4px',
    marginBottom: '12px',
    lineHeight: 1.4,
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-primary)',
    marginBottom: '6px',
  }

  const reqMark = <span style={{ color: '#ff4444', marginLeft: 4 }}>*</span>

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setSummary('')
    setDeliverable('')
    setDifficulty('入门')
    setEstimatedTime('')
    setCoverIcon('🎬')
    setTagsText('')
    setSortOrder('0')
    setStatus('draft')
    setSteps([])
    setCourseIds([])
    setPromptIds([])
    setProjectIds([])
    formRef.current?.reset()
  }

  const handleEdit = (wf: any) => {
    setEditingId(wf.id)
    setTitle(wf.title || '')
    setSummary(wf.summary || '')
    setDeliverable(wf.deliverable || '')
    setDifficulty(wf.difficulty || '入门')
    setEstimatedTime(wf.estimated_time || '')
    setCoverIcon(wf.cover_icon || '🎬')
    setTagsText(Array.isArray(wf.tags) ? wf.tags.join(', ') : '')
    setSortOrder(String(wf.sort_order ?? 0))
    setStatus(wf.status === 'published' ? 'published' : 'draft')
    setSteps(Array.isArray(wf.steps) ? wf.steps : [])
    setCourseIds(Array.isArray(wf.course_ids) ? wf.course_ids.map(Number) : [])
    setPromptIds(Array.isArray(wf.prompt_ids) ? wf.prompt_ids.map(Number) : [])
    setProjectIds(Array.isArray(wf.project_ids) ? wf.project_ids.map(Number) : [])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ===== 步骤操作 =====
  const addStep = () => {
    setSteps(prev => [
      ...prev,
      {
        title: '',
        desc: '',
        tool_id: null,
        tool_name: '',
        prompt_sample: '',
        tips: '',
        output: '',
      },
    ])
  }

  const updateStep = (idx: number, patch: Partial<StepItem>) => {
    setSteps(prev => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  const removeStep = (idx: number) => {
    setSteps(prev => prev.filter((_, i) => i !== idx))
  }

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= steps.length) return
    setSteps(prev => {
      const arr = [...prev]
      const tmp = arr[idx]
      arr[idx] = arr[target]
      arr[target] = tmp
      return arr
    })
  }

  const toggleId = (list: number[], id: number, setter: (v: number[]) => void) => {
    if (list.includes(id)) setter(list.filter(x => x !== id))
    else setter([...list, id])
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.warning('请填写工作流标题')
      return
    }

    setSaving(true)

    const fd = new FormData(e.currentTarget)
    fd.set('title', title.trim())
    fd.set('summary', summary.trim())
    fd.set('deliverable', deliverable.trim())
    fd.set('difficulty', difficulty.trim() || '入门')
    fd.set('estimated_time', estimatedTime.trim())
    fd.set('cover_icon', coverIcon.trim() || '🎬')
    fd.set('tags', tagsText)
    fd.set('sort_order', sortOrder || '0')
    fd.set('status', status)
    fd.set('steps', JSON.stringify(steps))
    fd.set('course_ids', courseIds.join(','))
    fd.set('prompt_ids', promptIds.join(','))
    fd.set('project_ids', projectIds.join(','))

    try {
      const res = editingId
        ? await updateWorkflow(editingId, fd)
        : await createWorkflow(fd)

      if (res.success) {
        toast.success(editingId ? '工作流已更新' : '工作流已创建')
        resetForm()
        router.refresh()
      } else {
        toast.error(res.error || '保存失败')
      }
    } catch (err: any) {
      toast.error(err?.message || '请求异常')
    }

    setSaving(false)
  }

  const statusLabel = (s: string) => (s === 'published' ? '已发布' : '草稿')

  return (
    <div className="admin-responsive-grid">

      {/* ===== 左侧表单 ===== */}
      <div className="ui-card" style={{ height: 'fit-content', maxHeight: '92vh', overflowY: 'auto' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: 8, color: 'var(--cyan)' }}>
          {editingId ? '编辑工作流' : '新建工作流'}
        </h3>
        <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 16 }}>
          带 <span style={{ color: '#ff4444' }}>*</span> 为必填项。步骤里的工具、示例提示词会直接展示在前台详情页。
        </p>

        <form ref={formRef} onSubmit={handleSubmit} key={editingId || 'new'}>
          <label style={labelStyle}>标题{reqMark}</label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="例如：用 ChatGPT + 即梦 AI + 剪映做一条 60 秒短视频"
            style={inputStyle}
          />
          <div style={hintStyle}>建议写成“用 A + B + C 做什么”的形式，一眼看清工具链和交付物。</div>

          <label style={labelStyle}>一句话简介</label>
          <textarea
            value={summary}
            onChange={e => setSummary(e.target.value)}
            placeholder="例如：从选题脚本到 AI 画面、再到剪辑成片，按步骤走完整链路。"
            rows={2}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
          <div style={hintStyle}>显示在工作流卡片和详情页顶部。</div>

          <label style={labelStyle}>交付物</label>
          <input
            value={deliverable}
            onChange={e => setDeliverable(e.target.value)}
            placeholder="例如：一条 60 秒短视频"
            style={inputStyle}
          />
          <div style={hintStyle}>写清楚跟着做完能得到什么。</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>难度</label>
              <select value={difficulty} onChange={e => setDifficulty(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
                <option value="入门">入门</option>
                <option value="进阶">进阶</option>
                <option value="高级">高级</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>预计时间</label>
              <input
                value={estimatedTime}
                onChange={e => setEstimatedTime(e.target.value)}
                placeholder="例如：约 90 分钟"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>图标</label>
              <input
                value={coverIcon}
                onChange={e => setCoverIcon(e.target.value)}
                placeholder="🎬"
                style={{ ...inputStyle, textAlign: 'center' }}
              />
            </div>
          </div>

          <label style={labelStyle}>标签</label>
          <input
            value={tagsText}
            onChange={e => setTagsText(e.target.value)}
            placeholder="例如：短视频, 分镜脚本, AI 画面, 剪辑"
            style={inputStyle}
          />
          <div style={hintStyle}>多个标签用逗号隔开；前台会显示成可点击的 #标签，点击跳全站搜索。</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>排序（数字越小越靠前）</label>
              <input
                type="number"
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>状态</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value === 'published' ? 'published' : 'draft')}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                <option value="draft">草稿（前台不显示）</option>
                <option value="published">已发布（前台显示）</option>
              </select>
            </div>
          </div>

          {/* ===== 步骤编辑器 ===== */}
          <div style={{ border: '1px solid var(--border-subtle)', padding: 16, borderRadius: 8, marginBottom: 16, background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h4 style={{ fontWeight: 'bold', fontSize: 14 }}>步骤{reqMark}</h4>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
                  按操作顺序排列；每一步可选择一个工具并附示例提示词。
                </div>
              </div>
              <button
                type="button"
                onClick={addStep}
                style={{ background: 'var(--cyan)', color: '#05070d', border: 'none', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
              >
                + 添加步骤
              </button>
            </div>

            {steps.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-dim)', fontSize: 12 }}>
                还没有步骤，点击右上角「+ 添加步骤」开始。
              </div>
            )}

            {steps.map((step, idx) => (
              <div key={idx} style={{ marginBottom: 16, padding: 14, border: '1px dashed var(--border-subtle)', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      width: 26, height: 26, borderRadius: '50%',
                      background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)',
                      display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800,
                      border: '1px solid var(--cyan)', fontFamily: 'Orbitron, monospace',
                    }}>
                      {idx + 1}
                    </span>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      第 {idx + 1} 步
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => moveStep(idx, -1)}
                      disabled={idx === 0}
                      style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-secondary)', cursor: idx === 0 ? 'not-allowed' : 'pointer', fontSize: 11 }}
                    >
                      ↑ 上移
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(idx, 1)}
                      disabled={idx === steps.length - 1}
                      style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-secondary)', cursor: idx === steps.length - 1 ? 'not-allowed' : 'pointer', fontSize: 11 }}
                    >
                      ↓ 下移
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #ff4444', background: 'transparent', color: '#ff4444', cursor: 'pointer', fontSize: 11 }}
                    >
                      删除
                    </button>
                  </div>
                </div>

                <label style={{ ...labelStyle, fontSize: 12 }}>步骤标题{reqMark}</label>
                <input
                  value={step.title}
                  onChange={e => updateStep(idx, { title: e.target.value })}
                  placeholder="例如：ChatGPT 写分镜脚本"
                  style={inputStyle}
                />

                <label style={{ ...labelStyle, fontSize: 12 }}>步骤说明</label>
                <textarea
                  value={step.desc}
                  onChange={e => updateStep(idx, { desc: e.target.value })}
                  placeholder="写清这一步做什么、怎么做。"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />

                <label style={{ ...labelStyle, fontSize: 12 }}>使用工具</label>
                <select
                  value={step.tool_id ? String(step.tool_id) : ''}
                  onChange={e => {
                    const val = e.target.value
                    if (!val) {
                      updateStep(idx, { tool_id: null, tool_name: '' })
                    } else {
                      const tool = allTools.find((t: any) => String(t.id) === val)
                      updateStep(idx, { tool_id: Number(val), tool_name: tool?.name || '' })
                    }
                  }}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="">-- 不关联工具 --</option>
                  {allTools.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                <div style={hintStyle}>选择工具后，前台详情页会显示可点击的工具名，跳 `/tools/[id]`。</div>

                <label style={{ ...labelStyle, fontSize: 12 }}>示例提示词（可选）</label>
                <textarea
                  value={step.prompt_sample}
                  onChange={e => updateStep(idx, { prompt_sample: e.target.value })}
                  placeholder="给用户可直接复制的示例提示词，例如：你是一位短视频导演……"
                  rows={4}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
                <div style={hintStyle}>前台会显示在深色代码框里，带「复制提示词」按钮。</div>

                <label style={{ ...labelStyle, fontSize: 12 }}>避坑提示（可选）</label>
                <textarea
                  value={step.tips}
                  onChange={e => updateStep(idx, { tips: e.target.value })}
                  placeholder="例如：角色描述固定不变，后面每个镜头都复制同一段角色描述。"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />

                <label style={{ ...labelStyle, fontSize: 12 }}>本步产出（可选）</label>
                <input
                  value={step.output}
                  onChange={e => updateStep(idx, { output: e.target.value })}
                  placeholder="例如：6 个镜头的分镜脚本"
                  style={inputStyle}
                />
              </div>
            ))}
          </div>

          {/* ===== 关联课程 ===== */}
          <label style={labelStyle}>关联课程（可多选，可选）</label>
          <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 8, marginBottom: 12, background: 'var(--bg-void)' }}>
            {allCourses.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>暂无课程</div>}
            {allCourses.map((c: any) => (
              <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '4px 0', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={courseIds.includes(Number(c.id))}
                  onChange={() => toggleId(courseIds, Number(c.id), setCourseIds)}
                />
                {c.title}
              </label>
            ))}
          </div>

          {/* ===== 关联提示词 ===== */}
          <label style={labelStyle}>关联提示词（可多选，可选）</label>
          <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 8, marginBottom: 12, background: 'var(--bg-void)' }}>
            {allPrompts.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>暂无提示词</div>}
            {allPrompts.map((p: any) => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '4px 0', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={promptIds.includes(Number(p.id))}
                  onChange={() => toggleId(promptIds, Number(p.id), setPromptIds)}
                />
                {p.title}
              </label>
            ))}
          </div>

          {/* ===== 关联项目 ===== */}
          <label style={labelStyle}>关联项目实战（可多选，可选）</label>
          <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 8, marginBottom: 16, background: 'var(--bg-void)' }}>
            {allProjects.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>暂无项目</div>}
            {allProjects.map((p: any) => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '4px 0', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={projectIds.includes(Number(p.id))}
                  onChange={() => toggleId(projectIds, Number(p.id), setProjectIds)}
                />
                {p.title}
              </label>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                flex: 1, padding: 12, background: 'var(--cyan)', color: '#05070d',
                borderRadius: 8, fontWeight: 'bold', cursor: saving ? 'wait' : 'pointer', border: 'none',
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? '保存中...' : (editingId ? '保存修改' : '确认创建')}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={{ padding: '12px 20px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', borderRadius: 8, cursor: 'pointer' }}
              >
                取消编辑
              </button>
            )}
          </div>
        </form>
      </div>

      {/* ===== 右侧列表 ===== */}
      <div className="ui-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '1.2rem', margin: 0 }}>全部工作流 ({initialWorkflows.length})</h3>
          <Link href="/workflows" style={{ fontSize: 12, color: 'var(--cyan)', textDecoration: 'none', border: '1px solid var(--cyan)', padding: '4px 10px', borderRadius: 100 }}>
            查看前台工作流页 →
          </Link>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '800px', overflowY: 'auto' }}>
          {initialWorkflows.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)', fontSize: 13 }}>
              还没有工作流，在左侧新建一个吧。
            </div>
          )}

          {initialWorkflows.map((wf: any) => (
            <div key={wf.id} style={{ padding: 16, background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 20 }}>{wf.cover_icon || '🎬'}</span>
                    <h4 style={{ fontWeight: 'bold', fontSize: 15, margin: 0 }}>{wf.title}</h4>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>
                    状态：
                    <span style={{ color: wf.status === 'published' ? 'var(--green)' : 'var(--warn)', fontWeight: 700 }}>
                      {statusLabel(wf.status)}
                    </span>
                    {' · '}难度：{wf.difficulty || '入门'}
                    {' · '}排序：{wf.sort_order ?? 0}
                    {' · '}步骤数：{Array.isArray(wf.steps) ? wf.steps.length : 0}
                  </p>
                  {wf.summary && (
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>{wf.summary}</p>
                  )}
                  {wf.deliverable && (
                    <p style={{ fontSize: 12, color: 'var(--cyan)', margin: 0 }}>交付物：{wf.deliverable}</p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Link
                    href={`/workflows/${wf.id}`}
                    target="_blank"
                    style={{ background: 'transparent', border: '1px solid var(--green)', color: 'var(--green)', padding: '6px 12px', borderRadius: 6, textDecoration: 'none', fontSize: 12 }}
                  >
                    预览
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleEdit(wf)}
                    style={{ background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12 }}
                  >
                    编辑
                  </button>
                  <form action={deleteWorkflowAction}>
                    <input type="hidden" name="id" value={wf.id} />
                    <button
                      type="submit"
                      style={{ border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: 6, background: 'transparent', cursor: 'pointer', fontSize: 12 }}
                    >
                      删除
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}