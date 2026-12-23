import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import WorkflowsClient from './WorkflowsClient'

export const instant = false

export default async function AdminWorkflowsPage() {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const supabase = await createClient()

  const [
    { data: workflows },
    { data: tools },
    { data: courses },
    { data: prompts },
    { data: projects },
  ] = await Promise.all([
    supabase
      .from('workflows')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: false }),
    supabase.from('tools').select('id, name').order('name'),
    supabase.from('courses').select('id, title').eq('status', 'approved').order('id', { ascending: false }),
    supabase.from('prompt_library').select('id, title').order('id', { ascending: false }).limit(500),
    supabase.from('project_items').select('id, title').order('sort_order', { ascending: true }),
  ])

  return (
    <div>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
        组合工作流管理
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        维护官方“组合工作流指南”。每个工作流包含若干步骤、涉及工具、示例提示词和关联课程/提示词/项目。
      </p>

      <WorkflowsClient
        initialWorkflows={workflows || []}
        allTools={tools || []}
        allCourses={courses || []}
        allPrompts={prompts || []}
        allProjects={projects || []}
      />
    </div>
  )
}