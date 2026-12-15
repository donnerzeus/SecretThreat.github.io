import React from 'react';
import { cn } from '../../lib/cn';

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input: React.FC<InputProps> = ({ className, ...props }) => {
    return (
        <input
            className={cn(
                'w-full min-h-[46px] px-3.5 py-2 bg-[#16171a] border border-[#454952] rounded-xl text-[#eff0f1] placeholder-[#7f838c] focus:outline-none focus:border-[#ff4a1f] transition-colors text-base',
                className,
            )}
            {...props}
        />
    );
};
