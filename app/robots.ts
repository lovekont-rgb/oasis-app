import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://oasis.com'
  
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/dashboard/', '/learn/'], // 后台、个人中心、学习页禁止被搜索引擎抓取
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}