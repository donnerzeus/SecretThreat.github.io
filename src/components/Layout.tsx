import React from 'react';

interface LayoutProps {
    children: React.ReactNode;
    atmosphere?: 'neutral' | 'shadow' | 'guardian';
    maxWidth?: 'narrow' | 'wide';
}

export const Layout: React.FC<LayoutProps> = ({
    children,
    atmosphere = 'neutral',
    maxWidth = 'wide',
}) => {
    return (
        <div className="st-shell flex flex-col" data-atmosphere={atmosphere}>
            <main
                id="main-content"
                tabIndex={-1}
                className={`w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 ${
                    maxWidth === 'narrow' ? 'max-w-[480px]' : 'max-w-[980px]'
                }`}
            >
                {children}
            </main>
            <footer className="w-full max-w-[980px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between text-[11px] font-mono-code text-[#70747d] border-t border-[#292b30]">
                <span>SECRET THREAT · DONNERZEUS</span>
                <span>v2.1</span>
            </footer>
        </div>
    );
};
