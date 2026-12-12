import { createClient } from '@/lib/supabase/server'
import { MetadataRoute } from 'next'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient()
  // 请将此处替换为你的实际线上域名，或者配置在环境变量中
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://oasis.com'

  // 并发获取所有详情页的 ID
  const [
    { data: courses },
    { data: projects },
    { data: paths }
  ] = await Promise.all([
    supabase.from('courses').select('id'),
    supabase.from('project_items').select('id'),
    supabase.from('learning_paths').select('id')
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

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/tools`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/prompt-library`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    ...courseUrls,
    ...projectUrls,
    ...pathUrls,
  ]
}