import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LegalModal } from '@/components/common/LegalModal';
import { PUBLIC_NAV_ITEMS } from '@/constants/navigation.constants';
import { siteConfig, type LegalDocumentConfig } from '@/config/site.config';
import type { CorporateService } from '@/types/domain.types';

interface FooterProps {
  services?: CorporateService[];
  imagelessBrand?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  services = [],
  imagelessBrand = false,
}) => {
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocumentConfig['id'] | null>(null);

  return (
    <footer className="border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-container px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-5">
            <BrandLogo variant="light" imageless={imagelessBrand} />
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              {siteConfig.companyName} delivers structured corporate advisory, compliant client
              onboarding, and dedicated operational delivery with transparent governance.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {siteConfig.socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-sm border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  {social.label}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-white">
                Navigation
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {PUBLIC_NAV_ITEMS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      className="text-slate-400 transition-colors hover:text-white"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                <li>
                  <Link to="/about" className="text-slate-400 transition-colors hover:text-white">
                    About Us Page
                  </Link>
                </li>
                <li>
                  <Link to="/admin/login" className="text-slate-400 transition-colors hover:text-white">
                    Admin CRM Portal
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-white">
                Services
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {(services.length > 0 ? services.slice(0, 5) : []).map((svc) => (
                  <li key={svc.id}>
                    <a
                      href="/#services"
                      className="text-slate-400 transition-colors hover:text-white"
                    >
                      {svc.name}
                    </a>
                  </li>
                ))}
                {services.length === 0 && (
                  <li>
                    <a href="/#services" className="text-slate-400 hover:text-white">
                      Explore Service Catalog
                    </a>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-white">
                Corporate Desk
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-400">
                <li className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                  <span>{siteConfig.contact.email}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                  <span>{siteConfig.contact.phone}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                  <span>
                    {siteConfig.contact.addressLine1}, {siteConfig.contact.addressLine2}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-navy-800 pt-8 text-xs text-slate-400 md:flex-row md:items-center">
          <p>
            © {new Date().getFullYear()} {siteConfig.companyName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveLegalDoc('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setActiveLegalDoc('terms')}
              className="hover:text-white transition-colors"
            >
              Terms & Conditions
            </button>
            <button
              type="button"
              onClick={() => setActiveLegalDoc('refund')}
              className="hover:text-white transition-colors"
            >
              Refund & Cancellation Policy
            </button>
          </div>
        </div>
      </div>

      <LegalModal documentId={activeLegalDoc} onClose={() => setActiveLegalDoc(null)} />
    </footer>
  );
};
