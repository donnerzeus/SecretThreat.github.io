import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const t = {
    title: 'Nasıl Oynanır',
    rolesTitle: 'Taraflar ve Roller',
    guardian: 'Çoğunluk takımı, kimsenin rolünü bilmez. Amaç: 5 Muhafız yasası geçirmek ya da Gizli Tehdit’i infaz etmek.',
    shadow: 'Azınlık takımı; birbirlerini ve Gizli Tehdit’i tanırlar. Amaç: 6 Gölge yasası geçirmek ya da 3 Gölge yasasından sonra Gizli Tehdit’i Şansölye seçtirmek.',
    threat: 'Gölgelerin lideri. 7–10 kişilik oyunlarda diğer Gölgeleri bilmez. Masanın güvenini kazanıp oyunun sonlarında Şansölye seçilmeye çalışır.',
    flowTitle: 'Tur Akışı',
    steps: [
        '1. Adaylık — Başkan, dönem sınırına takılmayan bir Şansölye adayı seçer.',
        '2. Gizli Oylama — Hayatta olan diğer herkes gizlice EVET ya da HAYIR der; herkes oy verince oylar aynı anda açılır.',
        '3. Yasama — Başkan 3 kart çeker, 1’ini atar. Şansölye kalan 2 karttan 1’ini atar, son kart yürürlüğe girer.',
        '4. Başkanlık Güçleri — Gölge yasaları geçtikçe Soruşturma, Deste Gözetleme / Özel Seçim, İnfaz ve Veto açılır.',
    ],
    chaos: 'Kaos ve Oda Ömrü: Üst üste 3 seçim başarısız olursa destenin en üstündeki kart kendiliğinden yürürlüğe girer. Boşalan odalar bağlantısı kopanlar için 15 dk açık kalır; 30 dk hareketsiz kalan odalar kapanır.',
};

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
    if (!isOpen) return null;

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="rules-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm">
            <div className="st-card w-full max-w-xl max-h-[88svh] overflow-y-auto p-5 sm:p-6 border-[#4e535c] relative" data-enter>
                <div className="flex items-center justify-between gap-2 mb-5">
                    <div>
                        <p className="font-mono-code text-[10px] uppercase tracking-[0.18em] text-[#ff8666]">
                            Brifing
                        </p>
                        <h2 id="rules-title" className="font-display font-bold text-2xl text-[#eff0f1]">
                            {t.title}
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Kuralları kapat"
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
                            <strong className="text-[#8bbcf8]">Muhafız · </strong>
                            <span>{t.guardian}</span>
                        </div>
                        <div className="p-3 rounded-xl bg-[#2e1915] border border-[#943622]">
                            <strong className="text-[#ff8666]">Gölge · </strong>
                            <span>{t.shadow}</span>
                        </div>
                        <div className="p-3 rounded-xl bg-[#2a1714] border border-[#ff4a1f]/70">
                            <strong className="text-[#ff4a1f]">Gizli Tehdit · </strong>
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
