import React, { useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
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
        <div role="dialog" aria-modal="true" aria-labelledby="qr-modal-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm">
            <div className="st-card w-full max-w-sm p-5 text-center relative border-[#4e535c]" data-enter>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="QR penceresini kapat"
                    className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#2a2d31] border border-[#454952] grid place-items-center text-[#a6a9b0] hover:text-white"
                >
                    <X className="w-4 h-4" />
                </button>
                <p className="font-mono-code text-[11px] uppercase tracking-[0.18em] text-[#ff8666]">Hızlı Giriş</p>
                <h2 id="qr-modal-title" className="font-display font-bold text-2xl text-[#eff0f1] mt-0.5 mb-1.5">
                    QR ile Katıl
                </h2>
                <p className="text-xs text-[#9c9ea3] mb-4">Telefon kamerasını okut, doğrudan katıl.</p>
                <div className="bg-white p-3 rounded-xl w-52 h-52 mx-auto mb-4 shadow-lg">
                    <img src={svgDataUrl} alt={`${roomId} odası için QR kodu`} className="w-full h-full" />
                </div>
                <div className="font-mono-code text-2xl font-bold tracking-[0.24em] text-[#ff4a1f] mb-4">
                    {roomId}
                </div>
                <div className="flex flex-col gap-2">
                    <Button onClick={handleCopy} className="w-full flex items-center justify-center gap-2">
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Davet Linki Kopyalandı' : 'Davet Linkini Kopyala'}
                    </Button>
                    <Button variant="secondary" onClick={onClose} className="w-full">
                        Kapat
                    </Button>
                </div>
            </div>
        </div>
    );
};
