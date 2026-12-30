import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

type IconProps = SVGProps<SVGSVGElement> & {
  className?: string;
};

/**
 * Same-themed duotone studio vector icons (uniform 1.75px stroke, warm secondary tint fill).
 */
export function VectorFilmCut({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" />
      <path d="M7.5 4.5V19.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
      <path d="M12.5 9.25L17 12L12.5 14.75V9.25Z" fill="currentColor" />
    </svg>
  );
}

export function VectorUploadTape({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <rect x="3.5" y="13.5" width="17" height="6.5" rx="2.5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 14V4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M8.5 8L12 4.5L15.5 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16.5" cy="16.75" r="1" fill="currentColor" />
    </svg>
  );
}

export function VectorApproveCheck({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8.2 12.4L10.8 15L15.8 9.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VectorScheduleCal({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3.5V6.5M16 3.5V6.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="14.75" r="2" fill="currentColor" />
    </svg>
  );
}

export function VectorInvoiceRupee({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <path d="M6 3.5H15L18.5 7V20.5H6V3.5Z" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M9.5 9.5H14.5M9.5 12.2H14.5M11.2 9.5C12.8 9.5 13.5 10.4 13.5 11.4C13.5 12.6 12.5 13.5 10.5 13.5L13.8 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VectorClientsGroup({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4', className)} aria-hidden="true" {...props}>
      <circle cx="9.5" cy="8.5" r="3.2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.5 19.5C3.5 16.4 6.2 14.5 9.5 14.5C12.8 14.5 15.5 16.4 15.5 19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="16.5" cy="9.5" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M17.5 15C19.4 15.5 20.5 17 20.5 19.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
