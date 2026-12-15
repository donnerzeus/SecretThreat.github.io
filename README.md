# Secret Threat

**Secret Threat**, *Secret Hitler* oyunundan esinlenilmiş, 5–10 oyunculu gerçek zamanlı sosyal çıkarım oyunudur. Oyuncular **Guardians** ve **Shadows** (artı gizli **Secret Threat**) takımlarına ayrılır.

## Mimari (v2.0 — Supabase)

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, `uqr` (QR davet), PWA.
- **Backend:** Supabase Postgres (`st.*` şeması), `security definer` RPC (`public.st_play`), Anonymous Auth ve RLS korumalı Realtime sinyali (`public.st_signal`).
- **Gerçek Gizlilik:** Politika destesi (`policy_deck`), Başkan/Şansölye elleri (`hand`), gizli oylar, soruşturma sonuçları ve roller yalnızca Postgres'te tutulur; her oyuncuya yalnızca yetkili olduğu görünüm döner.
- **Oda Yaşam Döngüsü:** Boş kalan odalar bağlantı kopmalarına karşı 15 dakika açık kalır; 30 dakika hareketsiz kalan odalar otomatik kapanır.
- **AI Agents (Botlar):** Lobiden eklenen botlar sunucu tarafında oy verir, aday gösterir, yasa geçirir ve başkanlık güçlerini kullanır.

## Geliştirme ve Yayın

```sh
cp .env.example .env.local
# VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY değerlerini ekle
npm ci
npm test
npm run dev
```

GitHub Pages yayını `.github/workflows/pages.yml` üzerinden `main` dalına push edildiğinde otomatik yapılır (`VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` repository variable olarak tanımlanır). Veritabanı şeması `supabase/migrations/202612150001_secret_threat.sql` dosyasındadır.
