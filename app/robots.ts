import { MetadataRoute } from 'next';
import { getSeoExperienceData } from '@/lib/seo-repository';
import { getSiteUrl, normalizeSeoSettings } from '@/lib/seo';
import type { SeoSettings } from '@/lib/types';

// Önceden üretilen /robots.txt ve /sitemap.xml, Vercel'de statik dosya olarak
// yayımlanır; `revalidate` işlemez ve dosya bir sonraki deploy'a kadar donar.
// İçerik `unstable_cache` üzerinden geldiği için istek anında üretmek ucuzdur.
export const dynamic = 'force-dynamic';

async function readSettings() {
  try {
    const data = await getSeoExperienceData();
    return normalizeSeoSettings(data.seoSettings, data.profile.fullName);
  } catch (error) {
    // robots.txt 5xx dönerse Google taramayı durdurur; varsayılan kurallar ver.
    console.error('robots.txt varsayılan kurallarla üretildi:', error);
    return normalizeSeoSettings({} as SeoSettings);
  }
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = getSiteUrl();
  const production =
    process.env.VERCEL_ENV === undefined ||
    process.env.VERCEL_ENV === 'production';
  if (!production) {
    return { rules: { userAgent: '*', disallow: '/' }, host: baseUrl };
  }

  const settings = await readSettings();
  const activeRules = settings.robotsRules.filter((rule) => rule.enabled);
  return {
    rules: activeRules.length
      ? activeRules.map((rule) => ({
          userAgent: rule.userAgents,
          ...(rule.allow.length ? { allow: rule.allow } : {}),
          ...(rule.disallow.length ? { disallow: rule.disallow } : {}),
        }))
      : { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: settings.sitemapConfig.enabled
      ? `${baseUrl}/sitemap.xml`
      : undefined,
    host: baseUrl,
  };
}
