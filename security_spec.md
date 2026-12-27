# Security Specification — Brawl Arena Mobile

## 1. Data Invariants
1. A `players/{playerId}` document contains zero PII (no email, phone, or address) and belongs strictly to `playerId == request.auth.uid`. Non-admins cannot mutate `infiniteBoxes` or another user's profile.
2. Only verified administrators (`artemkaluznui@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}`) may write `/shopConfig/{configId}` or modify arbitrary `/players/{playerId}` documents.
3. A `rooms/{roomId}` document must have a valid `hostUid == request.auth.uid` on creation, bounded `mode` and `status`, and terminal locking once `status == 'finished'`.
4. A `rooms/{roomId}/players/{playerId}` document requires parent room existence (Master Gate), matches `playerId == request.auth.uid`, and bounds numeric coordinates/health/ammo fields.
5. Every string field is length-bounded, every array is size-bounded (max 20-32 items), every document ID matches `^[a-zA-Z0-9_\-]+$`, and every `createdAt`/`updatedAt` equals `request.time`.

## 2. Dirty Dozen Attack Payloads (All Expected `PERMISSION_DENIED`)
1. Shadow field injection on `/players/{uid}`: `{ ...validProfile, isAdmin: true }`.
2. Identity spoofing on `/players/victimUid` creation by `attackerUid`.
3. Non-admin toggling `infiniteBoxes: true` on their own profile.
4. Unverified admin email writing to `/shopConfig/global` with `email_verified: false`.
5. Oversized `username` (100 chars) on `/players/{uid}`.
6. Oversized `unlockedBrawlers` array (100 entries) on `/players/{uid}`.
7. Invalid `roomId` containing spaces or punctuation (`"bad room!"`).
8. Spoofed `hostUid` on `/rooms/{roomId}` creation.
9. Updating a finished room (`status: 'finished'`) as a non-admin.
10. Joining `/rooms/nonexistent/players/{uid}` (orphan subcollection write).
11. Writing another player's `/rooms/{roomId}/players/otherUid`.
12. Fake client `updatedAt` timestamp not equal to `request.time`.
