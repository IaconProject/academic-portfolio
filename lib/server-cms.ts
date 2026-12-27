import { PortfolioData } from './types';
import { initialPortfolioData } from './initial-data';
import {
  serverSupabase as supabase,
  isServerSupabaseConfigured as isSupabaseConfigured,
} from './supabase/server';
import { assertRead } from './supabase/read-errors';
import fs from 'fs';
import path from 'path';
import { normalizeTabBarSettings } from './tab-bar';
import { normalizeHomePopupSettings } from './home-popup';

const TMP_FILE_PATH = path.join('/tmp', 'academic_portfolio_data_v2.json');

/**
 * Tablo boşsa boş liste döner; örnek veri yalnız Supabase hiç
 * yapılandırılmamışken kullanılır. Hata yükseltilir (bkz. `assertRead`).
 */
async function readRows(
  table: string,
  orderBy: string | null = 'created_at',
  ascending = true
): Promise<any[]> {
  let query = supabase!.from(table).select('*');
  if (orderBy) query = query.order(orderBy, { ascending });
  const { data, error } = await query;
  assertRead(error, table);
  return data || [];
}

export async function getPortfolioDataServer(): Promise<PortfolioData> {
  if (isSupabaseConfigured && supabase) {
    const profileRows = await readRows('public_profile', 'updated_at', false);
    const profileData = profileRows[0];

    if (profileData) {
      const [
        eduData,
        pubData,
        projData,
        confData,
        actData,
        refData,
        socData,
        seoRows,
      ] = await Promise.all([
        readRows('education'),
        readRows('publications'),
        readRows('projects'),
        readRows('conferences'),
        readRows('activities'),
        readRows('references_list'),
        readRows('social_links'),
        readRows('seo_settings', null),
      ]);
      const seoData = seoRows[0] || null;

      return {
        profile: {
          fullName: profileData.full_name,
          title: profileData.title,
          subtitle: profileData.subtitle || '',
          bio: profileData.bio,
          avatarUrl: profileData.avatar_url,
          email: profileData.email,
          location: profileData.location || '',
          cvUrl: profileData.cv_url || '#',
          updatedAt: profileData.updated_at || undefined,
        },
        education: eduData.map((e: any) => ({
          id: e.id,
          degree: e.degree,
          institution: e.institution,
          years: e.years,
          status: e.status,
          description: e.description,
          isCurrent: e.is_current,
        })),
        publications: pubData.map((p: any) => ({
          id: p.id,
          type: p.type,
          title: p.title,
          publisher: p.publisher,
          year: p.year,
          url: p.url,
          doi: p.doi,
          slug: p.slug,
          locale: p.locale || 'tr',
          translationGroupId: p.translation_group_id,
          excerpt: p.excerpt,
          content: p.content,
          coverImageUrl: p.cover_image_url,
          coverImageAlt: p.cover_image_alt,
          detailStatus: p.detail_status || 'none',
          isFeatured: p.is_featured ?? false,
          sortOrder: p.sort_order ?? 0,
          publishedAt: p.published_at,
          updatedAt: p.updated_at || p.created_at,
        })),
        projects: projData.map((pr: any) => ({
          id: pr.id,
          title: pr.title,
          description: pr.description,
          years: pr.years,
          tags: pr.tags || [],
          url: pr.url,
          slug: pr.slug,
          locale: pr.locale || 'tr',
          translationGroupId: pr.translation_group_id,
          excerpt: pr.excerpt,
          content: pr.content,
          coverImageUrl: pr.cover_image_url,
          coverImageAlt: pr.cover_image_alt,
          relatedPublicationIds: pr.related_publication_ids || [],
          detailStatus: pr.detail_status || 'none',
          isFeatured: pr.is_featured ?? false,
          sortOrder: pr.sort_order ?? 0,
          publishedAt: pr.published_at,
          updatedAt: pr.updated_at || pr.created_at,
        })),
        conferences: confData.map((c: any) => ({
          id: c.id,
          title: c.title,
          eventName: c.event_name,
          location: c.location,
          year: c.year,
          role: c.role,
        })),
        activities: actData.map((a: any) => ({
          id: a.id,
          title: a.title,
          organization: a.organization,
          years: a.years,
          description: a.description,
        })),
        references: refData.map((r: any) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          institution: r.institution,
          email: r.email,
          phone: r.phone,
          isFeatured: r.is_featured ?? true,
        })),
        socialLinks: socData.map((s: any) => ({
          id: s.id,
          platform: s.platform,
          url: s.url,
          iconName: s.icon_name || s.platform,
        })),
        seoSettings: seoData ? {
          metaTitle: seoData.meta_title,
          metaDescription: seoData.meta_description,
          keywords: seoData.keywords,
          ogImageUrl: seoData.og_image_url,
          canonicalUrl: seoData.canonical_url,
          authorName: seoData.author_name,
        } : initialPortfolioData.seoSettings,
        tabBarSettings: normalizeTabBarSettings(seoData?.tab_bar_settings),
        homePopupSettings: normalizeHomePopupSettings(
          seoData?.tab_bar_settings?.homePopupSettings ?? seoData?.home_popup_settings
        ),
      };
    }
    // Yeni kurulumda örnek veri yardımcıdır; gerçek alan adında ise başka
    // birine ait gibi görünen içeriği dizine sokar.
    if (process.env.NODE_ENV === 'production') {
      throw new Error('public_profile tablosunda kayıt yok.');
    }
  }

  try {
    if (fs.existsSync(TMP_FILE_PATH)) {
      const content = fs.readFileSync(TMP_FILE_PATH, 'utf-8');
      if (content) {
        const parsed = JSON.parse(content) as PortfolioData;
        return {
          ...parsed,
          tabBarSettings: normalizeTabBarSettings(parsed.tabBarSettings),
          homePopupSettings: normalizeHomePopupSettings(parsed.homePopupSettings),
        };
      }
    }
  } catch (e) {}

  return initialPortfolioData;
}
