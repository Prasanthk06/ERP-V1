import React, { Suspense, lazy, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  Headphones,
  Receipt,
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
    summary:
      'Explore our professional services and identify the assistance your business requires.',
    detail:
      'Browse our available service categories, review their capabilities, and identify the right solution for your business requirements.',
  },
  {
    step: '02',
    title: 'Select a Service',
    icon: CheckCircle2,
    summary:
      'Choose your required service and initiate a support request without upfront payment.',
    detail:
      'Select the service that matches your requirements and proceed to our dedicated support interface without making an advance payment.',
  },
  {
    step: '03',
    title: 'Answer Five Questions',
    icon: ClipboardList,
    summary:
      'Provide your contact information, service requirements, and issue description.',
    detail:
      'Complete five simple questions covering your name, email address, contact number, required service, and a description of the issue. Your information is securely recorded for the assigned technician.',
  },
  {
    step: '04',
    title: 'Connect with a Technician',
    icon: Headphones,
    summary:
      'Connect with a human specialist for live assistance and technical diagnosis.',
    detail:
      'An available technician reviews your submitted information and provides personalized assistance. Live voice communication and screen sharing can be used, where applicable, to understand and diagnose the issue.',
  },
  {
    step: '05',
    title: 'Receive Your Invoice',
    icon: Receipt,
    summary:
      'Receive an itemized invoice with transparent pricing and a defined payment deadline.',
    detail:
      'Following the technical assessment, your technician prepares an itemized invoice, confirms the service charges, and sets the payment validity period. A secure invoice link is sent to your registered email address.',
  },
  {
    step: '06',
    title: 'Complete Secure Payment',
    icon: CreditCard,
    summary:
      'Complete your payment securely using PayPal or a supported debit or credit card.',
    detail:
      'Review your invoice and complete payment before the specified deadline through our secure payment interface. Once the payment is verified, your transaction is recorded and a payment confirmation is provided.',
  },
];

export const HowItWorksSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotionPreference();
  const activeStep = WORKFLOW_STEPS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="border-b border-slate-200 bg-slate-50 py-20 lg:py-28"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">

        <RevealBlock className="max-w-2xl space-y-3">

          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-corporate-blue">
            04 / Client Journey
          </p>

          <h2 className="font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            How It Works
          </h2>

          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            A seamless six-stage service journey, from exploring
            our solutions and connecting with a dedicated technician
            to transparent invoicing and secure payment.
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
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 34,
                      }}
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1 bg-corporate-blue"
                    />
                  )}

                  <div className="flex w-full items-center justify-between">

                    <span
                      className={cn(
                        'font-display text-xs font-bold uppercase tracking-widest',
                        isSelected
                          ? 'text-corporate-blue'
                          : 'text-slate-400'
                      )}
                    >
                      Step {item.step}
                    </span>

                    <Icon
                      className={cn(
                        'h-4 w-4',
                        isSelected
                          ? 'text-navy-900'
                          : 'text-slate-400'
                      )}
                      aria-hidden="true"
                    />

                  </div>

                  <h3 className="mt-3 font-display text-base font-bold text-navy-900">
                    {item.title}
                  </h3>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.summary}
                  </p>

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

                  <HowItWorksMorphCanvas
                    activeIndex={activeIndex}
                  />

                </Suspense>

              </div>

              <motion.div
                key={activeStep.step}
                initial={
                  reducedMotion
                    ? false
                    : { opacity: 0, y: 6 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >

                <h3 className="font-display text-2xl font-bold text-white">
                  {activeStep.title}
                </h3>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {activeStep.detail}
                </p>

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
                        idx <= activeIndex
                          ? 'bg-[#3B82F6]'
                          : 'bg-white/15 hover:bg-white/25'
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