import { renderMarkdown } from '@/lib/markdown';
export function Prose({ markdown, className = '' }: { markdown: string; className?: string }) {
  return <div className={`prose-lq ${className}`} dangerouslySetInnerHTML={{ __html: renderMarkdown(markdown) }} />;
}
