import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearGoogleAnalyticsCookies,
  ensureGtag,
  googlePageLocation,
  normalizeMeasurementId,
  setGoogleAnalyticsDisabled,
} from '../lib/google-analytics';

describe('Google Analytics 4 istemcisi', () => {
  beforeEach(() => vi.stubGlobal('window', {}));
  afterEach(() => vi.unstubAllGlobals());

  it('komutları gtag.js’in tanıdığı arguments nesnesi olarak kuyruğa ekler', () => {
    ensureGtag()('config', 'G-ABC1234567', { send_page_view: true });

    const [command] = window.dataLayer as unknown[];
    expect(Object.prototype.toString.call(command)).toBe('[object Arguments]');
    expect(Array.from(command as ArrayLike<unknown>)).toEqual([
      'config',
      'G-ABC1234567',
      { send_page_view: true },
    ]);
  });

  it('var olan kuyruğu ve gtag işlevini korur', () => {
    const queued = { event: 'gtm.js' };
    window.dataLayer = [queued];
    const gtag = ensureGtag();

    expect(ensureGtag()).toBe(gtag);
    expect(window.dataLayer).toEqual([queued]);
  });

  it('sayfa adresinde yalnız izinli kampanya alanlarını bırakır', () => {
    expect(
      googlePageLocation(
        'https://www.example.com/blog?q=gizli&utm_source=bulten&email=a%40b.c#yorum'
      )
    ).toBe('https://www.example.com/blog?utm_source=bulten');
  });

  it('yalnız GA4 çerezlerini, üst alan adı dahil siler', () => {
    const writes: string[] = [];
    vi.stubGlobal('window', { location: { hostname: 'www.example.com' } });
    vi.stubGlobal('document', {
      get cookie() {
        return '_ga=GA1.1; _ga_ABC1234567=GS2.1; oturum=1; _gaz=2';
      },
      set cookie(value: string) {
        writes.push(value);
      },
    });
    clearGoogleAnalyticsCookies();

    expect(writes).toContain('_ga=; path=/; max-age=0; domain=example.com');
    expect(writes).toContain(
      '_ga_ABC1234567=; path=/; max-age=0; domain=example.com'
    );
    expect(writes.some((write) => /^(oturum|_gaz)=/.test(write))).toBe(false);
  });

  it('ölçüm kimliğini doğrular ve etiketi durdurup açar', () => {
    expect(normalizeMeasurementId(' g-abc1234567 ')).toBe('G-ABC1234567');
    expect(normalizeMeasurementId('UA-12345-1')).toBeNull();

    setGoogleAnalyticsDisabled('G-ABC1234567', true);
    expect(window).toMatchObject({ 'ga-disable-G-ABC1234567': true });
    setGoogleAnalyticsDisabled('G-ABC1234567', false);
    expect(window).toMatchObject({ 'ga-disable-G-ABC1234567': false });
  });
});
