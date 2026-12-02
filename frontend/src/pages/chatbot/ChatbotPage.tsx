import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Headphones,
  Info,
  Lock,
  RefreshCw,
  Send,
  Square,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ChatMarkdown } from '@/components/chatbot/ChatMarkdown';
import { HumanEscalationModal } from '@/components/chatbot/HumanEscalationModal';
import { env } from '@/config/env';
import {
  AI_SUGGESTED_FOLLOWUPS,
  PROVISIONAL_ONBOARDING_QUESTIONS,
} from '@/constants/onboarding.constants';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { chatbotService } from '@/services/chatbot.service';
import { onboardingService } from '@/services/onboarding.service';
import { paymentService } from '@/services/payment.service';
import { useAppStore } from '@/store/useAppStore';
import type { ChatMessage, OnboardingQuestion, OnboardingSession } from '@/types/domain.types';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/formatters';

export const ChatbotPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();

  const orderIdParam = searchParams.get('orderId');
  const sessionIdParam = searchParams.get('sessionId');

  const storedOrderId = useAppStore((s) => s.verifiedOrderId);
  const storedSessionId = useAppStore((s) => s.activeOnboardingSessionId);
  const setVerifiedOrderId = useAppStore((s) => s.setVerifiedOrderId);
  const setActiveOnboardingSessionId = useAppStore((s) => s.setActiveOnboardingSessionId);

  const effectiveOrderId = orderIdParam || storedOrderId || '';
  const effectiveSessionId = sessionIdParam || storedSessionId || '';

  useEffect(() => {
    loadSessionAndHistory(effectiveOrderId, effectiveSessionId);
    // Only re-initialize when URL parameters change or on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderIdParam, sessionIdParam]);

  const [initializing, setInitializing] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<OnboardingQuestion[]>(PROVISIONAL_ONBOARDING_QUESTIONS);
  const [session, setSession] = useState<OnboardingSession | null>(null);

  // Stage 1 input state
  const [answerInput, setAnswerInput] = useState('');
  const [inputValidationError, setInputValidationError] = useState<string | null>(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [failedAnswerPayload, setFailedAnswerPayload] = useState<{
    questionId: string;
    answer: string;
  } | null>(null);
  const [isTyping, setIsTyping] = useState(false);

  // Stage 2 AI state
  const [aiMessages, setAiMessages] = useState<ChatMessage[]>([]);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingDraft, setStreamingDraft] = useState('');
  const [lastFailedAiPrompt, setLastFailedAiPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [escalationOpen, setEscalationOpen] = useState(false);
  const [escalating, setEscalating] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const loadSessionAndHistory = async (targetOrderId: string, targetSessionId: string) => {
    setInitializing(true);
    setGateError(null);
    try {
      const fetchedQuestions = await onboardingService.getQuestions();
      setQuestions(fetchedQuestions);

      let activeSession: OnboardingSession | null = null;

      if (targetOrderId) {
        const verified = await paymentService.getVerifiedPaymentStatus(targetOrderId);
        if (verified.paymentStatus !== 'payment_successful') {
          setGateError(
            `Order ${verified.orderNumber} has payment status "${verified.paymentStatus}". Onboarding unlocks only after backend-verified payment success.`
          );
          setInitializing(false);
          return;
        }
        setVerifiedOrderId(verified.orderId);
        activeSession = await onboardingService.startSession(verified.orderId);
      } else if (targetSessionId) {
        activeSession = await onboardingService.getProgress(targetSessionId);
      } else {
        setGateError(
          'A backend-verified service order is required before accessing the Lin and S Corporation Onboarding Portal.'
        );
        setInitializing(false);
        return;
      }

      setSession(activeSession);
      setActiveOnboardingSessionId(activeSession.sessionId);

      const convo = await chatbotService.getConversationHistory(activeSession.sessionId);
      if (convo) {
        setAiMessages(convo.messages);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to verify onboarding session eligibility.';
      setGateError(msg);
    } finally {
      setInitializing(false);
    }
  };

  useEffect(() => {
    scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.answers.length, aiMessages.length, streamingDraft, isTyping]);

  const currentQuestion = useMemo(() => {
    if (!session || session.status === 'completed') return null;
    return questions[session.answers.length] ?? null;
  }, [session, questions]);

  const submitQuestionAnswer = async (questionId: string, answerText: string) => {
    if (!session) return;
    const trimmed = answerText.trim();
    if (trimmed.length < 2) {
      setInputValidationError('Please provide a complete response before continuing.');
      return;
    }

    setInputValidationError(null);
    setFailedAnswerPayload(null);
    setSubmittingAnswer(true);
    setIsTyping(true);

    try {
      const updated = await onboardingService.submitAnswer({
        sessionId: session.sessionId,
        questionId,
        answer: trimmed,
      });
      setSession(updated);
      setAnswerInput('');
      if (updated.status === 'completed') {
        toast.success('All five onboarding questions completed.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save your response.';
      setFailedAnswerPayload({ questionId, answer: trimmed });
      toast.error(msg);
    } finally {
      setSubmittingAnswer(false);
      setIsTyping(false);
    }
  };

  const handleStage1FormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion) return;
    await submitQuestionAnswer(currentQuestion.id, answerInput);
  };

  const handleSendAiPrompt = async (promptText: string) => {
    if (!session || session.status !== 'completed') return;
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setLastFailedAiPrompt(null);
    setAiPrompt('');

    const optimisticUserMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      stage: 'ai',
      content: trimmed,
      timestamp: new Date().toISOString(),
      status: 'sent',
    };

    setAiMessages((prev) => [...prev, optimisticUserMsg]);
    setIsStreaming(true);
    setStreamingDraft('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const reply = await chatbotService.sendAiMessage({
        sessionId: session.sessionId,
        message: trimmed,
        signal: controller.signal,
        onChunk: (partial) => setStreamingDraft(partial),
      });
      setStreamingDraft('');
      setAiMessages((prev) => [...prev, reply]);
    } catch (err) {
      setStreamingDraft('');
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `stopped-${Date.now()}`,
            role: 'system',
            stage: 'ai',
            content: 'Response generation stopped.',
            timestamp: new Date().toISOString(),
          },
        ]);
      } else {
        setLastFailedAiPrompt(trimmed);
        toast.error(err instanceof Error ? err.message : 'Failed to reach assistant service.');
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Clipboard access is restricted in this browser.');
    }
  };

  const handleEscalate = async (reason: string) => {
    if (!session) return;
    setEscalating(true);
    try {
      const res = await chatbotService.escalateToHuman({
        sessionId: session.sessionId,
        reason,
      });
      setAiMessages((prev) => [
        ...prev,
        {
          id: `esc-${Date.now()}`,
          role: 'system',
          stage: 'ai',
          content: `${res.message} (Reference: ${res.escalationId})`,
          timestamp: new Date().toISOString(),
        },
      ]);
      toast.success('Escalation routed to human support team.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit escalation.');
    } finally {
      setEscalating(false);
    }
  };

  if (initializing) {
    return <LoadingSpinner fullScreen label="Verifying payment and loading onboarding session..." />;
  }

  if (gateError || !session) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-20 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link to="/">
              <BrandLogo />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-xl px-4 py-16">
          <div className="border border-slate-200 bg-white p-8 shadow-card">
            <div className="mb-4 flex h-12 w-12 items-center justify-center border border-amber-200 bg-amber-50 text-amber-700">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-navy-900">
              Verified Payment Required
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{gateError}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="button" onClick={() => navigate('/#services')}>
                Explore Services
              </Button>
              {env.useMockApi && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate('/chat?sessionId=onb-sess-5002')}
                  >
                    Demo: Resume In-Progress Intake
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate('/chat?orderId=ord-5001')}
                  >
                    Demo: View Completed Session
                  </Button>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const totalQuestions = questions.length;
  const answeredCount = session.answers.length;
  const isCompleted = session.status === 'completed';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Lin and S Corporation Home">
            <BrandLogo compact />
          </Link>

          <div className="flex items-center gap-3">
            <Badge variant={isCompleted ? 'success' : 'blue'}>
              {isCompleted
                ? 'Onboarding Complete (5/5)'
                : `Stage 1 • Question ${Math.min(answeredCount + 1, totalQuestions)} of ${totalQuestions}`}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEscalationOpen(true)}
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Human Support</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-navy-900">{session.serviceName}</span>
              <span className="mx-2 text-slate-300">|</span>
              <span>Client: {session.customerName}</span>
              <span className="mx-2 text-slate-300">|</span>
              <span className="font-mono">Session: {session.sessionId}</span>
            </div>
            <span className="font-semibold text-navy-900 tabular-nums">
              {session.completionPercentage}% Complete
            </span>
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden bg-slate-100"
            role="progressbar"
            aria-valuenow={session.completionPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Onboarding question progress"
          >
            <div
              className="h-full bg-corporate-blue transition-all duration-300"
              style={{ width: `${session.completionPercentage}%` }}
            />
          </div>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
        <div className="flex-1 space-y-5 overflow-y-auto pb-6">
          {/* Personalized Welcome Bubble */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="max-w-2xl border border-slate-200 bg-white p-4 shadow-subtle">
              <p className="text-xs font-semibold uppercase tracking-wider text-corporate-blue">
                Lin &amp; S Onboarding Advisor
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                Welcome, <strong>{session.customerName}</strong>. Your payment for{' '}
                <strong>{session.serviceName}</strong> has been verified. Please complete our five
                mandatory onboarding questions so our team can structure your engagement accurately.
              </p>
            </div>
          </motion.div>

          {/* Previously Answered Q&A Bubbles */}
          {session.answers.map((ans) => (
            <React.Fragment key={ans.questionId}>
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="max-w-2xl border border-slate-200 bg-white p-4 shadow-subtle">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Question {ans.questionOrder} of {totalQuestions}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-navy-900">{ans.questionPrompt}</p>
                </div>
              </motion.div>

              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start justify-end gap-3"
              >
                <div className="max-w-xl bg-navy-900 p-4 text-sm text-white shadow-subtle">
                  <p className="whitespace-pre-wrap leading-relaxed">{ans.answer}</p>
                  <p className="mt-1.5 text-[10px] text-slate-300">
                    Saved {formatDateTime(ans.answeredAt)}
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-slate-300 bg-white text-navy-900">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              </motion.div>
            </React.Fragment>
          ))}

          {/* Active Stage 1 Question Bubble */}
          {!isCompleted && currentQuestion && (
            <motion.div
              key={currentQuestion.id}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="max-w-2xl border-2 border-corporate-blue/40 bg-white p-4 shadow-card">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-corporate-blue">
                  Question {currentQuestion.order} of {totalQuestions} (Mandatory)
                </p>
                <p className="mt-1 font-display text-base font-bold text-navy-900">
                  {currentQuestion.prompt}
                </p>
                <p className="mt-1 text-xs text-slate-500">{currentQuestion.helperText}</p>
              </div>
            </motion.div>
          )}

          {isTyping && (
            <div className="flex items-center gap-3 text-xs text-slate-500" aria-live="polite">
              <div className="flex h-9 w-9 items-center justify-center bg-navy-900 text-white">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="border border-slate-200 bg-white px-4 py-2.5">
                Recording your onboarding response...
              </div>
            </div>
          )}

          {failedAnswerPayload && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Could not persist your answer due to a network or server error.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  submitQuestionAnswer(failedAnswerPayload.questionId, failedAnswerPayload.answer)
                }
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          )}

          {/* Stage 1 Completion Confirmation + Stage 2 AI Interface */}
          {isCompleted && (
            <div className="space-y-5 pt-2">
              <div className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="font-display font-bold">
                      Stage 1 Complete: Five-Question Intake Recorded
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                      Your onboarding dossier is saved. Our delivery team can now review your
                      responses via the Lin and S Corporation CRM.
                    </p>
                  </div>
                </div>
              </div>

              {!env.enableAiChat ? (
                <div className="border border-slate-200 bg-white p-6 text-center space-y-3">
                  <p className="font-display text-base font-bold text-navy-900">
                    AI Assistant Pending Corporate Approval
                  </p>
                  <p className="mx-auto max-w-lg text-xs leading-relaxed text-slate-600">
                    Optional AI conversation assistance is currently disabled pending company
                    approval. Use the Human Support button to communicate directly with your
                    assigned advisor.
                  </p>
                  <Button type="button" onClick={() => setEscalationOpen(true)}>
                    <Headphones className="h-4 w-4" />
                    Request Human Support
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5 border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-navy-900">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
                    <span>
                      {env.useMockApi
                        ? 'Stage 2 Demonstration AI Interface (Mock Mode): Production AI responses are consumed exclusively from Lin and S Corporation backend APIs.'
                        : 'Connected to Lin and S Corporation Backend AI Service.'}
                    </span>
                  </div>

                  {aiMessages.length === 0 && (
                    <div className="border border-slate-200 bg-white p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Suggested Follow-Up Questions
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {AI_SUGGESTED_FOLLOWUPS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleSendAiPrompt(q)}
                            className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-navy-900 hover:border-navy-900 hover:bg-white"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex items-start gap-3',
                        msg.role === 'user' && 'justify-end'
                      )}
                    >
                      {msg.role !== 'user' && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">
                          <Bot className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}

                      <div
                        className={cn(
                          'max-w-2xl p-4 shadow-subtle',
                          msg.role === 'user'
                            ? 'bg-navy-900 text-white text-sm'
                            : msg.role === 'system'
                              ? 'border border-amber-200 bg-amber-50 text-xs text-amber-950'
                              : 'border border-slate-200 bg-white'
                        )}
                      >
                        {msg.role === 'assistant' ? (
                          <ChatMarkdown content={msg.content} />
                        ) : (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-4 text-[10px] opacity-75">
                          <span>{formatDateTime(msg.timestamp)}</span>
                          {msg.role === 'assistant' && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-navy-900"
                              aria-label="Copy assistant response"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-700" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {msg.role === 'user' && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-slate-300 bg-white text-navy-900">
                          <User className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  ))}

                  {isStreaming && (
                    <div className="flex items-start gap-3" aria-live="polite">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-navy-900 text-white">
                        <Bot className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="max-w-2xl border border-slate-200 bg-white p-4 shadow-subtle">
                        {streamingDraft ? (
                          <ChatMarkdown content={streamingDraft} />
                        ) : (
                          <span className="text-xs text-slate-500">Generating corporate response...</span>
                        )}
                      </div>
                    </div>
                  )}

                  {lastFailedAiPrompt && (
                    <div className="flex items-center justify-between border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                      <span>Assistant response failed to complete.</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleSendAiPrompt(lastFailedAiPrompt)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry Message
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sticky Bottom Input Area */}
        <div className="sticky bottom-0 border border-slate-200 bg-white p-4 shadow-card">
          {!isCompleted && currentQuestion ? (
            <form onSubmit={handleStage1FormSubmit} className="space-y-3">
              {currentQuestion.inputType === 'select' && currentQuestion.options ? (
                <select
                  aria-label={currentQuestion.prompt}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setInputValidationError(null);
                  }}
                  className="block w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-corporate-blue focus:outline-none"
                >
                  <option value="">{currentQuestion.placeholder}</option>
                  {currentQuestion.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : currentQuestion.inputType === 'textarea' ? (
                <textarea
                  rows={3}
                  aria-label={currentQuestion.prompt}
                  placeholder={currentQuestion.placeholder}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setInputValidationError(null);
                  }}
                  className="block w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-corporate-blue focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  aria-label={currentQuestion.prompt}
                  placeholder={currentQuestion.placeholder}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setInputValidationError(null);
                  }}
                  className="block w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-corporate-blue focus:outline-none"
                />
              )}

              {inputValidationError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {inputValidationError}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  All 5 questions are required before entering post-onboarding assistance.
                </span>
                <Button type="submit" isLoading={submittingAnswer}>
                  Submit Answer
                  <Send className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </form>
          ) : isCompleted && env.enableAiChat ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendAiPrompt(aiPrompt);
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                aria-label="Ask the corporate assistant a follow-up question"
                placeholder="Ask about your onboarding deliverables, documents, or timeline..."
                value={aiPrompt}
                disabled={isStreaming}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-corporate-blue focus:outline-none disabled:bg-slate-50"
              />
              {isStreaming ? (
                <Button type="button" variant="danger" onClick={handleStopGeneration}>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </Button>
              ) : (
                <Button type="submit" disabled={!aiPrompt.trim()}>
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              )}
            </form>
          ) : null}
        </div>
      </main>

      <HumanEscalationModal
        open={escalationOpen}
        onClose={() => setEscalationOpen(false)}
        onSubmit={handleEscalate}
        isSubmitting={escalating}
      />
    </div>
  );
};
