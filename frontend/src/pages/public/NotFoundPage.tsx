import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { NotFoundState } from '@/components/common/StateFeedback';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-container items-center px-4 sm:px-6 lg:px-8">
          <BrandLogo />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
        <div className="w-full">
          <NotFoundState onReturnHome={() => navigate('/')} />
        </div>
      </main>
    </div>
  );
};
