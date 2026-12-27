import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { postIllustration } from '@/lib/blog/illustrations';
import { getBlogPostBySlug } from '@/lib/blog/repository';

export const alt = 'Muhammed Akan Blog yazısı';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

async function illustrationDataUrl(url: string): Promise<string | undefined> {
  try {
    const file = await readFile(
      path.join(process.cwd(), 'public', 'media', 'blog', path.basename(url)),
    );
    return `data:image/svg+xml;base64,${file.toString('base64')}`;
  } catch (error) {
    // Kart, çizim olmadan da anlamlıdır.
    console.error('Paylaşım görselinin çizimi okunamadı:', error);
    return undefined;
  }
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  const title = post?.title || 'Teknolojiyi temelden anlayın';
  const category = post?.category?.name || 'Blok zinciri ve yapay zekâ';
  const illustration = await illustrationDataUrl(
    postIllustration(post || { slug }),
  );
  const titleSize = title.length > 90 ? 44 : title.length > 55 ? 52 : 62;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#8FAE95',
          padding: 22,
          color: '#26281F',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: '100%',
            height: '100%',
            background: '#F6ECDB',
            borderRadius: 24,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              width: 690,
              padding: '50px 40px 46px 54px',
            }}
          >
            <div style={{ display: 'flex' }}>
              <div
                style={{
                  display: 'flex',
                  background: '#CBDAC8',
                  color: '#1F2A21',
                  borderRadius: 10,
                  padding: '10px 20px',
                  fontSize: 25,
                }}
              >
                {category}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: titleSize,
                lineHeight: 1.14,
                letterSpacing: -1.5,
              }}
            >
              {title}
            </div>
            <div
              style={{ display: 'flex', flexDirection: 'column', fontSize: 25 }}
            >
              <span>Muhammed Akan Blog</span>
              <span style={{ color: '#96390B' }}>muhammedakan.com/blog</span>
            </div>
          </div>
          {illustration ? (
            // Çizim 1200x900'dür; kutuyu doldurması için yanlardan kırpılır.
            <div
              style={{
                display: 'flex',
                position: 'relative',
                width: 466,
                height: 586,
                borderTopLeftRadius: 190,
                overflow: 'hidden',
              }}
            >
              <img
                src={illustration}
                alt=""
                width={781}
                height={586}
                style={{ position: 'absolute', top: 0, left: -157 }}
              />
            </div>
          ) : null}
        </div>
      </div>
    ),
    size,
  );
}
