import React from 'react';
import {
  AlertCircle,
  Clock,
  FolderOpen,
  Lock,
  RefreshCw,
  WifiOff,
  FileQuestion,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface StateCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

const StateCard: React.FC<StateCardProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}) => (
  <div className="flex flex-col items-center justify-center rounded-sm border border-slate-200 bg-white px-6 py-12 text-center shadow-subtle">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-sm border border-slate-200 bg-slate-50 text-navy-900">
      {icon}
    </div>
    <h3 className="font-display text-lg font-bold text-navy-900">{title}</h3>
    <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">{description}</p>
    {(actionLabel || secondaryLabel) && (
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <Button type="button" onClick={onAction} size="sm">
            {actionLabel}
          </Button>
        )}
        {secondaryLabel && onSecondaryAction && (
          <Button type="button" variant="outline" onClick={onSecondaryAction} size="sm">
            {secondaryLabel}
          </Button>
        )}
      </div>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({
  title = 'No records found',
  description = 'Adjust your active filters or search query to locate matching items.',
  actionLabel,
  onAction,
}) => (
  <StateCard
    icon={<FolderOpen className="h-5 w-5" />}
    title={title}
    description={description}
    actionLabel={actionLabel}
    onAction={onAction}
  />
);

export const ErrorState: React.FC<{
  title?: string;
  description?: string;
  isNetwork?: boolean;
  onRetry?: () => void;
}> = ({
  title,
  description,
  isNetwork = false,
  onRetry,
}) => (
  <StateCard
    icon={isNetwork ? <WifiOff className="h-5 w-5 text-red-700" /> : <AlertCircle className="h-5 w-5 text-red-700" />}
    title={title || (isNetwork ? 'Network Connection Unavailable' : 'Unable to Load Data')}
    description={
      description ||
      (isNetwork
        ? 'Could not reach the Lin and S Corporation service endpoint. Verify connectivity and retry.'
        : 'The requested service returned an error. Please retry or contact technical support.')
    }
    actionLabel={onRetry ? 'Retry Request' : undefined}
    onAction={onRetry}
  />
);

export const UnauthorizedState: React.FC<{ onReturnHome: () => void; onLogin?: () => void }> = ({
  onReturnHome,
  onLogin,
}) => (
  <StateCard
    icon={<Lock className="h-5 w-5 text-amber-700" />}
    title="Unauthorized Access"
    description="Your current account does not carry backend-verified permissions for this administrative resource."
    actionLabel={onLogin ? 'Sign In With Authorized Account' : 'Return Home'}
    onAction={onLogin ?? onReturnHome}
    secondaryLabel={onLogin ? 'Return Home' : undefined}
    onSecondaryAction={onLogin ? onReturnHome : undefined}
  />
);

export const SessionExpiredState: React.FC<{ onReauthenticate: () => void }> = ({ onReauthenticate }) => (
  <StateCard
    icon={<Clock className="h-5 w-5 text-amber-700" />}
    title="Session Expired"
    description="For security, your administrative session has timed out. Please authenticate again to continue."
    actionLabel="Sign In Again"
    onAction={onReauthenticate}
  />
);

export const NotFoundState: React.FC<{ onReturnHome: () => void }> = ({ onReturnHome }) => (
  <StateCard
    icon={<FileQuestion className="h-5 w-5 text-navy-900" />}
    title="Page Not Found"
    description="The requested route does not exist on the Lin and S Corporation platform."
    actionLabel="Go to Homepage"
    onAction={onReturnHome}
  />
);

export const RetryActionBanner: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
  >
    <span>{message}</span>
    <Button type="button" variant="outline" size="sm" onClick={onRetry}>
      <RefreshCw className="h-3.5 w-3.5" />
      Retry
    </Button>
  </div>
);
