import { createClient } from '@/lib/supabase/server'
import { MetadataRoute } from 'next'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient()
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://oasis.com'

  const [
    { data: courses },
    { data: projects },
    { data: paths },
    { data: workflows },
  ] = await Promise.all([
    supabase.from('courses').select('id'),
    supabase.from('project_items').select('id'),
    supabase.from('learning_paths').select('id'),
    supabase.from('workflows').select('id').eq('status', 'published'),
  ])

  const courseUrls = (courses || []).map(c => ({
    url: `${baseUrl}/modules/${c.id}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  const projectUrls = (projects || []).map(p => ({
    url: `${baseUrl}/projects/${p.id}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  const pathUrls = (paths || []).map(p => ({
    url: `${baseUrl}/paths/${p.id}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }))

  const workflowUrls = (workflows || []).map(w => ({
    url: `${baseUrl}/workflows/${w.id}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/paths`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/modules`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/tools`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/prompt-library`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/workflows`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/search`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    ...courseUrls,
    ...projectUrls,
    ...pathUrls,
    ...workflowUrls,
  ]
}