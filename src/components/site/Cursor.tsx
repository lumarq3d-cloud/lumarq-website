'use client';
import { useEffect, useRef } from 'react';

// Desktop-only cursor accent. The native cursor stays visible; this dot follows it and
// expands with a label ("VIEW PRODUCT", "ROTATE") over elements marked with data-cursor (empty = plain dot, so buttons stay readable).
// Disabled on touch screens and when the visitor prefers reduced motion.
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = ref.current;
    if (!fine || reduced || !el) return;
    el.hidden = false;
    let x = -100, y = -100, cx = x, cy = y, raf = 0;
    const label = el.querySelector('.lq-cursor__label') as HTMLElement;
    const loop = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const t = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor]');
      const dark = (e.target as HTMLElement | null)?.closest('.on-dark');
      if (t?.dataset.cursor) { el.dataset.label = '1'; label.textContent = t.dataset.cursor; } else { delete el.dataset.label; }
      if (dark) el.dataset.dark = '1'; else delete el.dataset.dark;
    };
    const leave = () => { x = -100; y = -100; };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); };
  }, []);
  return <div ref={ref} className="lq-cursor" hidden aria-hidden><div className="lq-cursor__dot" /><span className="lq-cursor__label" /></div>;
}

// Subtle magnetic pull for primary buttons (fine pointers only).
export function useMagnetic<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.12}px, ${(e.clientY - r.top - r.height / 2) * 0.2}px)`;
    };
    const reset = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', reset);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', reset); };
  }, []);
  return ref;
}
