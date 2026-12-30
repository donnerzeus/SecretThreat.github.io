import { describe, it, expect } from 'vitest';
import { trLog, trServer, trWinReason } from './i18n';

const cases: Array<[string, string]> = [
    ['Operation initialized! Roles assigned secretly.', 'Operasyon başladı! Roller gizlice dağıtıldı.'],
    ['Barış nominated Erva as Chancellor.', 'Barış Şansölye adayı gösterdi: Erva.'],
    ['All votes cast. Revealing results...', 'Herkes oy verdi. Sonuçlar açılıyor...'],
    ['Vote passed (4–1)! Erva elected Chancellor.', 'Oylama kabul edildi (4–1)! Yeni Şansölye: Erva.'],
    ['Vote failed (2–3). Election tracker: 2/3.', 'Oylama reddedildi (2–3). Seçim sayacı: 2/3.'],
    ['3 failed elections! Shadow Policy enacted by Chaos!', 'Üst üste 3 başarısız seçim! Kaos: Gölge yasası kendiliğinden yürürlüğe girdi!'],
    ['3 failed elections! Guardian Policy enacted — Guardians Win!', 'Üst üste 3 başarısız seçim! Muhafız yasası yürürlüğe girdi — Muhafızlar kazandı!'],
    ['Veto approved (3rd failed govt)! Guardian Policy enacted by Chaos!', 'Veto onaylandı (3. başarısız hükümet)! Kaos: Muhafız yasası kendiliğinden yürürlüğe girdi!'],
    ['A Shadow Policy has been enacted! (3/6)', 'Bir Gölge yasası yürürlüğe girdi! (3/6)'],
    ['Presidential Power unlocked: SPECIAL_ELECTION', 'Başkanlık gücü açıldı: ÖZEL SEÇİM'],
    ['Agent-42 executed Barış (SECRET THREAT)! Guardians Win!', 'Agent-42 infaz etti: Barış (GİZLİ TEHDİT)! Muhafızlar kazandı!'],
    ['Agent-42 executed Barış.', 'Agent-42 infaz etti: Barış.'],
    ['Erva (SECRET THREAT) elected Chancellor! Shadows Win!', 'Erva (GİZLİ TEHDİT) Şansölye seçildi! Gölgeler kazandı!'],
    ['President approved the Veto. Policies discarded.', 'Başkan vetoyu onayladı. Yasalar atıldı.'],
    ['Erva requested a Veto!', 'Erva veto istedi!'],
    ['Erva investigated Barış.', 'Erva soruşturma yaptı: Barış.'],
    ['Erva finished peeking at the top 3 policies.', 'Erva destedeki ilk 3 yasaya baktı.'],
    ['Voting forced closed by Host. Missing votes counted as NEIN.', 'Oylamayı kurucu kapattı. Eksik oylar HAYIR sayıldı.'],
];

describe('Türkçe çeviri', () => {
    it('sunucu günlük mesajlarını çevirir', () => {
        for (const [en, tr] of cases) expect(trLog(en)).toBe(tr);
    });
    it('bilinmeyen mesajı olduğu gibi bırakır', () => {
        expect(trLog('Something new')).toBe('Something new');
    });
    it('hata ve kazanma nedenlerini çevirir', () => {
        expect(trServer('Operation is full.')).toBe('Operasyon dolu.');
        expect(trWinReason('Secret Threat executed')).toBe('Gizli Tehdit infaz edildi.');
    });
});
