'use client';
import { useEffect } from 'react';

// Adds .is-visible to .reveal elements once they enter the viewport. Never blocks scrolling.
// Watches the DOM for new .reveal elements too, so content that changes without a page change
// (filters, sorting, search on the catalogue) still appears.
export function RevealObserver() {
  useEffect(() => {
    const showAll = () => document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)').forEach((e) => e.classList.add('is-visible'));
    if (!('IntersectionObserver' in window) || !('MutationObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showAll();
      const mo = 'MutationObserver' in window ? new MutationObserver(showAll) : null;
      mo?.observe(document.body, { childList: true, subtree: true });
      return () => mo?.disconnect();
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const watch = () => document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)').forEach((e) => io.observe(e));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); };
  }, []);
  return null;
}
