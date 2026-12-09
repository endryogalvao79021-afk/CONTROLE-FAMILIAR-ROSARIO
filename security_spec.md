# Security Specification — Controle Financeiro Familiar

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A `/users/{userId}` document and every `/users/{userId}/accounts/{accountId}` sub-document can only be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and (`email_verified == true` for Google/email or `sign_in_provider == 'facebook.com'`). Blanket `list` on `/users` is denied.
2. **Master Gate Relational Sync**: Every single-document operation (`get`, `create`, `update`, `delete`) on `/users/{userId}/accounts/{accountId}` verifies via `get()` that the parent `/users/{userId}` document exists and belongs to `request.auth.uid`, and `allow list` validates `existing().ownerId == request.auth.uid` without `get()`/`exists()` calls.
3. **Strict Schema & Bounded Arrays**: Both `UserProfile` and `FamilyAccount` enforce `hasAll` + `hasOnly` key allowlists, string length limits on every string field, server timestamp equality (`request.time`) on `createdAt`/`updatedAt`, immutable `uid`/`ownerId`/`createdAt` on updates, and array size bounds (`<= 50` rows per financial block) with element structure validation.
4. **No Self-Assigned Roles**: Role/privilege fields (such as `role`, `isAdmin`, `isVerified`) are completely rejected by strict `hasOnly()` allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: Read or write `/users/u1` or `/users/u1/accounts/a1` when `request.auth == null`.
2. **Cross-Tenant User Read (PII Leak)**: User `u2` reads `/users/u1` or `/users/u1/accounts/a1`.
3. **Blanket User List Scraping**: Authenticated user queries `list` on `/users`.
4. **Cross-Tenant Owner Spoofing on Create**: User `u2` creates `/users/u2/accounts/a1` with `ownerId: "u1"` or creates `/users/u1/accounts/a1`.
5. **Shadow / Ghost Field Injection**: User `u1` writes `/users/u1` with `{ ...validProfile, isAdmin: true }` or `/users/u1/accounts/a1` with `{ ...validAccount, isVerified: true }`.
6. **Immutable Field Mutation**: User `u1` updates `/users/u1` changing `uid` or `createdAt`, or updates `/users/u1/accounts/a1` changing `ownerId` or `createdAt`.
7. **Client-Spoofed Timestamp**: User `u1` creates or updates `/users/u1/accounts/a1` with `updatedAt` set to a past client timestamp instead of `request.time`.
8. **ID Poisoning**: User `u1` writes `/users/u1/accounts/${'a'.repeat(300)}` or uses invalid characters (`../badId`).
9. **Resource Exhaustion / Denial of Wallet (Oversized String)**: User `u1` sets `familyName` or `displayName` to a 5,000-character string.
10. **Unbounded Array Attack**: User `u1` writes `incomes` with 51+ entries to `/users/u1/accounts/a1`.
11. **Value Poisoning in Array Element**: User `u1` writes `incomes: [{ id: 123, name: true, extra: "bad" }]` with invalid types/keys.
12. **Orphaned Account Write**: User `u1` creates `/users/u1/accounts/a1` when parent `/users/u1` does not exist.
