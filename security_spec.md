# CarNhomes Firestore Security Specification

## Data Invariants
1. **Mandatory Admin Approval**: A newly submitted car, bike, or property listing created by a non-admin MUST have `status == 'pending'` and `featured == false` and `ownerId == request.auth.uid`.
2. **No Self-Approval / No Role Escalation**: Sellers cannot set their listing `status` to `'approved'` or `'rejected'`. Users cannot set their `/users/{userId}` `role` to `'admin'` or change `status` from `'suspended'` back to `'active'`.
3. **PII Isolation**: `/users/{userId}` contains `email`, `phone`, and `address` and is strictly readable only by the owner or verified admin. Public seller display uses `/publicProfiles/{userId}`.
4. **Public Read Boundary**: Unauthenticated visitors and other users can ONLY read/list `/listings` where `status == 'approved'`, `/accessories` where `active == true`, and `/reviews` where `status == 'published'`.
5. **Order Ownership & Subcollection Sync**: Order line items live under `/orders/{orderId}/items/{itemId}` and inherit access strictly from the parent `/orders/{orderId}` owner or admin. Terminal orders (`delivered`, `cancelled`) are locked against non-admin edits.
6. **Temporal Integrity & Path Hardening**: Every single-doc operation validates `isValidId(id)` and timestamps enforce `request.time`.

## The Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Self-Approved Listing**: Non-admin POST `/listings/l1` with `status: "approved"`.
2. **Owner Spoofing**: User A POST `/listings/l2` with `ownerId: "userB"`.
3. **Seller Approving Own Listing**: User A PATCH `/listings/l3` changing `status` from `"pending"` to `"approved"`.
4. **Role Escalation on Create**: New user POST `/users/u1` with `role: "admin"`.
5. **Role Escalation on Update**: Customer PATCH `/users/u1` changing `role: "admin"`.
6. **Cross-User PII Read**: User A GET `/users/userB`.
7. **Shadow Field Injection**: Seller POST `/listings/l4` containing unexpected field `isVerified: true`.
8. **Invalid ID Poisoning**: User POST `/listings/bad$id with spaces!`
9. **Spoofed Admin Email**: Unverified token (`email_verified: false`, `email: "rana6424sheikh@gmail.com"`) attempting admin delete on `/listings/l1`.
10. **Blanket Unscoped List**: Non-admin LIST `/orders` without `where('userId', '==', uid)`.
11. **Order Payment Forgery**: Customer POST `/orders/o1` with `paymentStatus: "paid"`.
12. **Terminal Order Tampering**: Customer PATCH `/orders/deliveredOrder` changing `orderStatus` back to `"pending"`.
