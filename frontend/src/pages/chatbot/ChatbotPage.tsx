import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  Monitor,
  MousePointer2,
  Printer,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { LiveSupportPanel } from '@/components/support/LiveSupportPanel';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';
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
    helper: 'Please enter your full legal or corporate contact name.',
    placeholder: 'Enter your full name',
    inputType: 'text',
  },
  {
    field: 'email',
    prompt: 'What is your email address?',
    helper: 'We will send your case confirmation and post-diagnosis summary here.',
    placeholder: 'example@email.com',
    inputType: 'email',
  },
  {
    field: 'phone',
    prompt: 'What is your contact number?',
    helper: 'Include the international country code, for example +919876543210.',
    placeholder: '+919876543210',
    inputType: 'tel',
  },
  {
    field: 'category',
    prompt: 'Which service do you require assistance with?',
    helper: 'Choose the support domain that matches your technical issue.',
    placeholder: 'Select a service',
    inputType: 'select',
  },
  {
    field: 'issue',
    prompt: 'Please describe the technical issue you are experiencing.',
    helper: 'Share symptoms, error messages, or affected equipment details.',
    placeholder: 'Describe your issue in detail...',
    inputType: 'textarea',
  },
];

const SERVICE_CATEGORIES = [
  {
    value: 'PRINTER',
    label: 'Printer Support',
    detail: 'Spooler, drivers & queues',
    icon: Printer,
    iconStyle: 'border-indigo-200 bg-indigo-50 text-[#3730A3]',
  },
  {
    value: 'SERVER',
    label: 'Server Support',
    detail: 'Runtime, storage & node health',
    icon: Server,
    iconStyle: 'border-teal-200 bg-teal-50 text-[#0F766E]',
  },
  {
    value: 'WIFI',
    label: 'Wi-Fi Support',
    detail: 'Access points, VLAN & signal',
    icon: Wifi,
    iconStyle: 'border-amber-200 bg-amber-50 text-[#B45309]',
  },
] as const;

// ==================== SUPPORT MODES ====================

const SUPPORT_MODES = [
  {
    value: 'VOICE' as const,
    title: 'Voice Assistance',
    tag: 'Audio Channel',
    description: 'Speak directly with our technical support engineer.',
    icon: Headphones,
    accentBar: 'bg-[#3730A3]',
    iconBox: 'border-indigo-200 bg-indigo-50 text-[#3730A3]',
  },
  {
    value: 'SCREEN_SHARE' as const,
    title: 'Screen Sharing',
    tag: 'Live Screen',
    description: 'Share your screen in real time so our engineer can guide you.',
    icon: Monitor,
    accentBar: 'bg-[#2563EB]',
    iconBox: 'border-blue-200 bg-blue-50 text-[#2563EB]',
  },
  {
    value: 'REMOTE_ACCESS' as const,
    title: 'Remote Assistance',
    tag: 'Direct Control',
    description: 'Request hands-on resolution via approved remote tools.',
    icon: MousePointer2,
    accentBar: 'bg-[#059669]',
    iconBox: 'border-emerald-200 bg-emerald-50 text-[#059669]',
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
      if (!/^\+[1-9]\d{7,14}$/.test(value)) {
        return 'Include the international country code, for example +919876543210.';
      }
      break;
    case 'category':
      if (!['PRINTER', 'SERVER', 'WIFI'].includes(value)) {
        return 'Please select a valid service category.';
      }
      break;
    case 'issue':
      if (value.length < 5 || value.length > 5000) {
        return 'Describe your issue using 5 to 5000 characters.';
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

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  const currentQuestion = QUESTIONS[answers.length];
  const progress = registration
    ? 100
    : Math.round((answers.length / QUESTIONS.length) * 100);

  const guestToken = registration?.guestToken;
  const sessionStatus = session?.status;

  // ==================== AUTO SCROLL ====================

  useEffect(() => {
    if (answers.length === 0 && !registration && !selectedMode && !sessionStatus) {
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [answers.length, registration, selectedMode, sessionStatus]);

  // ==================== SUBMIT ANSWER ====================

  const handleSubmitAnswer = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!currentQuestion || busyRef.current) {
      return;
    }

    const value = answerInput.trim();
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

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F4F8]">
      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <Link to="/" aria-label="Lin and S Corporation Home">
              <BrandLogo compact />
            </Link>
            <span className="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <span className="hidden font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B1B35] sm:inline-block">
              Technical Support Desk
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-[11px] font-semibold text-[#047857] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
              <span>No Upfront Payment</span>
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1B35] transition-colors hover:border-[#0B1B35] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ARCHITECTURAL CHAT WORKSPACE */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 py-4 sm:px-6 sm:py-6">
        <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-20px_rgba(11,27,53,0.14)]">
          {/* OBSIDIAN EXECUTIVE CONCIERGE HEADER */}
          <div className="bg-[#0B1B35] text-white">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
              <div className="flex items-center gap-3.5">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                  <span
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0B1B35] bg-[#10B981]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="font-display text-sm font-bold tracking-tight text-white">
                    Lin &amp; S Technical Concierge
                  </p>
                  <p className="text-xs text-slate-300">
                    {session?.status === 'ACTIVE'
                      ? `Live session active with ${session.agent?.name ?? 'Technical Support'}`
                      : 'Direct Diagnostic Intake • Encrypted Engineer Dispatch'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <h1 className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-white tabular-nums">
                  {registration
                    ? 'Customer Registration Complete'
                    : `Question ${answers.length + 1} of 5`}
                </h1>
              </div>
            </div>

            {/* HAIRLINE EDGE PROGRESS BAR */}
            <div
              className="h-1 w-full bg-[#162B4D]"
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
          </div>

          {/* MESSAGE STREAM */}
          <div className="flex-1 space-y-6 overflow-y-auto bg-[#FAFBFD] px-5 py-7 sm:px-8">
            {/* CONCIERGE INTRO */}
            <div className="flex items-start gap-3">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B1B35] text-white">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>

              <div className="max-w-xl space-y-1">
                <span className="block px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Lin &amp; S Technical Support
                </span>
                <div className="rounded-2xl rounded-tl-sm border border-slate-200/90 bg-white px-5 py-4 shadow-[0_1px_6px_rgba(11,27,53,0.04)]">
                  <p className="text-[14.5px] leading-relaxed text-[#1E293B]">
                    Welcome to Lin &amp; S Corporation. Please answer five mandatory
                    questions so our technical support team can assist you. No upfront
                    payment is required.
                  </p>
                  <p className="mt-2.5 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-400">
                    Supported Systems: Printer • Server • Wi-Fi Infrastructure
                  </p>
                </div>
              </div>
            </div>

            {/* PREVIOUS CONVERSATION TURNS */}
            {answers.map((answer, index) => (
              <React.Fragment key={answer.field}>
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B1B35] text-white">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="max-w-lg rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_4px_rgba(11,27,53,0.03)]">
                    <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Question {index + 1} of 5
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0B1B35]">
                      {answer.prompt}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <div className="max-w-lg break-words rounded-2xl rounded-br-sm bg-[#0B1B35] px-4 py-3 text-sm text-white shadow-sm">
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {formatAnswerDisplay(answer)}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-300">
                      <Check className="h-3 w-3 text-[#34D399]" aria-hidden="true" />
                      <span>Submitted</span>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            ))}

            {/* CURRENT PROMPT */}
            {!registration && currentQuestion && (
              <div className="flex items-start gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>

                <div className="max-w-xl rounded-2xl rounded-tl-sm border border-[#2563EB]/25 bg-white px-5 py-4 shadow-[0_4px_20px_-8px_rgba(37,99,235,0.18)]">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Question {answers.length + 1} of 5
                  </span>
                  <p className="mt-1 font-display text-base font-bold text-[#0B1B35]">
                    {currentQuestion.prompt}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{currentQuestion.helper}</p>
                </div>
              </div>
            )}

            {/* REGISTRATION CONFIRMATION */}
            {registration && (
              <div className="overflow-hidden rounded-2xl border border-emerald-200 border-t-4 border-t-[#059669] bg-white p-6 shadow-subtle">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#059669]">
                        Verified Intake Ticket
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-bold text-[#0B1B35]">
                        Registration Successful
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        Thank you, {registration.customerName}. Your information has been
                        registered.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#0B1B35] px-5 py-3 text-white">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      Your Customer Reference Number
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-bold tracking-widest text-white">
                      {registration.customerNumber}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ASSISTANCE METHOD SELECTION */}
            {registration && !selectedMode && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-3.5 shadow-subtle">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      Channel Dispatch
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-[#0B1B35]">
                      Select Your Assistance Method
                    </h2>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 sm:pl-11">
                  {SUPPORT_MODES.map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        disabled={selectingMode}
                        onClick={() => handleSelectMode(mode.value)}
                        className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-5 text-left shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-card disabled:opacity-50"
                      >
                        <div className={`absolute inset-x-0 top-0 h-1 ${mode.accentBar}`} />

                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-lg border ${mode.iconBox}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>

                        <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {mode.tag}
                        </p>
                        <p className="mt-0.5 font-display text-sm font-bold text-[#0B1B35]">
                          {mode.title}
                        </p>
                        <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                          {mode.description}
                        </p>

                        <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] transition-transform group-hover:translate-x-0.5">
                          <span>Connect Now</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectingMode && (
                  <p className="pl-11 text-xs font-medium text-slate-500">
                    Submitting your support request...
                  </p>
                )}
              </div>
            )}

            {/* WAITING FOR EMPLOYEE */}
            {selectedMode && (!session || session.status === 'PENDING') && (
              <div className="overflow-hidden rounded-2xl border border-blue-200 border-t-4 border-t-[#2563EB] bg-white p-6 text-center shadow-subtle">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-[#2563EB]">
                  <Clock className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-3 font-display text-lg font-bold text-[#0B1B35]">
                  Waiting for a Support Employee
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                  Your request has been added to the support queue. We are waiting for an
                  employee to accept it.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-[#0B1B35]">
                    Assistance mode: {selectedMode.replaceAll('_', ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={refreshSession}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#2563EB] transition-colors hover:border-[#2563EB]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Check Status</span>
                  </button>
                </div>
              </div>
            )}

            {/* EMPLOYEE CONNECTED */}
            {session?.status === 'ACTIVE' && (
              <div className="overflow-hidden rounded-2xl border border-emerald-200 border-t-4 border-t-[#059669] bg-white p-6 shadow-subtle">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                      <Headphones className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#059669]">
                        Live Engineer Connected
                      </p>
                      <h2 className="font-display text-lg font-bold text-[#0B1B35]">
                        Support Employee Assigned
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {session.agent?.name ?? 'A technical support employee'} has accepted
                        your request.
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase text-[#059669]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                    Active Workspace
                  </span>
                </div>

                {registration && selectedMode && (
                  <div className="mt-5">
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
              <div className="overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-[#059669] bg-white p-6 shadow-subtle">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#059669]">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0B1B35]">
                        Support Session Completed
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        Thank you for choosing Lin &amp; S Corporation.
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/"
                    className="rounded-lg bg-[#0B1B35] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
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
                className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {sessionError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <p>{sessionError}</p>
                <button
                  type="button"
                  onClick={refreshSession}
                  className="mt-3 font-semibold underline"
                >
                  Refresh Support Status
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* INTEGRATED COMPOSER BAR */}
          {!registration && currentQuestion && (
            <div className="border-t border-slate-200/80 bg-white px-5 py-4 sm:px-7">
              <form onSubmit={handleSubmitAnswer} className="space-y-3">
                {currentQuestion.inputType === 'select' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {SERVICE_CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const isSelected = answerInput === cat.value;
                        return (
                          <button
                            key={cat.value}
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                              setAnswerInput(cat.value);
                              setError(null);
                            }}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                              isSelected
                                ? 'border-[#2563EB] bg-blue-50/70 ring-2 ring-[#2563EB]/20'
                                : 'border-slate-200 bg-[#FAFBFD] hover:border-slate-300 hover:bg-white'
                            }`}
                          >
                            <div
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${cat.iconStyle}`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#0B1B35]">
                                {cat.label}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                {cat.detail}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-2 transition-all focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#2563EB]/10 sm:flex-row sm:items-center">
                      <select
                        value={answerInput}
                        disabled={submitting}
                        aria-label={currentQuestion.prompt}
                        onChange={(event) => {
                          setAnswerInput(event.target.value);
                          setError(null);
                        }}
                        className="flex-1 bg-transparent px-3 py-2 text-sm text-[#0B1B35] focus:outline-none"
                      >
                        <option value="">Select a service</option>
                        <option value="PRINTER">Printer Support</option>
                        <option value="SERVER">Server Support</option>
                        <option value="WIFI">Wi-Fi Support</option>
                      </select>

                      <Button
                        type="submit"
                        variant="secondary"
                        className="rounded-xl px-5"
                        isLoading={submitting}
                        disabled={submitting || !answerInput.trim()}
                      >
                        <span>Submit Answer</span>
                        <Send className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : currentQuestion.inputType === 'textarea' ? (
                  <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 transition-all focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#2563EB]/10">
                    <textarea
                      rows={3}
                      value={answerInput}
                      disabled={submitting}
                      aria-label={currentQuestion.prompt}
                      placeholder={currentQuestion.placeholder}
                      onChange={(event) => {
                        setAnswerInput(event.target.value);
                        setError(null);
                      }}
                      className="w-full resize-none bg-transparent text-sm text-[#0B1B35] placeholder:text-slate-400 focus:outline-none"
                    />
                    <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                      <span className="text-[11px] text-slate-400">
                        All five questions are mandatory.
                      </span>
                      <Button
                        type="submit"
                        variant="secondary"
                        className="rounded-xl px-5"
                        isLoading={submitting}
                        disabled={submitting || !answerInput.trim()}
                      >
                        <span>Complete Registration</span>
                        <Send className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-2 transition-all focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#2563EB]/10 sm:flex-row sm:items-center">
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
                      className="flex-1 bg-transparent px-3.5 py-2 text-sm text-[#0B1B35] placeholder:text-slate-400 focus:outline-none"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      className="rounded-xl px-5"
                      isLoading={submitting}
                      disabled={submitting || !answerInput.trim()}
                    >
                      <span>Submit Answer</span>
                      <Send className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                )}

                {currentQuestion.inputType !== 'textarea' && (
                  <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
                    <span>All five questions are mandatory.</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                      {progress}% Complete
                    </span>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
