// Türkçe arayüz metinleri.
// Sunucu (Supabase) mesajları İngilizce gelmeye devam eder; burada sadece ekranda çevrilir.
// Böylece veritabanı ve oyun kuralları hiç değişmez.
import type { PolicyType, Role, Team } from './types';

export const roleLabel = (role: Role | null | undefined): string => {
    if (role === 'Guardian') return 'Muhafız';
    if (role === 'Shadow') return 'Gölge';
    if (role === 'SecretThreat') return 'Gizli Tehdit';
    return '';
};

export const teamLabel = (team: Team | null | undefined): string => {
    if (team === 'Guardians') return 'Muhafızlar';
    if (team === 'Shadows') return 'Gölgeler';
    return '';
};

export const policyLabel = (policy: PolicyType): string => (policy === 'Guardian' ? 'Muhafız' : 'Gölge');

const SERVER_MESSAGES: Record<string, string> = {
    // istemci
    'Game server is not configured.': 'Oyun sunucusu ayarlanmamış.',
    'Anonymous sign-in failed.': 'Giriş yapılamadı. Tekrar dene.',
    'Could not reach game server. Check your connection and try again.':
        'Oyun sunucusuna ulaşılamadı. Bağlantını kontrol edip tekrar dene.',
    'Could not connect. Please try again.': 'Bağlanılamadı. Tekrar dene.',
    'Could not join operation.': 'Operasyona katılınamadı.',
    'Action failed.': 'İşlem yapılamadı.',
    // sunucu
    'Authentication required.': 'Önce giriş yapman gerekiyor.',
    'Codename must be 2–16 characters.': 'Kod adı 2–16 karakter olmalı.',
    'You can create at most 6 operations per hour.': 'Saatte en fazla 6 operasyon kurabilirsin.',
    'Enter a valid operation code.': 'Geçerli bir operasyon kodu gir.',
    'Operation not found.': 'Operasyon bulunamadı.',
    'This operation closed due to inactivity.': 'Bu operasyon uzun süre hareketsiz kaldığı için kapandı.',
    'You are not part of this operation.': 'Bu operasyonun bir parçası değilsin.',
    'Operation already in progress.': 'Bu operasyon çoktan başladı.',
    'Operation is full.': 'Operasyon dolu.',
    'That codename is already taken in this room.': 'Bu kod adı bu odada zaten alınmış.',
    'State updated. Please review.': 'Oyun güncellendi, ekrana bir göz at.',
    'Only the host can add AI agents.': 'Yapay zekâ ajanı sadece kurucu ekleyebilir.',
    'Only the host can remove agents.': 'Ajanları sadece kurucu çıkarabilir.',
    'Cannot remove yourself.': 'Kendini çıkaramazsın.',
    'Only the host can start the operation.': 'Operasyonu sadece kurucu başlatabilir.',
    'Need between 5 and 10 agents to start.': 'Başlamak için 5 ile 10 arası ajan gerekiyor.',
    'Only the host can start a new operation.': 'Yeni operasyonu sadece kurucu başlatabilir.',
    'Only the current President can nominate a Chancellor.': 'Şansölye adayını sadece şu anki Başkan gösterebilir.',
    'That agent is not eligible for Chancellor (term-limited or eliminated).':
        'Bu ajan Şansölye olamaz (dönem sınırı ya da elendi).',
    'Voting is not open.': 'Oylama açık değil.',
    'You cannot vote in this election.': 'Bu seçimde oy kullanamazsın.',
    'Invalid vote.': 'Geçersiz oy.',
    'You already voted.': 'Zaten oy verdin.',
    'Only the host can force end voting.': 'Oylamayı sadece kurucu kapatabilir.',
    'Not in voting results phase.': 'Şu an oylama sonuçları aşamasında değiliz.',
    'Waiting for the President to proceed.': 'Başkanın devam etmesi bekleniyor.',
    'Game is not active.': 'Oyun aktif değil.',
    'Only the President can discard right now.': 'Şu an sadece Başkan yasa atabilir.',
    'Only the Chancellor can discard right now.': 'Şu an sadece Şansölye yasa atabilir.',
    'Not in legislating phase.': 'Şu an yasama aşamasında değiliz.',
    'Invalid policy.': 'Geçersiz yasa.',
    'Selected policy is not in hand.': 'Seçilen yasa elinde yok.',
    'Veto is not available right now.': 'Veto şu an kullanılamaz.',
    'Only the President can respond to a Veto.': 'Vetoya sadece Başkan cevap verebilir.',
    'Invalid veto response.': 'Geçersiz veto cevabı.',
    'Cannot investigate right now.': 'Şu an soruşturma yapılamaz.',
    'Select an eligible, uninvestigated agent.': 'Daha önce soruşturulmamış bir ajan seç.',
    'Cannot end investigation right now.': 'Soruşturma şu an bitirilemez.',
    'Cannot execute right now.': 'Şu an infaz yapılamaz.',
    'Select a living agent to execute.': 'İnfaz için hayatta olan bir ajan seç.',
    'Cannot call Special Election right now.': 'Şu an özel seçim ilan edilemez.',
    'Select a living agent.': 'Hayatta olan bir ajan seç.',
    'Cannot end policy peek right now.': 'Deste gözetleme şu an bitirilemez.',
    'Unknown operation command.': 'Bilinmeyen komut.',
};

export const trServer = (msg: string): string => {
    if (!msg) return msg;
    if (SERVER_MESSAGES[msg]) return SERVER_MESSAGES[msg];
    if (msg.startsWith('Operation code: ')) return `Operasyon kodu: ${msg.slice(16)}`;
    return msg;
};

const WIN_REASONS: Record<string, string> = {
    '5 Guardian policies enacted': '5 Muhafız yasası yürürlüğe girdi.',
    '6 Shadow policies enacted': '6 Gölge yasası yürürlüğe girdi.',
    'Secret Threat elected Chancellor after 3 Shadow policies': '3 Gölge yasasından sonra Gizli Tehdit Şansölye seçildi.',
    'Secret Threat executed': 'Gizli Tehdit infaz edildi.',
};

export const trWinReason = (reason: string | null | undefined): string =>
    reason ? WIN_REASONS[reason] ?? reason : 'Operasyon sona erdi.';

const POWERS: Record<string, string> = {
    INVESTIGATE: 'SORUŞTURMA',
    EXECUTION: 'İNFAZ',
    SPECIAL_ELECTION: 'ÖZEL SEÇİM',
    PEEK: 'DESTE GÖZETLEME',
};

const pol = (p: string) => (p === 'Guardian' ? 'Muhafız' : 'Gölge');
const team = (t: string) => (t === 'Guardians' ? 'Muhafızlar' : 'Gölgeler');

// Sıra önemli: önce birleşik/kesin mesajlar, sonra isimli kalıplar.
const LOG_RULES: Array<[RegExp, string | ((...m: string[]) => string)]> = [
    [/^Operation initialized! Roles assigned secretly\.$/, 'Operasyon başladı! Roller gizlice dağıtıldı.'],
    [/^All votes cast\. Revealing results\.\.\.$/, 'Herkes oy verdi. Sonuçlar açılıyor...'],
    [/^Voting forced closed by Host\. Missing votes counted as NEIN\.$/, 'Oylamayı kurucu kapattı. Eksik oylar HAYIR sayıldı.'],
    [/^President discarded 1 policy and passed 2 to the Chancellor\.$/, 'Başkan 1 yasayı attı, kalan 2 yasayı Şansölye’ye verdi.'],
    [/^President approved the Veto\. Policies discarded\.$/, 'Başkan vetoyu onayladı. Yasalar atıldı.'],
    [/^President rejected the Veto\. Chancellor must enact a policy\.$/, 'Başkan vetoyu reddetti. Şansölye bir yasayı yürürlüğe koymak zorunda.'],
    [/^(Guardian|Shadow) Policy enacted! (Guardians|Shadows) Win!$/, (_, p, t) => `${pol(p)} yasası yürürlüğe girdi! ${team(t)} kazandı!`],
    [/^A (Guardian|Shadow) Policy has been enacted! \((\d+)\/(\d+)\)$/, (_, p, a, b) => `Bir ${pol(p)} yasası yürürlüğe girdi! (${a}/${b})`],
    [/^Presidential Power unlocked: (.+)$/, (_, p) => `Başkanlık gücü açıldı: ${POWERS[p] ?? p}`],
    [/^Vote passed \((\d+)–(\d+)\)! (.+) elected Chancellor\.$/, (_, y, n, c) => `Oylama kabul edildi (${y}–${n})! Yeni Şansölye: ${c}.`],
    [/^Vote failed \((\d+)–(\d+)\)\. Election tracker: (\d+)\/3\.$/, (_, y, n, k) => `Oylama reddedildi (${y}–${n}). Seçim sayacı: ${k}/3.`],
    [/^(.+) \(SECRET THREAT\) elected Chancellor! Shadows Win!$/, (_, c) => `${c} (GİZLİ TEHDİT) Şansölye seçildi! Gölgeler kazandı!`],
    [/^(.+) executed (.+) \(SECRET THREAT\)! Guardians Win!$/, (_, a, b) => `${a} infaz etti: ${b} (GİZLİ TEHDİT)! Muhafızlar kazandı!`],
    [/^(.+) executed (.+)\.$/, (_, a, b) => `${a} infaz etti: ${b}.`],
    [/^(.+) nominated (.+) as Chancellor\.$/, (_, a, b) => `${a} Şansölye adayı gösterdi: ${b}.`],
    [/^(.+) called a Special Election for (.+)\.$/, (_, a, b) => `${a} özel seçim ilan etti. Yeni Başkan: ${b}.`],
    [/^(.+) finished peeking at the top 3 policies\.$/, (_, a) => `${a} destedeki ilk 3 yasaya baktı.`],
    [/^(.+) peeked at the top 3 policies\.$/, (_, a) => `${a} destedeki ilk 3 yasaya baktı.`],
    [/^(.+) requested a Veto!$/, (_, a) => `${a} veto istedi!`],
    [/^(.+) approved the Veto\.$/, (_, a) => `${a} vetoyu onayladı.`],
    [/^(.+) rejected the Veto\.$/, (_, a) => `${a} vetoyu reddetti.`],
    [/^(.+) investigated (.+)\.$/, (_, a, b) => `${a} soruşturma yaptı: ${b}.`],
];

// Kaos mesajları birleşik gelir: "<neden> <yasa> Policy enacted ..."
const CHAOS_PREFIX: Array<[string, string]> = [
    ['3 failed elections!', 'Üst üste 3 başarısız seçim!'],
    ['Veto approved (3rd failed govt)!', 'Veto onaylandı (3. başarısız hükümet)!'],
];

export const trLog = (msg: string): string => {
    for (const [en, tr] of CHAOS_PREFIX) {
        if (msg.startsWith(en + ' ')) {
            const rest = msg.slice(en.length + 1);
            let m = rest.match(/^(Guardian|Shadow) Policy enacted — (Guardians|Shadows) Win!$/);
            if (m) return `${tr} ${pol(m[1])} yasası yürürlüğe girdi — ${team(m[2])} kazandı!`;
            m = rest.match(/^(Guardian|Shadow) Policy enacted by Chaos!$/);
            if (m) return `${tr} Kaos: ${pol(m[1])} yasası kendiliğinden yürürlüğe girdi!`;
            return `${tr} ${rest}`;
        }
    }
    for (const [re, out] of LOG_RULES) {
        const m = msg.match(re);
        if (m) return typeof out === 'string' ? out : out(...(m as unknown as string[]));
    }
    return msg;
};
