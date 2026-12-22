# Security Specification — SIOPS LAT

## 1. Data Invariants
1. Seluruh dokumen di `/users/{userId}/records/{recordId}`, `/users/{userId}/private/{docId}`, dan `/users/{userId}/meta/{docId}` hanya dapat diakses oleh pemiliknya (`request.auth.uid == userId`) dengan `request.auth.token.email_verified == true`.
2. `ownerId` wajib sama dengan `request.auth.uid` saat `create` dan bersifat permanen (immutable) saat `update`.
3. `createdAt` wajib sama dengan `request.time` saat `create` dan immutable saat `update`; `updatedAt` wajib sama dengan `request.time` pada `create` maupun `update`.
4. `moduleId` wajib salah satu dari 15 ID modul resmi dan tidak boleh diubah setelah dibuat.
5. Seluruh ID path dokumen (`userId`, `recordId`, `docId`) wajib memenuhi `isValidId()` (`^[a-zA-Z0-9_\-]+$`, panjang maksimal 128).
6. Tautan lampiran `driveFileUrl` jika diisi wajib diawali `https://drive.google.com/` atau `https://docs.google.com/`.
7. Akses `list` ke koleksi `/users/{userId}/records` dibatasi secara eksplisit pada rule menggunakan `isOwner(userId)` dan `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write ke `/users/u1/records/r1`.
2. Cross-tenant write oleh `u2` ke `/users/u1/records/r1`.
3. Email tidak terverifikasi (`email_verified: false`) mencoba membuat catatan.
4. Identity spoofing: `u1` membuat dokumen dengan `ownerId: "u2"`.
5. Shadow field injection: menambahkan `isAdmin: true` pada `create` atau `update`.
6. Invalid `moduleId`: mengisi `moduleId: "unknown-module"`.
7. Client timestamp spoofing: mengisi `createdAt` dengan tanggal manual, bukan `request.time`.
8. Immutable field tampering: mengubah `ownerId`, `moduleId`, atau `createdAt` saat `update`.
9. Oversized string poisoning: mengisi `title` sepanjang 500 karakter (> 240).
10. Invalid Drive URL scheme: mengisi `driveFileUrl: "javascript:alert(1)"`.
11. Cross-tenant PII read: `u2` membaca `/users/u1/private/profile`.
12. Invalid path ID poisoning: `recordId` sepanjang 200 karakter atau memuat karakter ilegal (`$`, `.`, spasi).
