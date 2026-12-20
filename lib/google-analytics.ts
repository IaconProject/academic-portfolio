const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,20}$/;

// Adres çubuğundaki diğer sorgu parametreleri GA4'e gönderilmez.
const ALLOWED_QUERY_PARAMETERS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

export function normalizeMeasurementId(value?: string): string | null {
  const candidate = value?.trim().toUpperCase() || '';
  return GA_MEASUREMENT_ID_PATTERN.test(candidate) ? candidate : null;
}

export function ensureGtag(): NonNullable<Window['gtag']> {
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag() {
      // gtag.js yalnız `arguments` nesnesini komut sayar; rest parametresiyle
      // oluşan düz dizi sessizce yok sayılır ve hiçbir istek gönderilmez.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
  return window.gtag;
}

export function googlePageLocation(href: string): string {
  const current = new URL(href);
  const location = new URL(current.pathname, current.origin);
  for (const name of ALLOWED_QUERY_PARAMETERS) {
    const value = current.searchParams.get(name);
    if (value) location.searchParams.set(name, value);
  }
  return location.toString();
}

/** Ölçüm reddedildiğinde GA4'ün ziyaretçi ve oturum çerezlerini siler. */
export function clearGoogleAnalyticsCookies(): void {
  const labels = window.location.hostname.split('.');
  const domains = labels.map((_, index) => labels.slice(index).join('.'));
  document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => /^_ga(_|$)/.test(name))
    .forEach((name) => {
      const expired = `${name}=; path=/; max-age=0`;
      document.cookie = expired;
      // Etiket çerezi yazabildiği en üst alan adına yazar.
      domains.forEach((domain) => {
        document.cookie = `${expired}; domain=${domain}`;
      });
    });
}

/** Yüklenmiş etiketi durdurur: gtag.js sayfadan kaldırılamaz ve izin geri
 * çekildikten sonra da çerezsiz istek göndermeyi sürdürür. */
export function setGoogleAnalyticsDisabled(
  measurementId: string,
  disabled: boolean
): void {
  (window as unknown as Record<string, unknown>)[
    `ga-disable-${measurementId}`
  ] = disabled;
}
