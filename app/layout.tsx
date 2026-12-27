import type { Metadata, Viewport } from 'next';
import { Toaster } from 'react-hot-toast';
import { AnalyticsRuntime } from '@/components/public/AnalyticsRuntime';
import {
  PublicExperience,
  publicThemeBootScript,
} from '@/components/public/PublicExperience';
import { getSiteUrl, normalizeSeoSettings } from '@/lib/seo';
import { getSeoExperienceData } from '@/lib/seo-repository';
import { normalizeTabBarSettings } from '@/lib/tab-bar';
import type { SeoSettings } from '@/lib/types';
import './globals.css';

// Android Chrome ignores theme colors whose computed lightness exceeds 0.94.
// Keep this in sync with `academic-bg` in tailwind.config.js.
const SITE_THEME_COLOR = '#f3efe6';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: SITE_THEME_COLOR },
    { media: '(prefers-color-scheme: dark)', color: '#101215' },
  ],
  colorScheme: 'light dark',
};

/**
 * Kök düzen yönetim paneli dahil her rotayı sarar. İçerik okunamadığında
 * çerçeveyi varsayılanla çiz; içeriğe bağlı sayfa hatayı kendisi yükseltir.
 */
async function readChrome() {
  try {
    const data = await getSeoExperienceData();
    return {
      settings: normalizeSeoSettings(data.seoSettings, data.profile.fullName),
      tabBarSettings: data.tabBarSettings,
      email: data.profile.email,
    };
  } catch (error) {
    console.error('Kök düzen varsayılan ayarlarla çizildi:', error);
    return {
      settings: normalizeSeoSettings({} as SeoSettings),
      tabBarSettings: normalizeTabBarSettings(undefined),
      email: '',
    };
  }
}

// Yalnız tüm siteye ait alanlar. Canonical, açıklama, robots ve sosyal kart
// burada verilirse 404 dahil her alt rota ana sayfanınkini miras alır.
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await readChrome();
  return {
    metadataBase: new URL(getSiteUrl()),
    title: settings.siteName,
    authors: [{ name: settings.authorName, url: getSiteUrl() }],
    creator: settings.authorName,
    publisher: settings.siteName,
    verification: {
      google: settings.googleSiteVerification || undefined,
      other: settings.bingSiteVerification
        ? { 'msvalidate.01': settings.bingSiteVerification }
        : undefined,
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: settings.siteName,
    },
    other: {
      'msapplication-navbutton-color': SITE_THEME_COLOR,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings, tabBarSettings, email } = await readChrome();

  return (
    <html
      lang="tr"
      className="scroll-smooth"
      data-scroll-behavior="smooth"
      data-public-light-palette={tabBarSettings.lightPalette}
      data-public-dark-palette={tabBarSettings.darkPalette}
      suppressHydrationWarning
    >
      <head>
        <script
          id="public-theme-boot"
          dangerouslySetInnerHTML={{ __html: publicThemeBootScript }}
        />
      </head>
      <body className="bg-academic-bg text-academic-ink font-sans antialiased">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: 'rgb(var(--academic-surface))',
              color: 'rgb(var(--academic-ink))',
              border: '1px solid rgb(var(--academic-border))',
            },
          }}
        />
        <AnalyticsRuntime measurementId={settings.ga4MeasurementId} />
        <PublicExperience settings={tabBarSettings} email={email}>
          {children}
        </PublicExperience>
      </body>
    </html>
  );
}
