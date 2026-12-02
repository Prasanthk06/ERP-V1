import React from 'react';
import {
  BarChart3,
  Briefcase,
  Compass,
  Layers,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import type { CorporateService } from '@/types/domain.types';

const ICON_MAP: Record<CorporateService['iconName'], React.ComponentType<{ className?: string }>> = {
  briefcase: Briefcase,
  shield: ShieldCheck,
  layers: Layers,
  compass: Compass,
  barChart: BarChart3,
  workflow: Workflow,
};

export const ServiceIcon: React.FC<{
  name: CorporateService['iconName'];
  className?: string;
}> = ({ name, className = 'h-5 w-5' }) => {
  const Icon = ICON_MAP[name] ?? Briefcase;
  return <Icon className={className} aria-hidden="true" />;
};
