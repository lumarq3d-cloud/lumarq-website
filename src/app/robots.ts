import type { MetadataRoute } from 'next';
import { publicEnv } from '@/lib/env';
export default function robots(): MetadataRoute.Robots {
  const isProd = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : true;
  return {
    rules: isProd ? [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/saved', '/compare', '/search'] }] : [{ userAgent: '*', disallow: '/' }],
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}
