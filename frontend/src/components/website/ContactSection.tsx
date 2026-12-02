import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowUpRight, CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { RevealBlock } from '@/components/common/MotionPrimitives';
import { siteConfig } from '@/config/site.config';
import { env } from '@/config/env';
import { contactEnquirySchema, type ContactEnquiryFormValues } from '@/schemas/forms.schema';
import { customerService } from '@/services/customer.service';
import type { CorporateService } from '@/types/domain.types';

interface ContactSectionProps {
  services: CorporateService[];
}

export const ContactSection: React.FC<ContactSectionProps> = ({ services }) => {
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactEnquiryFormValues>({
    resolver: zodResolver(contactEnquirySchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      companyName: '',
      interestedServiceId: '',
      message: '',
    },
  });

  const serviceOptions = [
    ...services.map((s) => ({ label: s.name, value: s.id })),
    { label: 'General Corporate Enquiry', value: 'general-enquiry' },
  ];

  const onSubmit = async (values: ContactEnquiryFormValues) => {
    setServerError(null);
    try {
      const response = await customerService.submitContactEnquiry(values);
      setSubmittedRef(response.referenceId);
      reset();
      toast.success('Enquiry submitted successfully.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit enquiry. Backend contact endpoint is unavailable.';
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <section id="contact" className="bg-slate-50 py-20 lg:py-28">
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <RevealBlock className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-corporate-blue">
              06 / Contact {siteConfig.companyName}
            </p>
            <h2 className="font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Speak With Our Corporate Desk
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Submit a structured enquiry regarding multi-entity engagements, custom service scoping,
              or enterprise governance questions.
            </p>

            <div className="space-y-4 border border-slate-200 bg-white p-6">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Corporate Email
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-navy-900">
                    {siteConfig.contact.email}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Telephone
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-navy-900">
                    {siteConfig.contact.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Office Address
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-navy-900">
                    {siteConfig.contact.addressLine1}
                  </p>
                  <p className="text-xs text-slate-600">{siteConfig.contact.addressLine2}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Business Hours
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-navy-900">
                    {siteConfig.contact.businessHours}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Corporate Channels
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {siteConfig.socialLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-900 hover:border-navy-900"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="border border-slate-200 bg-white p-6 shadow-subtle sm:p-8">
              <h3 className="font-display text-xl font-bold text-navy-900">
                Corporate Enquiry Form
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {env.useMockApi
                  ? 'Running in frontend demonstration mode (VITE_USE_MOCK_API=true). Live submissions will connect to POST /api/contact/enquiries.'
                  : 'Submissions are transmitted directly to our corporate backend enquiry service.'}
              </p>

              {submittedRef && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Enquiry Recorded</p>
                    <p className="mt-0.5 text-xs">
                      Reference ID: <span className="font-mono font-semibold">{submittedRef}</span>.
                      Our corporate desk will respond during standard business hours.
                    </p>
                  </div>
                </div>
              )}

              {serverError && (
                <div
                  role="alert"
                  className="mt-5 border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800"
                >
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    placeholder="e.g., Jordan Lin"
                    required
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="name@company.com"
                    required
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Phone Number"
                    type="tel"
                    placeholder="+1 (000) 555-0199"
                    required
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <Input
                    label="Company Name"
                    placeholder="Organization LLC"
                    required
                    error={errors.companyName?.message}
                    {...register('companyName')}
                  />
                </div>

                <Select
                  label="Interested Service"
                  required
                  placeholderOption="Select a service area"
                  options={serviceOptions}
                  error={errors.interestedServiceId?.message}
                  {...register('interestedServiceId')}
                />

                <Textarea
                  label="Message"
                  rows={4}
                  required
                  placeholder="Share your operational objectives, target timeline, or specific questions..."
                  error={errors.message?.message}
                  {...register('message')}
                />

                <div className="flex items-center justify-end pt-1">
                  <Button type="submit" size="lg" isLoading={isSubmitting}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit Enquiry
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </RevealBlock>
      </div>
    </section>
  );
};
