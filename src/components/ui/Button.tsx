import React from 'react';
import { cn } from '../../lib/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
    className,
    variant = 'primary',
    size = 'md',
    ...props
}) => {
    const variants = {
        primary:
            'bg-[#ff4a1f] hover:bg-[#ff623d] text-[#18191b] font-bold border border-[#ff7a57] shadow-[0_6px_20px_rgba(255,74,31,0.22)]',
        secondary:
            'bg-[#2a2d31] hover:bg-[#353940] text-[#eff0f1] font-semibold border border-[#454952]',
        danger:
            'bg-[#8f2414] hover:bg-[#b02d18] text-[#eff0f1] font-bold border border-[#d64a2e]',
        ghost:
            'bg-transparent hover:bg-[#2a2d31] text-[#b4b7be] hover:text-[#eff0f1] border border-transparent',
    };

    const sizes = {
        sm: 'min-h-[38px] px-3 py-1.5 text-xs',
        md: 'min-h-[44px] px-4 py-2 text-sm',
        lg: 'min-h-[48px] px-5 py-3 text-base',
    };

    return (
        <button
            className={cn(
                'rounded-xl transition-all duration-150 enabled:active:translate-y-px disabled:opacity-45 disabled:cursor-not-allowed',
                variants[variant],
                sizes[size],
                className,
            )}
            {...props}
        />
    );
};
