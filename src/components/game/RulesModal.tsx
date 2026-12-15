import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { X, Globe } from 'lucide-react';

interface RulesModalProps {
    isOpen: boolean;
    onClose: () => void;
}

type Language = 'en' | 'tr';

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
    const [lang, setLang] = useState<Language>('tr');

    if (!isOpen) return null;

    const content = {
        en: {
            title: 'Field Manual',
            rolesTitle: 'Factions & Roles',
            guardian: 'Majority team. Know no one. Pass 5 Guardian policies or execute the Secret Threat.',
            shadow: 'Minority team. Know each other and the Secret Threat. Pass 6 Shadow policies or elect the Secret Threat as Chancellor after 3 Shadow policies.',
            threat: 'Does not know fellow Shadows in 7–10 player games. Gain trust and get elected Chancellor late in the match.',
            flowTitle: 'Turn Sequence',
            steps: [
                '1. Nomination — Current President picks an eligible Chancellor (respecting term limits).',
                '2. Secret Ballot — All other living agents vote JA or NEIN secretly; votes reveal simultaneously.',
                '3. Legislation — President draws 3 cards, discards 1. Chancellor receives 2, discards 1, enacts the last.',
                '4. Executive Powers — Enacting Shadow policies unlocks Investigate, Peek / Special Election, Execution, and Veto.',
            ],
            chaos: 'Chaos & Rooms: 3 failed elections enact the top card automatically. Empty rooms stay open 15 minutes for disconnects and close after 30 minutes of inactivity.',
        },
        tr: {
            title: 'Nasıl Oynanır',
            rolesTitle: 'Taraflar ve Roller',
            guardian: 'Çoğunluk takımıdır, kimseyi tanımazlar. Amaç: 5 Guardian politikası geçirmek veya Secret Threat’i infaz etmek.',
            shadow: 'Azınlık takımıdır, birbirlerini ve Secret Threat’i tanırlar. Amaç: 6 Shadow politikası geçirmek veya 3 Shadow politikasından sonra Secret Threat’i Şansölye seçtirmek.',
            threat: '7–10 kişilik oyunlarda diğer Shadow’ları bilmez. Masanın güvenini kazanıp Şansölye seçilmeye çalışır.',
            flowTitle: 'Tur Akışı',
            steps: [
                '1. Adaylık — Başkan, dönem sınırlamasına takılmayan bir Şansölye adayı seçer.',
                '2. Gizli Oylama — Diğer tüm yaşayan oyuncular gizlice JA veya NEIN oyu verir; herkes oy verince aynı anda açılır.',
                '3. Yasama — Başkan 3 kart çeker, 1’ini atar. Şansölye kalan 2 karttan 1’ini atar, son kart yasalaşır.',
                '4. Başkanlık Güçleri — Shadow politikaları geçtikçe Soruşturma, Deste Gözetleme / Özel Seçim, İnfaz ve Veto açılır.',
            ],
            chaos: 'Kaos ve Oda Ömrü: Üst üste 3 oylama reddedilirse destenin en üstündeki kart otomatik yasalaşır. Boşalan odalar bağlantı kopmalarına karşı 15 dk açık kalır, 30 dk hareketsiz odalar otomatik kapanır.',
        },
    };

    const t = content[lang];

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="rules-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm">
            <div className="st-card w-full max-w-xl max-h-[88svh] overflow-y-auto p-5 sm:p-6 border-[#4e535c] relative" data-enter>
                <div className="flex items-center justify-between gap-2 mb-5">
                    <div>
                        <p className="font-mono-code text-[10px] uppercase tracking-[0.18em] text-[#ff8666]">
                            Briefing
                        </p>
                        <h2 id="rules-title" className="font-display font-bold text-2xl text-[#eff0f1]">
                            {t.title}
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setLang(lang === 'en' ? 'tr' : 'en')}
                            className="inline-flex items-center gap-1.5"
                        >
                            <Globe className="w-3.5 h-3.5 text-[#ff4a1f]" />
                            {lang === 'en' ? 'Türkçe' : 'English'}
                        </Button>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close rules"
                            className="w-9 h-9 rounded-lg bg-[#2a2d31] border border-[#454952] grid place-items-center text-[#a6a9b0] hover:text-white"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="space-y-5 text-sm text-[#c5c8ce]">
                    <section className="space-y-2">
                        <h3 className="font-mono-code text-xs uppercase tracking-wider text-[#e8bc6a]">{t.rolesTitle}</h3>
                        <div className="p-3 rounded-xl bg-[#162234] border border-[#385c8c]">
                            <strong className="text-[#8bbcf8]">Guardian · </strong>
                            <span>{t.guardian}</span>
                        </div>
                        <div className="p-3 rounded-xl bg-[#2e1915] border border-[#943622]">
                            <strong className="text-[#ff8666]">Shadow · </strong>
                            <span>{t.shadow}</span>
                        </div>
                        <div className="p-3 rounded-xl bg-[#2a1714] border border-[#ff4a1f]/70">
                            <strong className="text-[#ff4a1f]">Secret Threat · </strong>
                            <span>{t.threat}</span>
                        </div>
                    </section>

                    <section className="space-y-2">
                        <h3 className="font-mono-code text-xs uppercase tracking-wider text-[#e8bc6a]">{t.flowTitle}</h3>
                        <div className="space-y-2">
                            {t.steps.map((step) => (
                                <p key={step} className="p-3 rounded-xl bg-[#1a1c1f] border border-[#34373d] text-xs leading-relaxed">
                                    {step}
                                </p>
                            ))}
                        </div>
                    </section>

                    <p className="p-3.5 rounded-xl bg-[#25272b] border-l-2 border-[#ff4a1f] text-xs text-[#b5b8c0] leading-relaxed">
                        {t.chaos}
                    </p>
                </div>
            </div>
        </div>
    );
};
