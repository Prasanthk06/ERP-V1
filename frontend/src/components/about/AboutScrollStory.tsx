import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ABOUT_STORY_CHAPTERS, type StoryChapter } from '@/constants/about.data';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/utils/cn';

interface ChapterCardProps {
  chapter: StoryChapter;
  isActive: boolean;
  onActivate: () => void;
}

const ChapterCard: React.FC<ChapterCardProps> = ({ chapter, isActive, onActivate }) => {
  return (
    <article
      id={`story-${chapter.id}`}
      onMouseEnter={onActivate}
      onClick={onActivate}
      className={cn(
        'about-seq-item cursor-pointer rounded-[24px] border p-7 transition-all duration-300 sm:p-8',
        isActive
          ? 'border-[#14243B] bg-white shadow-[0_20px_48px_-22px_rgba(20,36,59,0.16)]'
          : 'border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-white'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
          <span>{chapter.code}</span>
          <span aria-hidden="true">/</span>
          <span>{chapter.eyebrow}</span>
        </span>
        <span className="rounded-full border border-[#DCE5F0] bg-[#EFF6FF] px-3 py-1 text-[11px] font-semibold text-[#14243B]">
          {chapter.metricValue}
        </span>
      </div>

      <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#14243B]">
        {chapter.title}
      </h3>
      <p className="mt-2.5 text-sm font-medium leading-relaxed text-[#1E293B] sm:text-base">
        {chapter.summary}
      </p>
      <p className="mt-2.5 text-sm leading-relaxed text-[#64748B]">{chapter.detail}</p>

      <div className="mt-5 grid gap-2 border-t border-[#E5E7EB] pt-4 sm:grid-cols-3">
        {chapter.checkpoints.map((cp) => (
          <div key={cp} className="flex items-start gap-2 text-xs text-[#334155]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2855FF]" aria-hidden="true" />
            <span>{cp}</span>
          </div>
        ))}
      </div>
    </article>
  );
};

export const AboutScrollStory: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotion();
  const activeChapter = ABOUT_STORY_CHAPTERS[activeIndex] ?? ABOUT_STORY_CHAPTERS[0];

  const handleSelectChapter = (idx: number, chapterId: string) => {
    setActiveIndex(idx);
    const el = document.getElementById(`story-${chapterId}`);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }
  };

  return (
    <section
      id="about-operating-story"
      className="border-b border-[#E5E7EB] bg-white py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="about-scroll-reveal flex flex-col justify-between gap-6 border-b border-[#E5E7EB] pb-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
              02 / Operating Philosophy
            </p>
            <h2 className="mt-3 font-editorial-sans text-3xl font-light tracking-[-0.02em] text-[#14243B] sm:text-5xl">
              How our institution works in practice.
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Operating thesis chapters">
            {ABOUT_STORY_CHAPTERS.map((chapter, idx) => (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                onClick={() => handleSelectChapter(idx, chapter.id)}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition-all',
                  activeIndex === idx
                    ? 'border-[#14243B] bg-[#14243B] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#64748B] hover:border-[#14243B] hover:text-[#14243B]'
                )}
              >
                {chapter.code}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Anchored Architectural Summary Card (stationary, no downward drift) */}
          <div className="about-scroll-reveal lg:col-span-4">
            <div className="about-dossier-surface rounded-[26px] border border-[#1E293B] p-7 text-white sm:p-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C9E0FF]">
                <span>Principle {activeChapter.code} / 04</span>
                <span>{activeChapter.metricLabel}</span>
              </div>

              <h3 className="mt-5 font-display text-2xl font-bold text-white">
                {activeChapter.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{activeChapter.detail}</p>

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#60A5FA]">
                  Primary Governance Artifact
                </p>
                <p className="mt-1 font-display text-sm font-semibold text-white">
                  {activeChapter.deliverable}
                </p>
              </div>

              <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
                {ABOUT_STORY_CHAPTERS.map((chapter, idx) => (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => handleSelectChapter(idx, chapter.id)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs transition-colors',
                      activeIndex === idx
                        ? 'bg-[#2855FF] font-semibold text-white'
                        : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-white'
                    )}
                  >
                    <span>
                      {chapter.code} — {chapter.eyebrow}
                    </span>
                    <span className="font-mono text-[10px]">{chapter.metricValue}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right sequential one-by-one information cards */}
          <div className="space-y-6 lg:col-span-8">
            {ABOUT_STORY_CHAPTERS.map((chapter, idx) => (
              <ChapterCard
                key={chapter.id}
                chapter={chapter}
                isActive={activeIndex === idx}
                onActivate={() => setActiveIndex(idx)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
