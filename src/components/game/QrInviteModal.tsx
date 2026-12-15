import React, { useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { X, Copy, Check } from 'lucide-react';

interface QrInviteModalProps {
    isOpen: boolean;
    roomId: string;
    inviteUrl: string;
    onClose: () => void;
}

export const QrInviteModal: React.FC<QrInviteModalProps> = ({ isOpen, roomId, inviteUrl, onClose }) => {
    const [copied, setCopied] = useState(false);

    const svgDataUrl = useMemo(() => {
        if (!isOpen) return '';
        const svg = renderSVG(inviteUrl, { border: 2 });
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }, [isOpen, inviteUrl]);

    if (!isOpen) return null;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(inviteUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // clipboard unavailable
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
            <Card className="w-full max-w-sm text-center relative border-slate-600">
                <button
                    onClick={onClose}
                    aria-label="Close QR modal"
                    className="absolute top-4 right-4 text-slate-400 hover:text-white"
                >
                    <X className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-bold text-white mb-2">Join via QR</h2>
                <p className="text-sm text-slate-400 mb-4">Scan with your phone camera to join directly.</p>
                <div className="bg-white p-3 rounded-xl w-56 h-56 mx-auto mb-4 shadow-lg">
                    <img src={svgDataUrl} alt={`QR code for room ${roomId}`} className="w-full h-full" />
                </div>
                <div className="text-3xl font-mono font-bold tracking-[0.22em] text-blue-400 mb-5">
                    {roomId}
                </div>
                <div className="flex flex-col gap-2">
                    <Button onClick={handleCopy} className="w-full flex items-center justify-center gap-2">
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
                    </Button>
                    <Button variant="ghost" onClick={onClose} className="w-full">
                        Close
                    </Button>
                </div>
            </Card>
        </div>
    );
};
