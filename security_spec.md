# BACHE — Security Specification & Invariants

## 1. Data Invariants
1. **Identity Isolation (`users`)**: Citizen PII (`email`, `name`, `avatar`) is readable only by the owner (`request.auth.uid == userId`) or verified BACHE admins (`Emma`, `Mia`, `Carolina`, `Michaela`, plus `/admins/{uid}`).
2. **Admin Accounts**: Only the four app-exclusive admin accounts (`emma.bache@gmail.com`, `mia.bache@gmail.com`, `carolina.bache@gmail.com`, `michaela.bache@gmail.com` via `password` provider) or UIDs explicitly listed in `/admins/{uid}` satisfy `isAdmin()`.
3. **Citizen Directory (`publicDirectory`)**: Stores non-PII (`uid`, `district`, `visibility`, `createdAt`) exclusively for real citizen accounts so live participant counts never expose emails.
4. **Reports (`reports`)**: Validated via `isValidReport()`. Citizens can only create non-demo reports starting at `status: 'Recibido'` and `raised: 0` with `ownerId == request.auth.uid`.
5. **Donations (`donations`)**: Atomic Firestore transaction enforced with `getAfter(...)` verifying `report.raised == existing.raised + incoming.amount` and blocking donations once `status == 'Resuelto'`.
6. **BACHECITO 3-Minute Dispatches (`dispatches`)**: Created atomically with a report (`existsAfter` check) with `status == 'programado'`, `emailDelivery == 'pendiente'`, `userId == request.auth.uid`, and `userEmail == request.auth.token.email`. Transitions strictly from `'programado'` to `'enviado'`.
7. **Activity Log (`activity`)**: Readable/listable only by `isAdmin()`, immutable after creation, tagged with `userId == request.auth.uid`.

## 2. Adversarial Payloads Blocked ("Dirty Dozen")
1. Unauthenticated read of `/users` or `/dispatches` -> `PERMISSION_DENIED`.
2. Non-admin citizen listing `/users` or `/activity` -> `PERMISSION_DENIED`.
3. Citizen attempting to create `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
4. Citizen attempting to update `role` field to `'admin'` on `/users/{uid}` -> `PERMISSION_DENIED`.
5. Non-admin Gmail account attempting admin access -> `PERMISSION_DENIED`.
6. Orphan `/dispatches/{id}` referencing nonexistent `reportId` -> `PERMISSION_DENIED`.
7. Shadow update injecting ghost key `{ isVerified: true }` on `/reports` or `/dispatches` -> `PERMISSION_DENIED`.
8. Donating to a `'Resuelto'` report -> `PERMISSION_DENIED`.
9. Creating `/donations/{id}` without incrementing parent `report.raised` atomically -> `PERMISSION_DENIED`.
10. Over-length document ID (>128 chars or invalid chars) -> `PERMISSION_DENIED`.
11. Spoofed `userEmail` mismatch in `/dispatches` creation -> `PERMISSION_DENIED`.
12. Modifying immutable `createdAt` or `ownerId` on `/reports` update -> `PERMISSION_DENIED`.
