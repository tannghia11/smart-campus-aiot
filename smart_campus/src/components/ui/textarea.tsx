import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[88px] w-full rounded-[10px] border border-[rgba(17,17,17,.22)] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111111] placeholder:font-normal placeholder:text-[#6B6455] transition-[border-color,box-shadow] duration-150 hover:border-[rgba(17,17,17,.45)] focus-visible:border-[#111111] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(17,17,17,.12)] aria-[invalid=true]:border-[#8A2B1B] disabled:cursor-not-allowed disabled:opacity-55',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
