import React from 'react';
import type { Role, Team } from '../../types';
import { Button } from '../ui/Button';
import { roleLabel } from '../../i18n';
import { Shield, Skull, Crown, Eye, X } from 'lucide-react';

interface RoleModalProps {
    isOpen: boolean;
    role: Role;
    team: Team;
    teammates?: string[];
    secretThreatName?: string;
    isDead?: boolean;
    onClose: () => void;
}

export const RoleModal: React.FC<RoleModalProps> = ({
    isOpen,
    role,
    team,
    teammates,
    secretThreatName,
    isDead = false,
    onClose,
}) => {
    if (!isOpen) return null;

    const isGuardian = team === 'Guardians';

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="briefing-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
        >
            <div className="w-full max-w-md st-card p-5 sm:p-6 border-[#4e535c] relative shadow-[0_24px_60px_rgba(0,0,0,0.7)]" data-enter>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kimlik bilgisini gizle"
                    className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#2a2d31] border border-[#454952] grid place-items-center text-[#a6a9b0] hover:text-white"
                >
                    <X className="w-4 h-4" />
                </button>

                <p className="font-mono-code text-[11px] uppercase tracking-[0.18em] text-[#ff8666] mb-1">
                    Gizli Dosya
                </p>
                <h2 id="briefing-title" className="font-display font-bold text-2xl text-[#eff0f1] mb-4">
                    GİZLİ BRİFİNG
                </h2>

                <div
                    className={`rounded-xl p-5 mb-4 border text-center ${
                        isGuardian
                            ? 'bg-[#162234] border-[#385c8c]'
                            : 'bg-[#2e1915] border-[#943622]'
                    }`}
                >
                    {role === 'Guardian' && <Shield className="w-14 h-14 text-[#5b9cf0] mx-auto mb-2.5" />}
                    {role === 'Shadow' && <Skull className="w-14 h-14 text-[#ff4a1f] mx-auto mb-2.5" />}
                    {role === 'SecretThreat' && <Crown className="w-14 h-14 text-[#ff4a1f] mx-auto mb-2.5" />}

                    <p className="font-mono-code text-[11px] uppercase tracking-[0.15em] text-[#c5c8ce]">
                        {isGuardian ? 'Muhafız Tarafı' : 'Gölge Tarafı'}
                    </p>
                    <h3 className={`font-display font-bold text-3xl uppercase mt-1 ${isGuardian ? 'text-[#8bbcf8]' : 'text-[#ff8666]'}`}>
                        {roleLabel(role)}
                    </h3>
                    <p className="text-xs text-[#d0d3da] mt-2 leading-relaxed">
                        {isGuardian
                            ? '5 Muhafız yasası geçir ya da Gizli Tehdit’i infaz et.'
                            : '6 Gölge yasası geçir ya da 3 Gölge yasasından sonra Gizli Tehdit’i Şansölye seçtir.'}
                    </p>
                </div>

                <div className="bg-[#16171a] border border-[#34373d] p-3.5 rounded-xl mb-5 text-left">
                    <h4 className="font-mono-code text-[11px] font-semibold text-[#9c9ea3] uppercase mb-2 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-[#ff4a1f]" /> {isDead ? 'Hayalet Modu Bilgisi' : 'Sadece Senin Gözlerin İçin'}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[#d6d8de]">
                        {isDead ? (
                            <>
                                {secretThreatName && (
                                    <li className="text-[#ff8666] font-semibold">Gizli Tehdit: {secretThreatName}</li>
                                )}
                                {teammates?.map((line) => (
                                    <li key={line}>{line}</li>
                                ))}
                            </>
                        ) : role === 'Guardian' ? (
                            <li>Gizli bir bilgin yok. Oyları ve kimin hangi yasayı attığını dikkatle izle.</li>
                        ) : role === 'SecretThreat' ? (
                            teammates && teammates.length > 0 ? (
                                <li className="text-[#ff9c82]">Gölgelerin: {teammates.join(', ')}</li>
                            ) : (
                                <li>7 ve üzeri ajanlı oyunlarda Gölgelerin kim olduğunu bilmezsin. Masanın güvenini kazan.</li>
                            )
                        ) : (
                            <>
                                {secretThreatName && (
                                    <li className="text-[#ff8666] font-semibold">Gizli Tehdit: {secretThreatName}</li>
                                )}
                                {teammates && teammates.length > 0 && (
                                    <li className="text-[#ff9c82]">Diğer Gölgeler: {teammates.join(', ')}</li>
                                )}
                                {!secretThreatName && (!teammates || teammates.length === 0) && (
                                    <li>Gizli Tehdit’i iktidara taşımak için gizlice çalış.</li>
                                )}
                            </>
                        )}
                    </ul>
                </div>

                <Button onClick={onClose} className="w-full" size="lg" variant="secondary">
                    Görevimi Anladım
                </Button>
            </div>
        </div>
    );
};
