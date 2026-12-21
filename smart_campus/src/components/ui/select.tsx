import * as React from 'react';
import { cn } from '@/lib/utils';

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-11 w-full rounded-[10px] border border-[rgba(17,17,17,.22)] bg-white px-3 text-sm font-medium text-[#111111] transition-[border-color,box-shadow] duration-150 hover:border-[rgba(17,17,17,.45)] focus-visible:border-[#111111] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(17,17,17,.12)] aria-[invalid=true]:border-[#8A2B1B] disabled:cursor-not-allowed disabled:opacity-55',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export { Select };
