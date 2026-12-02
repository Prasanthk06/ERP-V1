import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { siteConfig, type LegalDocumentConfig } from '@/config/site.config';

interface LegalModalProps {
  documentId: LegalDocumentConfig['id'] | null;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ documentId, onClose }) => {
  const doc = documentId ? siteConfig.legalDocuments[documentId] : null;

  return (
    <Modal
      open={Boolean(doc)}
      onClose={onClose}
      title={doc?.title ?? ''}
      description={doc?.effectiveLabel}
      size="lg"
    >
      {doc && (
        <div className="space-y-6">
          {doc.isPlaceholder && (
            <div className="rounded-sm border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <Badge variant="warning" className="mb-2">
                Development Placeholder
              </Badge>
              <p>
                This legal document is a structural placeholder for {siteConfig.companyName}. Replace with
                counsel-approved policy copy prior to production launch.
              </p>
            </div>
          )}

          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2">
              <h3 className="font-display text-sm font-bold text-navy-900">{section.heading}</h3>
              <p className="text-sm leading-relaxed text-slate-600">{section.body}</p>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
};
