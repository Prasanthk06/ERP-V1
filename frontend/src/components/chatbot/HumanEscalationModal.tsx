import React, { useState } from 'react';
import { Headphones } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';

interface HumanEscalationModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
  isSubmitting: boolean;
}

export const HumanEscalationModal: React.FC<HumanEscalationModalProps> = ({
  open,
  onClose,
  onSubmit,
  isSubmitting,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setError('Please describe what assistance you need (at least 10 characters).');
      return;
    }
    setError('');
    await onSubmit(reason.trim());
    setReason('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Request Human Advisor Escalation"
      description="Your onboarding answers and conversation context will be routed to a Lin and S Corporation corporate specialist."
      size="md"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div className="flex items-start gap-3 border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-navy-900">
          <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
          <span>
            Our team responds within standard business hours and records your escalation directly in
            the CRM service desk.
          </span>
        </div>

        <Textarea
          label="Reason for Human Support Escalation"
          rows={4}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={error}
          placeholder="e.g., Need to schedule an executive stakeholder call or clarify multi-entity scope..."
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Submit Escalation
          </Button>
        </div>
      </form>
    </Modal>
  );
};
