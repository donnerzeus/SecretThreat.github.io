import React from 'react';

export const Layout: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
    return (
        <div className={`min-h-screen bg-background text-white flex flex-col items-center justify-center p-4 overflow-x-hidden relative transition-colors duration-1000 ${className}`}>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-800 via-background to-background opacity-50 pointer-events-none" />
            <div className="relative z-10 w-full max-w-5xl">
                {children}
            </div>
            <div className="absolute bottom-2 right-3 text-xs text-slate-600 opacity-60 font-mono">
                v2.0.0
            </div>
        </div>
    );
};
