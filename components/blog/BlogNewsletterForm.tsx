'use client';

import { FormEvent, useId, useRef, useState } from 'react';
import { CircleAlert, Loader2, Mail } from 'lucide-react';
import Link from 'next/link';

const INVALID_EMAIL =
  'Geçerli bir e-posta adresi girin, örneğin ad@site.com.';

export function BlogNewsletterForm({
  source = 'blog-home',
  postId,
}: {
  source?: string;
  postId?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [state, setState] = useState<
    'idle' | 'loading' | 'success' | 'invalid' | 'error'
  >('idle');
  const [message, setMessage] = useState('');

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.current?.checkValidity()) {
      setState('invalid');
      setMessage(INVALID_EMAIL);
      input.current?.focus();
      return;
    }
    setState('loading');
    setMessage('');
    try {
      const response = await fetch('/api/blog/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source, ...(postId ? { postId } : {}) }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        throw new Error(
          payload?.error?.message || 'Kayıt şu anda tamamlanamadı.'
        );
      }
      setState('success');
      setMessage(
        payload.data?.message ||
          'Adres kayıt için uygunsa doğrulama bağlantısı gönderildi.'
      );
      setEmail('');
    } catch (error) {
      setState('error');
      setMessage(
        error instanceof Error ? error.message : 'Kayıt tamamlanamadı.'
      );
    }
  }

  if (state === 'success') {
    return (
      <p className="flex items-center gap-3.5 font-bold" role="status">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blog-sage-soft text-blog-green">
          <Mail className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <span>{message} Aboneliği başlatmak için iletideki bağlantıyı onaylayın.</span>
      </p>
    );
  }

  const failed = state === 'invalid' || state === 'error';
  return (
    <form onSubmit={subscribe} noValidate className="max-w-[29rem]">
      <label htmlFor={`${id}-email`} className="mb-1.5 block text-base font-bold">
        E-posta adresiniz
      </label>
      <div
        className={`flex rounded-lg bg-blog-card p-1 ${
          failed
            ? 'border-2 border-blog-link'
            : 'border border-blog-field'
        }`}
      >
        <input
          ref={input}
          id={`${id}-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (failed) setState('idle');
          }}
          placeholder="ornek@eposta.com"
          aria-invalid={state === 'invalid' || undefined}
          aria-describedby={failed ? `${id}-error` : `${id}-note`}
          className="blog-focus-ring h-11 min-w-0 flex-1 rounded-md bg-transparent px-3 text-[1.0625rem] text-blog-ink outline-none placeholder:text-blog-muted placeholder:opacity-100"
        />
        <button
          type="submit"
          disabled={state === 'loading'}
          className="blog-focus-ring blog-button blog-button--primary min-h-11 shrink-0 rounded-md px-4 sm:px-5"
        >
          {state === 'loading' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Abone ol
        </button>
      </div>
      {failed ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-2 flex items-start gap-2 text-base font-bold text-blog-link"
        >
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          {message}
        </p>
      ) : null}
      <p id={`${id}-note`} className="mt-2.5 text-base leading-[1.45] text-blog-muted">
        Abonelik, e-postadaki bağlantıyı onaylamanızla başlar.{' '}
        <Link href="/gizlilik" className="blog-focus-ring blog-link rounded">
          Gizlilik
        </Link>
      </p>
    </form>
  );
}
