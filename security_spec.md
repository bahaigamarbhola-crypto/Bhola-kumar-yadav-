# Smart Kisan Bazaar — Firestore Security Spec

## Collections & Data Invariants
1. `/users/{userId}` — Private farmer profile. Only authenticated owner (`request.auth.uid == userId`) can read/create/update. Immutable: `userId`, `createdAt`.
2. `/users/{userId}/listings/{listingId}` — Farmer marketplace listing. Parent user doc must exist or belong to owner. Create/Update/Delete restricted strictly to owner (`request.auth.uid == userId`). `userId` and `createdAt` are immutable. `priceRupees` is int `1..100000000`. `photoUris` list size `<= 6`.
3. `/{path=**}/listings/{listingId}` (collectionGroup) — Public marketplace read ONLY for `resource.data.moderationStatus == 'APPROVED' && resource.data.sold == false`. Never allows listing PENDING, REJECTED, or sold items to non-owners, and never allows writes.
4. `/users/{userId}/saved_listings/{listingId}` — Private bookmarks. Only owner can read/create/delete.
5. `/users/{userId}/doctor_logs/{logId}` — Private AI doctor history. Only owner can read/create/delete.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user profile read**: User A calls `get /users/userB`.
2. **Identity spoofing on profile create**: User A creates `/users/userA` with `userId: "userB"`.
3. **Shadow field on profile**: User A creates `/users/userA` with extra `isAdmin: true`.
4. **Client timestamp forgery**: User A creates listing with `createdAt: 12345` instead of `request.time`.
5. **Immutable owner rewrite**: User A updates listing changing `userId` to `"userB"`.
6. **Negative/zero price**: User A creates listing with `priceRupees: 0`.
7. **Oversized price**: User A creates listing with `priceRupees: 9999999999`.
8. **Array flooding**: User A creates listing with 7 items in `photoUris`.
9. **Bad ID injection**: User A creates listing at ID `"a".repeat(200)` or `"bad/id$!"`.
10. **Non-owner listing delete**: User A calls `delete /users/userB/listings/l1`.
11. **Scraping unapproved/sold listings**: Guest or User A lists `collectionGroup('listings')` without `moderationStatus == 'APPROVED'` and `sold == false` filter.
12. **Reading another farmer's AI doctor log**: User A calls `list /users/userB/doctor_logs`.
