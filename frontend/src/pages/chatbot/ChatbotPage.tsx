
import React, {
  useEffect,
  useRef,
  useState,
} from 'react';
import { LiveSupportPanel } from '@/components/support/LiveSupportPanel';
import { Link } from 'react-router-dom';

import {
  Bot,
  User,
  Send,
  Headphones,
  Monitor,
  MousePointer2,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';

import { toast } from 'sonner';

import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';

import {
  guestOnboardingService,
} from '@/services/onboarding.service';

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
    placeholder: 'Enter your full name',
    inputType: 'text',
  },

  {
    field: 'email',
    prompt: 'What is your email address?',
    placeholder: 'example@email.com',
    inputType: 'email',
  },

  {
    field: 'phone',
    prompt: 'What is your contact number?',
    placeholder: '+919876543210',
    inputType: 'tel',
  },

  {
    field: 'category',
    prompt: 'Which service do you require assistance with?',
    placeholder: 'Select a service',
    inputType: 'select',
  },

  {
    field: 'issue',
    prompt: 'Please describe the technical issue you are experiencing.',
    placeholder: 'Describe your issue in detail...',
    inputType: 'textarea',
  },

];

// ==================== SUPPORT MODES ====================

const SUPPORT_MODES = [

  {
    value: 'VOICE' as const,
    title: 'Voice Assistance',
    description:
      'Speak directly with our technical support employee.',
    icon: Headphones,
  },

  {
    value: 'SCREEN_SHARE' as const,
    title: 'Screen Sharing',
    description:
      'Share your screen so our employee can guide you.',
    icon: Monitor,
  },

  {
    value: 'REMOTE_ACCESS' as const,
    title: 'Remote Assistance',
    description:
      'Request hands-on assistance using approved remote support software.',
    icon: MousePointer2,
  },

];

// ==================== VALIDATION ====================

function validateAnswer(
  field: QuestionField,
  value: string
): string | null {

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

// ==================== CHATBOT PAGE ====================

export const ChatbotPage: React.FC = () => {

  const [answers, setAnswers] =
    useState<AnswerRecord[]>([]);

  const [answerInput, setAnswerInput] =
    useState('');

  const [error, setError] =
    useState<string | null>(null);

  const [sessionError, setSessionError] =
    useState<string | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [selectingMode, setSelectingMode] =
    useState(false);

  const [registration, setRegistration] =
    useState<GuestRegistration | null>(null);

  const [selectedMode, setSelectedMode] =
    useState<SupportMode | null>(null);

  const [session, setSession] =
    useState<GuestSupportSession | null>(null);

  const messagesEndRef =
    useRef<HTMLDivElement>(null);

  const busyRef = useRef(false);

  const currentQuestion =
    QUESTIONS[answers.length];

  const progress = registration
    ? 100
    : Math.round(
        (answers.length / QUESTIONS.length) * 100
      );

  const guestToken = registration?.guestToken;

  const sessionStatus = session?.status;

  // ==================== AUTO SCROLL ====================

  useEffect(() => {

    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });

  }, [
    answers.length,
    registration,
    selectedMode,
    sessionStatus,
  ]);

  // ==================== SUBMIT ANSWER ====================

  const handleSubmitAnswer = async (
    event: React.FormEvent
  ) => {

    event.preventDefault();

    if (!currentQuestion || busyRef.current) {
      return;
    }

    const value = answerInput.trim();

    const validationError = validateAnswer(
      currentQuestion.field,
      value
    );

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

    // First four answers stay in React state.

    if (updatedAnswers.length < QUESTIONS.length) {

      setAnswers(updatedAnswers);

      setAnswerInput('');

      return;

    }

    // All five answers are sent together.

    busyRef.current = true;

    setSubmitting(true);

    try {

      const fields = Object.fromEntries(

        updatedAnswers.map(answer => [
          answer.field,
          answer.answer,
        ])

      );

      const payload: GuestIntake = {

        name: fields.name,

        email: fields.email,

        phone: fields.phone,

        category: fields.category as GuestIntake['category'],

        issue: fields.issue,

      };

      const result =
        await guestOnboardingService.submit(payload);

      setRegistration(result);

      setAnswers(updatedAnswers);

      setAnswerInput('');

      toast.success(
        'Customer registration completed successfully.'
      );

    } catch (err) {

      const message = err instanceof Error
        ? err.message
        : 'Unable to register customer. Please retry.';

      setError(message);

    } finally {

      setSubmitting(false);

      busyRef.current = false;

    }

  };

  // ==================== SELECT SUPPORT MODE ====================

  const handleSelectMode = async (
    mode: SupportMode
  ) => {

    if (
      !registration ||
      busyRef.current ||
      selectedMode
    ) {
      return;
    }

    busyRef.current = true;

    setSelectingMode(true);

    setError(null);

    try {

      await guestOnboardingService.selectMode(
        registration.guestToken,
        mode
      );

      setSelectedMode(mode);

      toast.success(
        'Support request submitted successfully.'
      );

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to select support mode.'
      );

    } finally {

      setSelectingMode(false);

      busyRef.current = false;

    }

  };

  // ==================== CHECK EMPLOYEE ASSIGNMENT ====================

  useEffect(() => {

    if (
      !guestToken ||
      !selectedMode ||
      sessionStatus === 'CLOSED'
    ) {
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

        const result =
          await guestOnboardingService.getSession(
            guestToken
          );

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
            err instanceof Error
              ? err.message
              : 'Unable to check support status.'
          );

          // Stop automatic requests after an error.

          stopped = true;

        }

      } finally {

        inFlight = false;

      }

    };

    void checkSession();

    const interval = window.setInterval(
      checkSession,
      5000
    );

    return () => {

      cancelled = true;

      window.clearInterval(interval);

    };

  }, [guestToken, selectedMode, sessionStatus]);

  // ==================== MANUAL SESSION REFRESH ====================

  const refreshSession = async () => {

    if (!guestToken) return;

    try {

      const result =
        await guestOnboardingService.getSession(
          guestToken
        );

      setSession(result);

      setSessionError(null);

    } catch (err) {

      setSessionError(
        err instanceof Error
          ? err.message
          : 'Unable to refresh support status.'
      );

    }

  };

  // ==================== USER INTERFACE ====================

  return (

    <div className="flex min-h-screen flex-col bg-slate-50">

      {/* HEADER */}

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex h-16 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">

          <Link to="/">
            <BrandLogo compact />
          </Link>

          <span className="text-xs font-semibold uppercase tracking-wider text-corporate-blue">

            Technical Support

          </span>

        </div>

      </header>

      {/* PROGRESS BAR */}

      <div className="border-b border-slate-200 bg-white">

        <div className="mx-auto max-w-4xl px-4 py-4">

          <div className="flex items-center justify-between text-xs font-semibold text-navy-900">

            <span>

              {registration
                ? 'Customer Registration Complete'
                : `Question ${answers.length + 1} of 5`}

            </span>

            <span>{progress}% Complete</span>

          </div>

          <div
            className="mt-3 h-1.5 w-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >

            <div
              className="h-full bg-corporate-blue transition-all duration-300"
              style={{ width: `${progress}%` }}
            />

          </div>

        </div>

      </div>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">

        <div className="flex-1 space-y-5 pb-6">

          {/* WELCOME MESSAGE */}

          <div className="flex items-start gap-3">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">

              <Bot className="h-4 w-4" />

            </div>

            <div className="max-w-2xl border border-slate-200 bg-white p-4 shadow-subtle">

              <p className="text-xs font-semibold uppercase tracking-wider text-corporate-blue">

                Lin &amp; S Technical Support

              </p>

              <p className="mt-2 text-sm leading-relaxed text-slate-700">

                Welcome to Lin &amp; S Corporation.

                Please answer five mandatory questions so
                our technical support team can assist you.

                No upfront payment is required.

              </p>

            </div>

          </div>

          {/* ANSWER HISTORY */}

          {answers.map((answer, index) => (

            <React.Fragment key={answer.field}>

              <div className="flex items-start gap-3">

                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">

                  <Bot className="h-4 w-4" />

                </div>

                <div className="max-w-2xl border border-slate-200 bg-white p-4">

                  <p className="text-xs text-slate-400">

                    Question {index + 1} of 5

                  </p>

                  <p className="mt-1 text-sm font-semibold text-navy-900">

                    {answer.prompt}

                  </p>

                </div>

              </div>

              <div className="flex items-start justify-end gap-3">

                <div className="max-w-xl break-words bg-navy-900 p-4 text-sm text-white">

                  <p className="whitespace-pre-wrap">

                    {answer.answer}

                  </p>

                </div>

                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-slate-300 bg-white">

                  <User className="h-4 w-4" />

                </div>

              </div>

            </React.Fragment>

          ))}

          {/* CURRENT QUESTION */}

          {!registration && currentQuestion && (

            <div className="flex items-start gap-3">

              <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">

                <Bot className="h-4 w-4" />

              </div>

              <div className="max-w-2xl border-2 border-corporate-blue/40 bg-white p-4">

                <p className="text-xs font-semibold uppercase tracking-wider text-corporate-blue">

                  Question {answers.length + 1} of 5

                </p>

                <p className="mt-2 font-display font-bold text-navy-900">

                  {currentQuestion.prompt}

                </p>

              </div>

            </div>

          )}

          {/* CUSTOMER REGISTRATION SUCCESS */}

          {registration && (

            <div className="border border-emerald-200 bg-emerald-50 p-5">

              <div className="flex items-start gap-3">

                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" />

                <div>

                  <h2 className="font-display font-bold text-emerald-950">

                    Registration Successful

                  </h2>

                  <p className="mt-2 text-sm text-emerald-900">

                    Thank you, {registration.customerName}.

                    Your information has been registered.

                  </p>

                  <div className="mt-4">

                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">

                      Your Customer Reference Number

                    </p>

                    <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-navy-900">

                      {registration.customerNumber}

                    </p>

                  </div>

                </div>

              </div>

            </div>

          )}

          {/* SUPPORT MODE SELECTION */}

          {registration && !selectedMode && (

            <div className="space-y-4">

              <h2 className="font-display text-xl font-bold text-navy-900">

                Select Your Assistance Method

              </h2>

              {SUPPORT_MODES.map(mode => {

                const Icon = mode.icon;

                return (

                  <button

                    key={mode.value}

                    type="button"

                    disabled={selectingMode}

                    onClick={() =>
                      handleSelectMode(mode.value)
                    }

                    className="flex w-full items-center gap-4 border border-slate-200 bg-white p-5 text-left transition hover:border-corporate-blue disabled:opacity-50"

                  >

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-navy-900 text-white">

                      <Icon className="h-5 w-5" />

                    </div>

                    <div>

                      <p className="font-bold text-navy-900">

                        {mode.title}

                      </p>

                      <p className="mt-1 text-sm text-slate-600">

                        {mode.description}

                      </p>

                    </div>

                  </button>

                );

              })}

              {selectingMode && (

                <p className="text-sm text-slate-500">

                  Submitting your support request...

                </p>

              )}

            </div>

          )}

          {/* WAITING FOR EMPLOYEE */}

          {selectedMode &&
            (!session || session.status === 'PENDING') && (

            <div className="border border-blue-200 bg-blue-50 p-6 text-center">

              <Clock className="mx-auto mb-3 h-8 w-8 text-corporate-blue" />

              <h2 className="font-display text-lg font-bold text-navy-900">

                Waiting for a Support Employee

              </h2>

              <p className="mt-2 text-sm text-slate-600">

                Your request has been added to the support queue.

                We are waiting for an employee to accept it.

              </p>

              <p className="mt-3 text-xs text-slate-500">

                Assistance mode: {selectedMode.replaceAll('_', ' ')}

              </p>

            </div>

          )}

          {/* EMPLOYEE CONNECTED */}

          {session?.status === 'ACTIVE' && (

            <div className="border border-emerald-200 bg-emerald-50 p-6">

              <div className="flex items-center gap-3">

                <Headphones className="h-7 w-7 text-emerald-700" />

                <div>

                  <h2 className="font-display text-lg font-bold text-emerald-950">

                    Support Employee Assigned

                  </h2>

                  <p className="mt-1 text-sm text-emerald-900">

                    {session.agent?.name ?? 'A technical support employee'}

                    {' '}has accepted your request.

                  </p>

                </div>

              </div>

              {registration && selectedMode && (

  <div className="mt-5">

    <LiveSupportPanel

      sessionId={registration.sessionId}

      guestToken={registration.guestToken}

      agentName={
        session.agent?.name ?? 'Technical Support'
      }

      mode={selectedMode}

    />

  </div>

)}

            </div>

          )}

          {/* CLOSED SESSION */}

          {session?.status === 'CLOSED' && (

            <div className="border border-slate-200 bg-white p-6">

              <h2 className="font-bold text-navy-900">

                Support Session Completed

              </h2>

              <p className="mt-2 text-sm text-slate-600">

                Thank you for choosing Lin &amp; S Corporation.

              </p>

            </div>

          )}

          {/* ERRORS */}

          {error && (

            <div
              role="alert"
              className="flex items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >

              <AlertCircle className="h-5 w-5 shrink-0" />

              {error}

            </div>

          )}

          {sessionError && (

            <div
              role="alert"
              className="border border-red-200 bg-red-50 p-4 text-sm text-red-700"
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

        {/* ANSWER INPUT */}

        {!registration && currentQuestion && (

          <div className="sticky bottom-0 border border-slate-200 bg-white p-4 shadow-card">

            <form
              onSubmit={handleSubmitAnswer}
              className="space-y-3"
            >

              {currentQuestion.inputType === 'select' ? (

                <select

                  value={answerInput}

                  disabled={submitting}

                  aria-label={currentQuestion.prompt}

                  onChange={event => {

                    setAnswerInput(event.target.value);

                    setError(null);

                  }}

                  className="w-full border border-slate-300 bg-white px-4 py-3 text-sm"

                >

                  <option value="">
                    Select a service
                  </option>

                  <option value="PRINTER">
                    Printer Support
                  </option>

                  <option value="SERVER">
                    Server Support
                  </option>

                  <option value="WIFI">
                    Wi-Fi Support
                  </option>

                </select>

              ) : currentQuestion.inputType === 'textarea' ? (

                <textarea

                  rows={4}

                  value={answerInput}

                  disabled={submitting}

                  aria-label={currentQuestion.prompt}

                  placeholder={currentQuestion.placeholder}

                  onChange={event => {

                    setAnswerInput(event.target.value);

                    setError(null);

                  }}

                  className="w-full border border-slate-300 px-4 py-3 text-sm"

                />

              ) : (

                <input

                  type={currentQuestion.inputType}

                  value={answerInput}

                  disabled={submitting}

                  aria-label={currentQuestion.prompt}

                  placeholder={currentQuestion.placeholder}

                  onChange={event => {

                    setAnswerInput(event.target.value);

                    setError(null);

                  }}

                  className="w-full border border-slate-300 px-4 py-3 text-sm"

                />

              )}

              <div className="flex items-center justify-between gap-3">

                <span className="text-xs text-slate-500">

                  All five questions are mandatory.

                </span>

                <Button

                  type="submit"

                  isLoading={submitting}

                  disabled={
                    submitting || !answerInput.trim()
                  }

                >

                  {answers.length === 4
                    ? 'Complete Registration'
                    : 'Submit Answer'}

                  <Send className="h-4 w-4" />

                </Button>

              </div>

            </form>

          </div>

        )}

      </main>

    </div>

  );

};
