import React from 'react';
import { cn } from '../../lib/cn';

interface CardProps {
    children: React.ReactNode;
    className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '' }) => {
    return (
        <div className={cn('st-card p-5 sm:p-6', className)}>
            {children}
        </div>
    );
};
