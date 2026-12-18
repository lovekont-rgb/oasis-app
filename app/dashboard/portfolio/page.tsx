import { createClient } from '@/lib/supabase/server'
import PortfolioClient from './PortfolioClient'

export const instant = false

export default async function MyPortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const [{ data: works }, { data: projects }] = await Promise.all([
    supabase
      .from('portfolios')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('project_items')
      .select('id, title, tag')
      .order('sort_order', { ascending: true }),
  ])

  return (
    <PortfolioClient
      initialData={works || []}
      userEmail={user.email || 'user'}
      initialProjects={projects || []}
      initialProjectId={sp.projectId || ''}
    />
  )
}