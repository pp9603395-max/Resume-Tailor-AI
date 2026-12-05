# ResumeTailor AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}`, `/resumes/{resumeId}`, and `/learningProgress/{progressId}` belongs exclusively to a single authenticated, email-verified user (`request.auth.uid`). No cross-user reads, queries, updates, or deletes are permitted.
2. **PII Isolation**: `/users/{userId}` stores email and displayName and is strictly restricted to `request.auth.uid == userId`. Collection listing of `/users` is permanently denied (`allow list: if false`).
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. Server timestamps (`request.time`) are strictly enforced on `createdAt` (create) and `updatedAt` (create & update).
4. **Strict Field Allowlisting (Anti-Shadow-Field)**: Every `create` enforces exact `hasAll` + `hasOnly` key sets, and every `update` uses action-based `affectedKeys().hasOnly(...)` combined with full `isValid[Entity](incoming())` re-validation.
5. **Bounded Payloads & Path Hardening**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string/number field enforces explicit type and `.size()` / range bounds.
6. **Secure List Queries**: `/resumes` and `/learningProgress` `allow list` rules explicitly check `resource.data.ownerId == request.auth.uid` so queries without matching `where('ownerId', '==', uid)` are rejected server-side.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Resume Read**: `GET /resumes/res_1` with `auth: null`.
2. **Cross-User Profile PII Read**: `GET /users/victim_uid` as `attacker_uid`.
3. **User Collection Scraping**: `LIST /users` as any authenticated user.
4. **Cross-User Resume Ownership Spoofing**: `CREATE /resumes/res_spoof` with `ownerId: "victim_uid"` while authenticated as `attacker_uid`.
5. **Shadow Field Injection on Profile**: `CREATE /users/user_1` including unexpected ghost field `isAdmin: true`.
6. **Shadow Field Update on Resume**: `UPDATE /resumes/res_1` adding ghost field `verified: true`.
7. **Unverified Email Write**: `CREATE /resumes/res_unverified` with `email_verified: false`.
8. **Path ID Poisoning**: `CREATE /resumes/invalid..id/..2000chars` failing `isValidId()`.
9. **Immutable Owner Tampering**: `UPDATE /resumes/res_1` changing `ownerId` or `createdAt`.
10. **Client Timestamp Forgery**: `CREATE /learningProgress/prog_1` passing a forged past timestamp instead of `request.time`.
11. **Value Poisoning / Oversized Payload**: `UPDATE /learningProgress/prog_1` setting `status: "invalid_status"` or `skillName` > 120 chars.
12. **Unfiltered List Scraping**: `LIST /resumes` without `where('ownerId', '==', request.auth.uid)` (rule checks `resource.data.ownerId == request.auth.uid`).
