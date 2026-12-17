import React from 'react';

interface SkeletonCardProps {
  variant?: 'portfolio' | 'package' | 'service';
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ variant = 'portfolio' }) => {
  if (variant === 'package') {
    return (
      <div className="rounded-2xl bg-white border border-champagne-200/80 p-6 space-y-4 animate-pulse">
        <div className="aspect-[16/10] rounded-xl bg-champagne-100" />
        <div className="space-y-2">
          <div className="h-5 w-2/3 bg-champagne-200/70 rounded-lg" />
          <div className="h-3 w-full bg-champagne-100 rounded" />
        </div>
        <div className="py-3 border-y border-champagne-100 space-y-2">
          <div className="h-3 w-1/4 bg-champagne-100 rounded" />
          <div className="h-7 w-1/2 bg-champagne-200/70 rounded-lg" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-5/6 bg-champagne-100 rounded" />
          <div className="h-3 w-4/6 bg-champagne-100 rounded" />
          <div className="h-3 w-3/4 bg-champagne-100 rounded" />
        </div>
        <div className="h-10 w-full bg-champagne-200/60 rounded-full pt-2" />
      </div>
    );
  }

  if (variant === 'service') {
    return (
      <div className="rounded-3xl bg-white border border-champagne-200/80 p-8 space-y-5 animate-pulse">
        <div className="w-14 h-14 rounded-2xl bg-champagne-100" />
        <div className="h-6 w-2/3 bg-champagne-200/70 rounded-lg" />
        <div className="py-3 border-y border-champagne-100 space-y-2">
          <div className="h-3 w-1/3 bg-champagne-100 rounded" />
          <div className="h-7 w-1/2 bg-champagne-200/70 rounded-lg" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-full bg-champagne-100 rounded" />
          <div className="h-3 w-5/6 bg-champagne-100 rounded" />
        </div>
        <div className="h-6 w-1/2 bg-champagne-100 rounded-full" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden bg-white border border-champagne-200/80 shadow-soft animate-pulse">
      <div className="aspect-[4/5] bg-champagne-100" />
      <div className="p-4 space-y-2.5">
        <div className="h-5 w-20 bg-champagne-200/70 rounded-full" />
        <div className="h-4 w-3/4 bg-champagne-200/60 rounded" />
        <div className="h-3 w-1/2 bg-champagne-100 rounded" />
      </div>
    </div>
  );
};
