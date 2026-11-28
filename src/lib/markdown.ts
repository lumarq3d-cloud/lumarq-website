import 'server-only';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

// Content written in the dashboard is Markdown. It is converted to HTML and then sanitised,
// so even a compromised admin account cannot inject scripts into public pages.
export function renderMarkdown(md: string): string {
  const html = marked.parse(md || '', { async: false, gfm: true, breaks: false }) as string;
  return sanitizeHtml(html, {
    allowedTags: ['h2', 'h3', 'h4', 'p', 'a', 'ul', 'ol', 'li', 'strong', 'em', 'blockquote', 'img', 'br', 'hr', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code'],
    allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'title', 'width', 'height', 'loading'] },
    allowedSchemes: ['https', 'http', 'mailto'],
    transformTags: {
      a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, rel: 'noopener noreferrer', ...(attribs.href?.startsWith('http') ? { target: '_blank' } : {}) } }),
      img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
      h1: 'h2',
    },
  });
}

export function readingMinutes(md: string) {
  return Math.max(1, Math.round((md || '').split(/\s+/).filter(Boolean).length / 220));
}

export function plainExcerpt(md: string, max = 160) {
  const text = (md || '').replace(/[#*_>`\[\]\(\)!-]/g, '').replace(/\s+/g, ' ').trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
}
