import React, { Suspense, lazy, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bot,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  Headphones,
} from 'lucide-react';
import { RevealBlock } from '@/components/common/MotionPrimitives';
import { cn } from '@/utils/cn';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const HowItWorksMorphCanvas = lazy(
  () => import('@/components/website/HowItWorksMorphCanvas')
);

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Explore Services',
    icon: Compass,
    summary: 'Review structured corporate service categories, deliverables, and indicative timelines.',
    detail:
      'Filter services by operational area and inspect full deliverable scopes in the interactive service drawer without leaving the landing page.',
  },
  {
    step: '02',
    title: 'Select a Service',
    icon: CheckCircle2,
    summary: 'Choose the engagement package aligned with your business priorities.',
    detail:
      'Proceed directly to the dedicated checkout interface with your selected service pre-loaded and billing details verified.',
  },
  {
    step: '03',
    title: 'Complete Payment',
    icon: CreditCard,
    summary: 'Authorize payment securely with backend-confirmed verification.',
    detail:
      'Order totals and taxes are calculated server-side. Once the backend verifies payment completion, onboarding unlocks automatically.',
  },
  {
    step: '04',
    title: 'Answer Five Questions',
    icon: ClipboardList,
    summary: 'Complete the deterministic five-question corporate intake workflow.',
    detail:
      'Provide your company name, industry, primary requirements, expected outcome, and preferred timeline—with automatic progress persistence.',
  },
  {
    step: '05',
    title: 'Connect with AI Assistant (if approved)',
    icon: Bot,
    summary: 'Continue in the corporate AI conversation portal where enabled.',
    detail:
      'When approved and enabled by Novaline Labs, ask clarifying questions, review preparation checklists, or escalate directly to a human specialist.',
  },
  {
    step: '06',
    title: 'Receive Service Assistance',
    icon: Headphones,
    summary: 'Your advisory team initiates structured delivery from your CRM dossier.',
    detail:
      'All onboarding responses, order verification records, and conversation transcripts are synchronized with our corporate CRM team.',
  },
];

export const HowItWorksSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotionPreference();
  const activeStep = WORKFLOW_STEPS[activeIndex];

  return (
    <section id="how-it-works" className="border-b border-slate-200 bg-slate-50 py-20 lg:py-28">
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <RevealBlock className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-corporate-blue">
            04 / Client Journey
          </p>
          <h2 className="font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            How It Works
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            A six-stage engagement lifecycle ensuring every service order transitions seamlessly
            into structured onboarding and dedicated assistance.
          </p>
        </RevealBlock>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 grid gap-3 sm:grid-cols-2">
            {WORKFLOW_STEPS.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === activeIndex;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-pressed={isSelected}
                  className={cn(
                    'relative flex flex-col items-start border p-5 text-left transition-colors duration-150',
                    isSelected
                      ? 'border-navy-900 bg-white shadow-card'
                      : 'border-slate-200 bg-white/80 hover:border-slate-400 hover:bg-white'
                  )}
                >
                  {isSelected && !reducedMotion && (
                    <motion.span
                      layoutId="how-it-works-active-border"
                      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1 bg-corporate-blue"
                    />
                  )}
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={cn(
                        'font-display text-xs font-bold uppercase tracking-widest',
                        isSelected ? 'text-corporate-blue' : 'text-slate-400'
                      )}
                    >
                      Step {item.step}
                    </span>
                    <Icon
                      className={cn('h-4 w-4', isSelected ? 'text-navy-900' : 'text-slate-400')}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-navy-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-navy-800 bg-[radial-gradient(ellipse_at_top,#0C1C3D_0%,#050C1D_58%,#030712_100%)] p-7 text-white shadow-elevated">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-950/60 px-3 py-1 text-xs font-semibold text-blue-300">
                  Stage {activeStep.step} of 06
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
                  3D Live Morph
                </span>
              </div>

              {/* Persistent Live 3D Morphing Metallic Stage */}
              <div className="relative my-5 h-[230px] w-full sm:h-[250px]">
                <Suspense fallback={null}>
                  <HowItWorksMorphCanvas activeIndex={activeIndex} />
                </Suspense>
              </div>

              <motion.div
                key={activeStep.step}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <h3 className="font-display text-2xl font-bold text-white">
                  {activeStep.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{activeStep.detail}</p>
              </motion.div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Journey Progression
                </p>
                <div className="mt-3 flex items-center gap-1.5">
                  {WORKFLOW_STEPS.map((s, idx) => (
                    <button
                      key={s.step}
                      type="button"
                      aria-label={`Select step ${idx + 1}: ${s.title}`}
                      onClick={() => setActiveIndex(idx)}
                      className={cn(
                        'h-2 flex-1 rounded-full transition-colors duration-200',
                        idx <= activeIndex ? 'bg-[#3B82F6]' : 'bg-white/15 hover:bg-white/25'
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
