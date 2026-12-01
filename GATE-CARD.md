# KARTU GATE — post-x-the-agent-builds-a-game-from-20261201-0800

Slug: `post-x-the-agent-builds-a-game-from-20261201-0800`
Judul: The agent builds a game from one prompt
Pot: $100, 50 paid places (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3, 6–14 $2, 15–50 $1)
Deadline entries: 2026-12-02T08:00:00Z (15:00 WIB 2 Des 2026)
Hasil diumumkan: 2026-12-16T14:00:00Z
Entries saat kartu dibuat: 215 (leaderboard live 2026-12-01 ~17:00 WIB)

## Rank key
Skor post X = counted views + 10 × (likes + reposts + quotes + replies).
Counted views dibatasi: 100 + 100 × (likes + replies); views di atas itu tidak
menambah skor. Repost/quote tetap +10 tapi tidak membuka views.
Rank key resmi leaderboard: `score`, tie-break `views`, lalu earlier receipt.
Tidak ada check yang membaca isi video — yang dinilai hanya angka post X.

## Gate (bar yang harus dilewati)
- Garis bayar saat ini (live leaderboard 2026-12-01 ~17:00 WIB): rank 50 = skor 21,
  rank 1 = 7269 (6069 views, 110 likes), rank 2 = 1402, rank 3 = 180.
  Garis akan naik sampai deadline; submitter WAJIB cek ulang garis rank-50
  saat submit — kalau skor live post < garis rank-50 saat itu, NO-GO.
- Bar lokal (terukur sebelum submit): SEMUA harus lolos —
  (a) repo publik, dibuat setelah opening, lisensi OSI, main.ts Node 22 di root
      yang menyalin POST.json ke /output;
  (b) POST.json berisi URL post X asli (bukan placeholder);
  (c) video 1080×1920, ~30 dtk, hook ≤2 dtk, prompt ditampilkan, agent bekerja
      ditampilkan, gameplay ASLI dari engine yang dikirim, end card referral
      make.fun 9:16 di 2,5 dtk terakhir + kode referral di field-nya;
  (d) teks post memuat baris wajib + play code kompetisi ini;
  (e) akun posting publik, post tetap tayang sampai hasil keluar.
- Patokan histori: entry format sama 22 Nov (Orbit Dodge) skor 7, PLACED tanpa
  hadiah. Skor 7 tidak cukup di ronde ini (garis 50 sudah 21). Video saja tidak
  menang — engagement post yang menang; video yang bagus + post cepat dari
  @smartaldhe adalah satu-satunya jalur.

## Teknik (§3 metric-first-win)
D — Iterasi format vs rubrik judge (di sini: rubrik = skor engagement X).
5 konsep video di-generate dan di-self-judge sebelum pilih 1 (lihat bawah).
Yang dipilih: konsep 1 — pola terbukti entry 22 Nov (hook + prompt diketik +
terminal agent + gameplay asli + end card), dengan game BARU (Neon Breakout,
bukan Orbit Dodge) dan hook baru. Alasan: satu-satunya format yang sudah
terbukti PLACED di kompetisi ini; format lain belum terbukti di ronde ini.

### 5 konsep (self-judge vs pendorong skor: hook 2 dtk pertama, kejelasan prompt, gameplay asli, CTA)
1. Hook besar + prompt diketik + terminal + gameplay asli + end card — TERBUKTI (22 Nov PLACED). Skor konsep: 9/10. DIPILIH.
2. Split-screen prompt vs game jadi secara live — menarik tapi gameplay kecil di layar, skor dibaca lebih sulit. 6/10.
3. Game "tumbuh" keluar dari teks prompt (morph) — eye-candy, tapi tidak menunjukkan agent bekerja. 5/10.
4. Format challenge "60 detik" countdown — tegang, tapi memotong waktu gameplay. 6/10.
5. Narasi selfie "I asked my agent..." — personal, tapi tanpa hook visual kuat di 2 dtk pertama. 5/10.

## Fee + keputusan modal
Fee: $0 (entry_fee null, dikonfirmasi via quota API 2026-12-01).
Keputusan modal: tidak ada yang dibayar. Aturan 99,99% tidak terpicu (tanpa modal).

## Kuota (cek 2026-12-01)
Day cap 6, taken 0, left 6, can_submit true. Kuota hari ini aman (1 Des: 2/6 terpakai sebelum run ini — best-survival + tiny-checkers; slot tersisa 4, entry ini akan jadi yang ke-3).

## Grade lokal — diisi SETELAH build, SEBELUM lapor
- Video: (diisi setelah render — resolusi, durasi, hook, end card)
- Game test: (diisi — jumlah check lolos)
- main.ts run: (diisi — out/POST.json)
- Kit check: (diisi — hasil node cli/makefun.mjs check, bila jalan)
- Margin vs gate: (diisi — checklist a–e + prediksi skor vs garis 21)

## Keputusan submit
(diisi setelah grade lokal + setelah user posting — submitter cek ulang skor live
post vs garis rank-50 saat submit. Jika skor live < garis rank-50 → NO-GO.)
