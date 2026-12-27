import katex from 'katex';
import { decodeHtmlEntities } from './html-entities';

const MATH_NODE =
  /<(span|div)\b([^>]*?\sdata-latex="([^"]*)"[^>]*)>[^<]*<\/\1>/gi;

/**
 * Editör formülü boş bir düğüm olarak saklar. Tarayıcıda çizilirse JavaScript
 * çalıştırmayan tarayıcılar (AI botlarının çoğu) formülü hiç görmez.
 * Yalnız `sanitizeBlogHtml` çıktısına uygulanmalıdır: öznitelikler çift
 * tırnaklı ve kaçışlıdır.
 */
export function renderBlogMath(html: string): string {
  return html.replace(
    MATH_NODE,
    (node, tag: string, attributes: string, rawLatex: string) => {
      const latex = decodeHtmlEntities(rawLatex);
      if (!latex.trim()) return node;
      const math = katex.renderToString(latex, {
        displayMode: /data-type="block-math"/i.test(attributes),
        throwOnError: false,
        strict: 'ignore',
        maxSize: 40,
      });
      return `<${tag} class="tiptap-mathematics-render"${attributes.replace(
        /\sclass="[^"]*"/i,
        '',
      )}>${math}</${tag}>`;
    },
  );
}
