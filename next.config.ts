import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'raw.githubusercontent.com', // 提示词图床
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',       // 作品默认封面图
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',            // 👈 新增：放行 Supabase 的头像存储桶
      },
    ],
  },
}

export default nextConfig