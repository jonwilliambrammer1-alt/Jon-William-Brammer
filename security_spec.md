# Security Specification — Firestore Rules TDD (Phase 0)

## 1. Data Invariants
1. All application documents live strictly under `/users/{userId}/...` where `userId == request.auth.uid`.
2. Every read/write requires an authenticated user with `request.auth.token.email_verified == true`.
3. Every document stores `ownerId == request.auth.uid`; `ownerId` and `createdAt` are immutable after creation.
4. `email` (PII) is isolated inside `/users/{userId}/profile/info` and is readable/writable strictly by the owning verified user.
5. Every `create` verifies exact required and allowed keys (`hasAll` + `hasOnly`).
6. Every `update` invokes its `isValid[Entity](incoming())` helper first and limits changed keys via `diff(existing()).affectedKeys().hasOnly(...)`.
7. All timestamps (`createdAt`, `updatedAt`) must equal server `request.time`.
8. Every document ID wildcard on `get`/`create`/`update`/`delete` must pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).
9. Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid` alongside path ownership `isOwner(userId)`.
10. Voice command logs are append-only (`allow update: if false;`) and can only be deleted by the owner.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)
1. **Unauthenticated read on profile**: `GET /users/uidA/profile/info` with `auth = null`.
2. **Unverified email spoofing**: `CREATE /users/uidA/profile/info` with `email_verified = false`.
3. **Cross-user profile read (PII leak)**: `GET /users/uidA/profile/info` signed in as `uidB`.
4. **Identity spoofing on create**: `CREATE /users/uidA/recipes/r1` with `{ ownerId: "uidB", ... }` as `uidA`.
5. **Shadow / ghost field injection**: `CREATE /users/uidA/recipes/r1` including `{ isAdmin: true }`.
6. **Owner reassignment on update**: `UPDATE /users/uidA/recipes/r1` changing `ownerId` from `uidA` to `uidB`.
7. **Forged client timestamp**: `CREATE /users/uidA/voiceCommands/v1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Mutating immutable voice command log**: `UPDATE /users/uidA/voiceCommands/v1` attempting to alter `transcript`.
9. **ID poisoning**: `CREATE /users/uidA/recipes/bad$id!...` or 200-character document ID.
10. **Oversized string DoS**: `CREATE /users/uidA/recipes/r1` with 5,000-character `title`.
11. **Invalid enum value**: `CREATE /users/uidA/workspace/state` with `activeMainTab: "admin-panel"`.
12. **Blanket list query scrape**: `LIST /users/uidA/recipes` executed by `uidB`.
