import Image from 'next/image';

function supportedRemoteImage(url: string) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.supabase.co') ||
        parsed.hostname === 'images.unsplash.com' ||
        parsed.hostname === 'www.muhammedakan.com' ||
        parsed.hostname === 'muhammedakan.com' ||
        parsed.hostname === 'lh3.googleusercontent.com')
    );
  } catch {
    return url.startsWith('/');
  }
}

export function hasCoverImage(src?: string): src is string {
  return Boolean(src && supportedRemoteImage(src));
}

/** Yüklenen kapağı, yoksa konunun çizimini gösterir. */
export function BlogCover({
  src,
  alt,
  illustration,
  eager = false,
  sizes = '(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 700px',
  className = '',
}: {
  src?: string;
  alt: string;
  illustration: string;
  eager?: boolean;
  sizes?: string;
  className?: string;
}) {
  const photo = hasCoverImage(src);
  return (
    <span className={`relative block overflow-hidden bg-blog-sage ${className}`}>
      <Image
        src={photo ? src : illustration}
        // Çizim yalnız süstür; başlık zaten yanında yazar.
        alt={photo ? alt : ''}
        fill
        unoptimized={!photo}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        sizes={sizes}
        className="object-cover"
      />
    </span>
  );
}
