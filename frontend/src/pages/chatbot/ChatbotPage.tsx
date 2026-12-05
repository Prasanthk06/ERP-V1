import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  LayoutGrid,
  Monitor,
  MousePointer2,
  Printer,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { LiveSupportPanel } from '@/components/support/LiveSupportPanel';
import { guestOnboardingService } from '@/services/onboarding.service';
import type {
  GuestIntake,
  GuestRegistration,
  GuestSupportSession,
  SupportMode,
} from '@/services/onboarding.service';

// ==================== TYPES ====================

type QuestionField = keyof GuestIntake;

interface IntakeQuestion {
  field: QuestionField;
  prompt: string;
  helper: string;
  placeholder: string;
  inputType: string;
}

interface AnswerRecord {
  field: QuestionField;
  prompt: string;
  answer: string;
}

// ==================== FIVE QUESTIONS ====================

const QUESTIONS: IntakeQuestion[] = [
  {
    field: 'name',
    prompt: 'What is your full name?',
    helper: 'Enter your full legal or business contact name.',
    placeholder: 'Enter your full name...',
    inputType: 'text',
  },
  {
    field: 'email',
    prompt: 'What is your email address?',
    helper: 'Case confirmation and invoice links will be delivered here.',
    placeholder: 'example@email.com',
    inputType: 'email',
  },
  {
    field: 'phone',
    prompt: 'What is your contact number?',
    helper: 'Enter your 10-digit US or Canadian phone number.',
    placeholder: '2025550123',
    inputType: 'tel',
  },
  {
    field: 'category',
    prompt: 'Which service do you require assistance with?',
    helper: 'Select Printer, Server, or Wi-Fi support below.',
    placeholder: 'Select a service',
    inputType: 'select',
  },
  {
  field: 'issue',
  prompt: 'Please describe the technical issue you are experiencing. (Optional)',
  helper: 'If you are unsure about the issue, skip this question. Our technical specialist will assist you.',
  placeholder: 'Describe your technical issue (optional)...',
  inputType: 'textarea',
 },
];

const SERVICE_CATEGORIES = [
  {
    value: 'PRINTER',
    label: 'Printer Support',
    detail: 'Spooler & print queues',
    icon: Printer,
  },
  {
    value: 'SERVER',
    label: 'Server Support',
    detail: 'Runtime & server health',
    icon: Server,
  },
  {
    value: 'WIFI',
    label: 'Wi-Fi Support',
    detail: 'Access points & VLAN',
    icon: Wifi,
  },
] as const;

const FOOTER_TOPIC_PILLS = [
  { label: 'Printer Queues', icon: Printer },
  { label: 'Server Triage', icon: Server },
  { label: 'Wi-Fi & VLAN', icon: Wifi },
  { label: 'Diagnosis First', icon: FileText },
  { label: 'No Upfront Fee', icon: ShieldCheck },
] as const;

// ==================== SUPPORT MODES ====================

const SUPPORT_MODES = [
  {
    value: 'VOICE' as const,
    title: 'Voice Assistance',
    description: 'Speak directly with our assigned support specialist.',
    icon: Headphones,
  },
  {
    value: 'SCREEN_SHARE' as const,
    title: 'Screen Sharing',
    description: 'Share your screen in real time so our specialist can guide you.',
    icon: Monitor,
  },
  {
    value: 'REMOTE_ACCESS' as const,
    title: 'Remote Assistance',
    description: 'Request hands-on resolution via approved remote tools.',
    icon: MousePointer2,
  },
];

// ==================== VALIDATION ====================

function validateAnswer(field: QuestionField, value: string): string | null {
  switch (field) {
    case 'name':
      if (value.length < 2 || value.length > 100) {
        return 'Enter a valid full name.';
      }
      break;
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return 'Enter a valid email address.';
      }
      break;
    case 'phone':
      if (!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(value)) {
         return 'Enter a valid 10-digit US or Canadian phone number.';
      }
      break;
    case 'category':
      if (!['PRINTER', 'SERVER', 'WIFI'].includes(value)) {
        return 'Please select a valid service category.';
      }
      break;
    case 'issue':
      if (value.length > 0 && (value.length < 5 || value.length > 5000)) 
        {
          return 'Describe your issue using 5 to 5000 characters or skip this question.';
        }
  break;
  }

  return null;
}

function formatAnswerDisplay(record: AnswerRecord): string {
  if (record.field === 'category') {
    const match = SERVICE_CATEGORIES.find((cat) => cat.value === record.answer);
    return match ? `${match.label} (${match.value})` : record.answer;
  }
  return record.answer;
}

// ==================== CONCIERGE MASCOT SVG ====================

const ConciergeAvatar: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'lg' }) => {
  if (size === 'sm') {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="6" y="7" width="20" height="15" rx="6" fill="#2563EB" />
        <rect x="9.5" y="11" width="13" height="7" rx="2.5" fill="#0B1B35" />
        <circle cx="13.5" cy="14.5" r="1.4" fill="#60A5FA" />
        <circle cx="18.5" cy="14.5" r="1.4" fill="#60A5FA" />
        <path d="M12 24H20" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      width="86"
      height="88"
      viewBox="0 0 96 98"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Left & Right Headset Fins */}
      <path d="M26 52C17 55 15 68 20 75C23 79 29 76 31 69L26 52Z" fill="#4F6EF7" />
      <path d="M70 52C79 55 81 68 76 75C73 79 67 76 65 69L70 52Z" fill="#4F6EF7" />
      {/* Body */}
      <ellipse cx="48" cy="64" rx="21" ry="22" fill="#E8EEFA" stroke="#CBD5E1" strokeWidth="1.5" />
      <circle cx="42" cy="59" r="1.7" fill="#1E293B" />
      <circle cx="48" cy="59" r="1.7" fill="#1E293B" />
      <circle cx="54" cy="59" r="1.7" fill="#1E293B" />
      <rect x="43" y="69" width="10" height="2.4" rx="1.2" fill="#334155" />
      {/* Head Visor */}
      <rect x="27" y="16" width="42" height="28" rx="9" fill="#0B1120" />
      <rect x="31" y="20" width="34" height="20" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="1" />
      {/* Expressive Eyes */}
      <path d="M38 30C39.2 27.8 42.3 27.8 43.5 30" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M52.5 30C53.7 27.8 56.8 27.8 58 30" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
      {/* Ear Nodes */}
      <rect x="22" y="25" width="5" height="10" rx="2.5" fill="#2563EB" />
      <rect x="69" y="25" width="5" height="10" rx="2.5" fill="#2563EB" />
    </svg>
  );
};

// ==================== CHATBOT PAGE ====================

export const ChatbotPage: React.FC = () => {
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [answerInput, setAnswerInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectingMode, setSelectingMode] = useState(false);
  const [registration, setRegistration] = useState<GuestRegistration | null>(null);
  const [selectedMode, setSelectedMode] = useState<SupportMode | null>(null);
  const [session, setSession] = useState<GuestSupportSession | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(59);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  const currentQuestion = QUESTIONS[answers.length];
  const progress = registration
    ? 100
    : Math.round((answers.length / QUESTIONS.length) * 100);

  const guestToken = registration?.guestToken;
  const sessionStatus = session?.status;
  const isWaitingForAdmin = Boolean(selectedMode && (!sessionStatus || sessionStatus === 'PENDING'));

  useEffect(() => {
    if (!isWaitingForAdmin) {
      setWaitSeconds(59);
      return;
    }

    setWaitSeconds(59);
    const timer = window.setInterval(() => {
      setWaitSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isWaitingForAdmin]);

  const countdownLabel = `${String(Math.floor(waitSeconds / 60)).padStart(2, '0')}:${String(
    waitSeconds % 60
  ).padStart(2, '0')}`;

  // ==================== AUTO SCROLL ====================

  useEffect(() => {
    if (answers.length === 0 && !registration && !selectedMode && !sessionStatus) {
      return;
    }
    const container = scrollContainerRef.current;
    if (container) {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [answers.length, registration, selectedMode, sessionStatus]);

  // ==================== SUBMIT ANSWER ====================

  const handleSubmitAnswer = async ( event: React.FormEvent, skipIssue = false) => 
    {
    event.preventDefault();

    if (!currentQuestion || busyRef.current) {
      return;
    }

    const value = currentQuestion.field === 'phone'
    ? `+1${answerInput.trim()}`
    : currentQuestion.field === 'issue'
      ? skipIssue || !answerInput.trim()
        ? 'Customer did not specify the technical issue. Diagnosis required.'
        : answerInput.trim()
      : answerInput.trim();


    const validationError = validateAnswer(currentQuestion.field, value);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);

    const updatedAnswers: AnswerRecord[] = [
      ...answers,
      {
        field: currentQuestion.field,
        prompt: currentQuestion.prompt,
        answer: value,
      },
    ];

    if (updatedAnswers.length < QUESTIONS.length) {
      setAnswers(updatedAnswers);
      setAnswerInput('');
      return;
    }

    busyRef.current = true;
    setSubmitting(true);

    try {
      const fields = Object.fromEntries(
        updatedAnswers.map((answer) => [answer.field, answer.answer])
      );

      const payload: GuestIntake = {
        name: fields.name,
        email: fields.email,
        phone: fields.phone,
        category: fields.category as GuestIntake['category'],
        issue: fields.issue,
      };

      const result = await guestOnboardingService.submit(payload);
      setRegistration(result);
      setAnswers(updatedAnswers);
      setAnswerInput('');
      toast.success('Customer registration completed successfully.');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to register customer. Please retry.';
      setError(message);
    } finally {
      setSubmitting(false);
      busyRef.current = false;
    }
  };

  // ==================== SELECT SUPPORT MODE ====================

  const handleSelectMode = async (mode: SupportMode) => {
    if (!registration || busyRef.current || selectedMode) {
      return;
    }

    busyRef.current = true;
    setSelectingMode(true);
    setError(null);

    try {
      await guestOnboardingService.selectMode(registration.guestToken, mode);
      setSelectedMode(mode);
      toast.success('Support request submitted successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to select support mode.');
    } finally {
      setSelectingMode(false);
      busyRef.current = false;
    }
  };

  // ==================== CHECK EMPLOYEE ASSIGNMENT ====================

  useEffect(() => {
    if (!guestToken || !selectedMode || sessionStatus === 'CLOSED') {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    let stopped = false;

    const checkSession = async () => {
      if (inFlight || stopped || cancelled) {
        return;
      }

      inFlight = true;

      try {
        const result = await guestOnboardingService.getSession(guestToken);
        if (!cancelled) {
          setSession(result);
          setSessionError(null);

          if (result.status === 'CLOSED') {
            stopped = true;
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSessionError(
            err instanceof Error ? err.message : 'Unable to check support status.'
          );
          stopped = true;
        }
      } finally {
        inFlight = false;
      }
    };

    void checkSession();
    const interval = window.setInterval(checkSession, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [guestToken, selectedMode, sessionStatus]);

  // ==================== MANUAL SESSION REFRESH ====================

  const refreshSession = async () => {
    if (!guestToken) return;

    try {
      const result = await guestOnboardingService.getSession(guestToken);
      setSession(result);
      setSessionError(null);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : 'Unable to refresh support status.'
      );
    }
  };

  // ==================== USER INTERFACE ====================

  const showWelcomeMascot = !registration && answers.length === 0;

  return (
    <div className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-white">
      <div className="flex min-h-0 w-full flex-1 overflow-hidden bg-white">
        {/* MAIN WORKSPACE CANVAS */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-[radial-gradient(circle_at_85%_20%,rgba(253,230,210,0.45),rgba(224,235,255,0.4)_35%,rgba(255,255,255,1)_72%)]">
          {/* TOP HEADER BAR */}
          <header className="shrink-0">
            <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-7">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-4 py-2 shadow-2xs">
                <ConciergeAvatar size="sm" />
                <span className="text-sm font-semibold text-slate-800">
                  Technical Support Desk
                </span>
              </div>

              <span className="hidden font-display text-sm font-semibold text-slate-700 sm:inline-block">
                Lin &amp; S Support
              </span>

              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B1120] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
              >
                <span>Back to Site</span>
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div
              className="h-[2px] w-full bg-slate-100"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </header>

          {/* CONVERSATION & INTAKE STREAM */}
          <div
            ref={scrollContainerRef}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-8"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
              {/* HERO MASCOT GREETING (ON INITIAL VIEW) */}
              {showWelcomeMascot && (
                <div className="my-auto flex flex-col items-center py-6 text-center">
                  <p className="font-display text-3xl tracking-tight sm:text-4xl">
                    <span className="font-normal text-slate-400">Welcome to Lin &amp; S</span>{' '}
                    <span className="font-semibold text-slate-900">
                      Ready to Resolve Your Issue?
                    </span>
                  </p>

                  <div className="relative mt-9 flex items-center justify-center">
                    <div className="hidden -translate-x-5 -translate-y-4 items-center gap-2 rounded-full border border-slate-100 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 shadow-[0_6px_20px_-6px_rgba(15,23,42,0.12)] sm:inline-flex">
                      <ConciergeAvatar size="sm" />
                      <span>No upfront payment needed</span>
                    </div>

                    <div className="mx-2 shrink-0">
                      <ConciergeAvatar size="lg" />
                    </div>

                    <div className="hidden translate-x-5 -translate-y-8 items-center gap-2 rounded-full border border-slate-100 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 shadow-[0_6px_20px_-6px_rgba(15,23,42,0.12)] sm:inline-flex">
                      <ConciergeAvatar size="sm" />
                      <span>Hey there! Need support?</span>
                    </div>
                  </div>
                </div>
              )}

              {/* MESSAGE HISTORY */}
              <div className={`${showWelcomeMascot ? 'mt-4' : 'mt-auto'} space-y-4`}>
                {answers.map((answer, index) => (
                  <React.Fragment key={answer.field}>
                    <div className="flex justify-start">
                      <div className="max-w-[82%] rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white/90 px-5 py-3 shadow-2xs">
                        <p className="font-mono text-xs font-medium uppercase tracking-wider text-slate-400">
                          Question {index + 1} of 5
                        </p>
                        <p className="mt-1 text-base font-medium text-slate-800">
                          {answer.prompt}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <div className="max-w-[78%] break-words rounded-2xl rounded-br-sm bg-[#0B1120] px-5 py-3 text-base text-white shadow-sm">
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {formatAnswerDisplay(answer)}
                        </p>
                        <div className="mt-1.5 flex items-center justify-end gap-1 text-xs text-slate-300">
                          <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                          <span>Recorded</span>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}

                {/* ACTIVE STEP PROMPT ABOVE COMPOSER WHEN PROGRESSING */}
                {!registration && currentQuestion && answers.length > 0 && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-blue-200/80 bg-white/95 px-5 py-3.5 shadow-sm">
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                        Step {answers.length + 1} of 5
                      </p>
                      <p className="mt-1 text-base font-semibold text-slate-900 sm:text-lg">
                        {currentQuestion.prompt}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">{currentQuestion.helper}</p>
                    </div>
                  </div>
                )}

                {/* REGISTRATION CONFIRMATION */}
                {registration && (
                  <div className="rounded-2xl border border-emerald-200 bg-white/95 p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
                            Verified Intake Ticket
                          </p>
                          <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                            Registration Successful
                          </h2>
                          <p className="mt-1 text-sm text-slate-600">
                            Thank you, {registration.customerName}. Your request is registered.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#0B1120] px-4 py-2.5 text-white">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                          Customer Reference
                        </p>
                        <p className="font-mono text-xl font-bold tracking-widest text-white">
                          {registration.customerNumber}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ASSISTANCE METHOD SELECTION */}
                {registration && !selectedMode && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-2xs">
                      <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                        Assistance Mode
                      </p>
                      <h2 className="mt-0.5 font-display text-base font-bold text-slate-900">
                        Select Your Assistance Method
                      </h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      {SUPPORT_MODES.map((mode) => {
                        const Icon = mode.icon;
                        return (
                          <button
                            key={mode.value}
                            type="button"
                            disabled={selectingMode}
                            onClick={() => handleSelectMode(mode.value)}
                            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:border-[#2563EB] disabled:opacity-50"
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-[#2563EB]">
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <p className="mt-3 text-sm font-bold text-slate-900">{mode.title}</p>
                            <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                              {mode.description}
                            </p>
                            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                              <span>Select</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectingMode && (
                      <p className="text-sm font-medium text-slate-500">
                        Submitting your support request...
                      </p>
                    )}
                  </div>
                )}

                {/* WAITING FOR ADMIN ASSIGNMENT */}
                {selectedMode && (!session || session.status === 'PENDING') && (
                  <div className="rounded-2xl border border-blue-200 bg-white/95 p-6 text-center shadow-sm">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#2563EB]">
                      <Clock className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      Awaiting Admin Assignment
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                      Waiting for a Support Employee
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
                      Your request is in the queue and awaiting Admin assignment to an
                      available support specialist.
                    </p>

                    <div className="mx-auto mt-4 inline-flex flex-col items-center rounded-2xl border border-blue-100 bg-[#F6F8FC] px-6 py-3">
                      <span
                        aria-live="off"
                        className="font-mono text-2xl font-bold tracking-widest text-[#0B1120] tabular-nums"
                      >
                        {countdownLabel}
                      </span>
                      <span className="mt-1 text-xs font-medium text-slate-500">
                        {waitSeconds > 0
                          ? 'Estimated assignment countdown'
                          : 'Queue extended — awaiting admin dispatch'}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-xs font-medium text-slate-700">
                        Mode: {selectedMode.replaceAll('_', ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={refreshSession}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2563EB] transition-colors hover:border-[#2563EB]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Check Status</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* EMPLOYEE ASSIGNED & LIVE WORKSPACE */}
                {session?.status === 'ACTIVE' && (
                  <div className="rounded-2xl border border-emerald-200 bg-white/95 p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                          <Headphones className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#059669]">
                            Specialist Assigned
                          </p>
                          <h2 className="font-display text-base font-bold text-slate-900">
                            Support Employee Assigned
                          </h2>
                          <p className="text-xs text-slate-600">
                            {session.agent?.name ?? 'A technical support employee'} has been
                            assigned to your session.
                          </p>
                        </div>
                      </div>
                    </div>

                    {registration && selectedMode && (
                      <div className="mt-4">
                        <LiveSupportPanel
                          sessionId={registration.sessionId}
                          guestToken={registration.guestToken}
                          agentName={session.agent?.name ?? 'Technical Support'}
                          mode={selectedMode}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* CLOSED SESSION */}
                {session?.status === 'CLOSED' && (
                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <h2 className="font-display text-base font-bold text-slate-900">
                            Support Session Completed
                          </h2>
                          <p className="text-xs text-slate-600">
                            Thank you for choosing Lin &amp; S Corporation.
                          </p>
                        </div>
                      </div>

                      <Link
                        to="/"
                        className="rounded-xl bg-[#0B1120] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
                      >
                        Return to Home
                      </Link>
                    </div>
                  </div>
                )}

                {/* ERRORS */}
                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {sessionError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
                  >
                    <p>{sessionError}</p>
                    <button
                      type="button"
                      onClick={refreshSession}
                      className="mt-2 font-semibold underline"
                    >
                      Refresh Support Status
                    </button>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>
          </div>

          {/* TWO-TIER SIGNATURE COMPOSER & QUICK TOPIC PILLS */}
          {!registration && currentQuestion && (
            <div className="shrink-0 px-4 pb-5 pt-2 sm:px-8">
              <div className="mx-auto max-w-3xl">
                {/* TOP INFO STRIP ATTACHED TO COMPOSER */}
                <div className="flex items-center justify-between gap-3 rounded-t-2xl border border-b-0 border-slate-200/80 bg-[#F6F8FC] px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                    <h1 className="truncate text-sm font-medium text-slate-700">
                      Question {answers.length + 1} of 5 • {currentQuestion.prompt}
                    </h1>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-1 font-mono text-xs font-semibold text-white tabular-nums">
                    {progress}% Ready
                  </span>
                </div>

                {/* MAIN WHITE COMPOSER CARD */}
                <form
                  onSubmit={(event) => handleSubmitAnswer(event)}
                  className="rounded-b-2xl rounded-t-none border border-slate-200 bg-white p-3.5 shadow-[0_12px_36px_-14px_rgba(15,23,42,0.14)] focus-within:border-[#2563EB]"
                >
                  
                <div className="flex items-start gap-2.5 px-1 py-1.5">

                  <Sparkles
                    className="mt-1.5 h-5 w-5 shrink-0 text-[#2563EB]"
                    aria-hidden="true"
                  />

                  {/* ==================== PHONE INPUT ==================== */}

                  {currentQuestion.field === 'phone' ? (

                    <div className="flex w-full min-w-0 items-center gap-3">

                      {/* Fixed country code */}

                      <div className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">

                        <span className="text-sm" aria-hidden="true">
                          🇺🇸 🇨🇦
                        </span>

                        <span className="text-sm font-semibold text-slate-900">
                          +1
                        </span>

                      </div>

                      {/* Phone number input */}

                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={answerInput}
                        disabled={submitting}
                        aria-label={currentQuestion.prompt}
                        placeholder="2025550123"
                        onChange={(event) => {

                          const raw = event.target.value.trim();

                          // Reject unsupported international prefixes.
                          if (raw.startsWith('+') && !raw.startsWith('+1')) {
                            setError('Only +1 phone numbers are supported.');
                            return;
                          }

                          let digits = raw.replace(/\D/g, '');

                          // Handle a pasted number containing +1.
                          if (raw.startsWith('+1')) {
                            digits = digits.slice(1);
                          } else if (
                            digits.length === 11 &&
                            digits.startsWith('1')
                          ) {
                            digits = digits.slice(1);
                          }

                          if (digits.length > 10) {
                            setError('Phone number must contain exactly 10 digits.');
                            return;
                          }

                          setAnswerInput(digits);
                          setError(null);

                        }}
                        className="min-w-0 w-full bg-transparent py-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
                      />

                      {/* Digit counter */}

                      <span className="shrink-0 text-xs font-medium text-slate-400">
                        {answerInput.length}/10
                      </span>

                    </div>

                  ) : currentQuestion.inputType === 'select' ? (

                    /* ==================== SERVICE SELECTION ==================== */

                    <select
                      value={answerInput}
                      disabled={submitting}
                      aria-label={currentQuestion.prompt}
                      onChange={(event) => {
                        setAnswerInput(event.target.value);
                        setError(null);
                      }}
                      className="w-full bg-transparent py-1 text-base text-slate-900 focus:outline-none"
                    >

                      <option value="">Select a service...</option>
                      <option value="PRINTER">Printer Support</option>
                      <option value="SERVER">Server Support</option>
                      <option value="WIFI">Wi-Fi Support</option>

                    </select>

                  ) : currentQuestion.inputType === 'textarea' ? (

                    /* ==================== ISSUE DESCRIPTION ==================== */

                    <textarea
                      rows={2}
                      value={answerInput}
                      disabled={submitting}
                      aria-label={currentQuestion.prompt}
                      placeholder={currentQuestion.placeholder}
                      onChange={(event) => {
                        setAnswerInput(event.target.value);
                        setError(null);
                      }}
                      className="w-full resize-none bg-transparent py-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />

                  ) : (

                    /* ==================== NAME AND EMAIL ==================== */

                    <input
                      type={currentQuestion.inputType}
                      value={answerInput}
                      disabled={submitting}
                      aria-label={currentQuestion.prompt}
                      placeholder={currentQuestion.placeholder}
                      onChange={(event) => {
                        setAnswerInput(event.target.value);
                        setError(null);
                      }}
                      className="w-full bg-transparent py-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />

                  )}

                </div>


                  {/* COMPOSER BOTTOM TOOLBAR */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentQuestion.inputType === 'select' ? (
                        SERVICE_CATEGORIES.map((cat) => {
                          const Icon = cat.icon;
                          const selected = answerInput === cat.value;
                          return (
                            <button
                              key={cat.value}
                              type="button"
                              disabled={submitting}
                              onClick={() => {
                                setAnswerInput(cat.value);
                                setError(null);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                                selected
                                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                                  : 'border-slate-200 bg-[#FAFBFD] text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{cat.label}</span>
                            </button>
                          );
                        })
                      ) : (
                        <span className="px-1 text-xs text-slate-500 sm:text-sm">
                          {currentQuestion.helper}
                        </span>
                      )}
                    </div>

                    
                    <div className="flex flex-wrap items-center gap-2">

                      {/* Skip button for optional technical issue */}
                      {currentQuestion.field === 'issue' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={(event) => {
                            void handleSubmitAnswer(event, true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#2563EB] disabled:opacity-50"
                        >
                          Skip &amp; Continue

                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      {/* Existing live support icon */}
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#334155] text-white"
                        title="Voice & live support enabled after triage"
                      >
                        <Headphones className="h-4 w-4" />
                      </span>

                      {/* Submit answer */}
                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          !answerInput.trim() ||
                          (
                            currentQuestion.field === 'phone' &&
                            !/^[2-9]\d{2}[2-9]\d{6}$/.test(answerInput)
                          )
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#2563EB] text-white transition-colors hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />

                        <span className="sr-only">
                          {answers.length === 4
                            ? 'Complete Registration'
                            : 'Submit Answer'}
                        </span>
                      </button>

                    </div>

                  </div>
                </form>

                {/* BOTTOM TOPIC PILLS ROW MATCHING TEMPLATE */}
                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  {FOOTER_TOPIC_PILLS.map((pill) => {
                    const PillIcon = pill.icon;
                    return (
                      <span
                        key={pill.label}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs sm:text-[13px]"
                      >
                        <PillIcon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{pill.label}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
