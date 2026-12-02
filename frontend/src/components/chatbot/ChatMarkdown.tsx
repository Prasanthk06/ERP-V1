import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface ChatMarkdownProps {
  content: string;
}

/**
 * Safely renders assistant Markdown without enabling raw HTML execution.
 */
export const ChatMarkdown: React.FC<ChatMarkdownProps> = ({ content }) => {
  return (
    <div className="prose prose-sm max-w-none text-slate-800 prose-headings:font-display prose-headings:text-navy-900 prose-strong:text-navy-900 prose-code:rounded-sm prose-code:bg-slate-100 prose-code:px-1 prose-code:py-0.5 prose-code:text-xs prose-blockquote:border-l-2 prose-blockquote:border-corporate-blue prose-blockquote:pl-3 prose-blockquote:text-slate-600">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
};
