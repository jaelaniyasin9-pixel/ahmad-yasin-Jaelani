# Security Specification — PilkadesGaspollWakan2027

## 1. Data Invariants
1. **Verified Identity**: Seluruh operasi baca/tulis pada Firestore wajib dilakukan oleh pengguna Google terverifikasi (`request.auth != null && request.auth.token.email_verified == true`).
2. **Ownership & Role Integrity**: Dokumen milik petugas lapangan wajib menyimpan `createdByUid == request.auth.uid` (atau `submittedByUid == request.auth.uid` untuk hasil TPS) dan tidak dapat dipalsukan atau dipindahtangankan saat update.
3. **Strict TPS Scoping**: Petugas saksi yang hanya ditugaskan pada satu TPS oleh Admin pada `/authorized_emails/{email}` tidak dapat mengubah perolehan suara TPS lain.
4. **No Self-Assigned Privileges**: Pengguna biasa dilarang menulis ke `/admins/{uid}` atau `/authorized_emails/{email}`; hanya admin utama atau admin terdaftar yang berhak mengelola peran.
5. **Bounded Payloads & Temporal Integrity**: Seluruh ID wajib memenuhi `^[a-zA-Z0-9_\-]+$` (<= 128 karakter), setiap string/array dibatasi panjangnya, foto C1 dibatasi ukuran aman dokumen Firestore, dan timestamp `updatedAt` / `createdAt` / `votedAt` diverifikasi menggunakan `request.time`.
6. **Zero Shadow Fields**: Seluruh `create` memvalidasi `keys().hasAll(...) && keys().hasOnly(...)` dan seluruh `update` memvalidasi `affectedKeys().hasOnly(...)`.
7. **Cross-Officer Anti-Duplication Lock**: Setiap entri pemilih pada `/voters/{voterId}` disinkronkan secara atomik dengan `/voter_locks/{lockId}` (berbasis identitas ternormalisasi `nama + dusun + tps`) agar petugas Kordus maupun Relawan lain tidak dapat menimpa atau menginput ganda warga yang sudah terdata.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read/write pada `/tps_results/tps-01`.
2. Unverified email token (`email_verified: false`) mencoba menulis ke `/voters/v-1`.
3. Non-admin mencoba self-promote dengan menulis `/admins/{uid}`.
4. Petugas non-admin mencoba memodifikasi `/authorized_emails/{email}` untuk menaikkan peran ke `admin`.
5. Payload `tps_results` menyertakan shadow field `isVerified: true` saat `create`.
6. Update `tps_results` dengan `suaraKita` bertipe boolean (`true`) atau angka negatif (`-5`).
7. Update `voters` oleh non-admin yang mencoba mengubah `createdByUid` ke UID orang lain.
8. Petugas TPS 01 mencoba meng-update `/tps_results/tps-02` di luar TPS tugasnya.
9. Document ID poisoning (> 128 karakter atau mengandung karakter ilegal `/` / `$`) pada `/voters/{id}`.
10. Blanket `list` query pada `/team_accounts` atau `/dpt_entries` oleh pengguna non-admin.
11. Menyisipkan timestamp palsu (`updatedAt` bukan `request.time`) pada operasi `create`/`update`.
12. Warga mencoba mengirim `evote_ballots` saat `/campaign_config/evote` memiliki `isOpen: false` atau `allowPublicAccess: false`.
13. Petugas Kordus/Relawan lain mencoba menimpa `/voter_locks/{lockId}` milik petugas berbeda atau membaca `/voter_locks` di luar TPS tugasnya.
