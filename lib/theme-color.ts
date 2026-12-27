/**
 * Tarayıcı çubuğunu sayfanın kenar rengine eşitler: blogda dıştaki çerçeve,
 * sitenin geri kalanında sayfa zemini.
 */
export function syncThemeColor() {
  window.requestAnimationFrame(() => {
    const blog = document.querySelector('.blog-shell');
    const background = window
      .getComputedStyle(blog || document.documentElement)
      .getPropertyValue(blog ? '--blog-frame' : '--academic-bg')
      .trim();
    if (!background) return;
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute('content', `rgb(${background})`));
  });
}
