/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: __dirname,
  // Paylaşım görseli kapaksız yazının çizimini diskten okur.
  outputFileTracingIncludes: {
    '/blog/*/opengraph-image*': ['./public/media/blog/*.svg'],
  },
  async redirects() {
    const productionVercelRedirects =
      process.env.VERCEL_ENV === 'production'
        ? [
            {
              source: '/:path*',
              has: [
                {
                  type: 'host',
                  value: '(?<vercelHost>.+\\.vercel\\.app)',
                },
              ],
              // Vercel invokes production cron routes on a *.vercel.app host
              // and does not follow redirects. Its documented user agent
              // bypasses only this canonical-host redirect; the route still
              // requires CRON_SECRET.
              missing: [
                {
                  type: 'header',
                  key: 'user-agent',
                  value: 'vercel-cron/1.0',
                },
              ],
              destination: 'https://www.muhammedakan.com/:path*',
              permanent: true,
            },
          ]
        : [];

    return [
      {
        source: '/yazilar/:slug',
        destination: '/blog/:slug',
        permanent: true,
      },
      {
        source: '/yazilar',
        destination: '/blog/arsiv',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'muhammedakan.com' }],
        destination: 'https://www.muhammedakan.com/:path*',
        permanent: true,
      },
      ...productionVercelRedirects,
      {
        source: '/7',
        destination: '/',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      },
      {
        // Dosya adları sürümsüzdür; `immutable` değişen çizimi gizlerdi.
        source: '/media/blog/:file*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Defense in depth: neither first-party code nor embedded content
          // may invoke the browser's device geolocation permission prompt.
          { key: 'Permissions-Policy', value: 'geolocation=()' },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'www.muhammedakan.com',
      },
      {
        protocol: 'https',
        hostname: 'muhammedakan.com',
      },
    ],
  },
};

module.exports = nextConfig;
