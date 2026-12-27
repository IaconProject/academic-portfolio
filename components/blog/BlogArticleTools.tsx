'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

export function BlogReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const article = document.querySelector<HTMLElement>('[data-blog-article]');
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const start = window.scrollY + rect.top;
      const distance = Math.max(1, article.offsetHeight - window.innerHeight);
      const next = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
      setProgress(next * 100);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[5px] bg-transparent"
      aria-hidden="true"
    >
      <div
        className="h-full bg-blog-orange transition-[width] duration-100 motion-reduce:transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export interface BlogTocItem {
  id: string;
  label: string;
  level: number;
}

/** Okunan bölümü işaretleyen içindekiler listesi. */
export function BlogTableOfContents({ items }: { items: BlogTocItem[] }) {
  const [current, setCurrent] = useState('');
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const update = () => {
      let active = '';
      for (const item of items) {
        const heading = document.getElementById(item.id);
        if (heading && heading.getBoundingClientRect().top <= 160) {
          active = item.id;
        }
      }
      setCurrent(active);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [items]);

  // Uzun liste kendi içinde kayar; işaretli bölüm görünür alanda kalır.
  useEffect(() => {
    const box = list.current?.closest('nav');
    const link = list.current?.querySelector('[aria-current]');
    if (!box || !link || box.scrollHeight <= box.clientHeight) return;
    const frame = box.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < frame.top) box.scrollTop -= frame.top - item.top;
    else if (item.bottom > frame.bottom) {
      box.scrollTop += item.bottom - frame.bottom;
    }
  }, [current]);

  return (
    <ol ref={list} className="text-base">
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={`#${encodeURIComponent(item.id)}`}
            aria-current={item.id === current ? 'true' : undefined}
            className={`blog-focus-ring flex min-h-11 items-center rounded-lg py-1.5 pr-3 font-semibold leading-[1.3] text-blog-muted transition-colors [overflow-wrap:anywhere] hover:text-blog-link aria-[current=true]:bg-blog-sage-soft aria-[current=true]:font-bold aria-[current=true]:text-blog-on-sage ${
              item.level > 2 ? 'pl-8' : 'pl-3.5'
            }`}
          >
            {item.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

type CopyState = 'idle' | 'copied' | 'failed';

function useCopy() {
  const [state, setState] = useState<CopyState>('idle');

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
    window.setTimeout(() => setState('idle'), 2400);
  }

  return { state, copy };
}

export function BlogCopyCitationButton({ citation }: { citation: string }) {
  const { state, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(citation)}
      className="blog-focus-ring blog-button blog-button--green min-h-11 px-5 text-base"
    >
      {state === 'copied' ? (
        <Check className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      ) : (
        <Copy className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === 'copied'
          ? 'Atıf kopyalandı'
          : state === 'failed'
            ? 'Kopyalanamadı'
            : 'Atfı kopyala'}
      </span>
    </button>
  );
}

export function BlogShareButton({ title }: { title: string }) {
  const { state, copy } = useCopy();

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    await copy(url);
  }

  return (
    <button
      type="button"
      onClick={share}
      className="blog-focus-ring blog-button blog-button--outline min-h-11 px-5 text-base"
    >
      {state === 'copied' ? (
        <Check className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      ) : (
        <Share2 className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === 'copied'
          ? 'Bağlantı kopyalandı'
          : state === 'failed'
            ? 'Kopyalanamadı'
            : 'Yazıyı paylaş'}
      </span>
    </button>
  );
}
