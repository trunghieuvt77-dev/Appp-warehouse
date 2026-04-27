# Security Specification: BĐS Pro Manager

## 1. Data Invariants
- A property must have a `location`, `street`, and `ownerId`.
- `ownerId` must match the authenticated user's UID.
- `bedrooms` and `toilets` must be positive integers.
- `postStatus` must be one of: `draft`, `pending`, `posted`.
- User profiles can only be created by the user themselves and are immutable (except for specific fields).

## 2. The "Dirty Dozen" Payloads (Denial Expected)
1. Creating a property with someone else's `ownerId`.
2. Updating `ownerId` of an existing property.
3. Updating a property owned by someone else.
4. Setting a property ID as a 1MB string (Resource Poisoning).
5. Setting `bedrooms` to -5.
6. Setting `postStatus` to `admin_published` (Invalid Enum).
7. Creating a property without `location`.
8. Updating a property after it's been deleted (not applicable, but delete-then-write test).
9. Reading all user profiles as a standard user.
10. Modifying your own user `role` to `admin`.
11. Injecting a "ghost field" `isVerified: true` into a property.
12. Creating a property with a future `createdAt` timestamp.

## 3. Implementation Patterns
- `isValidProperty()` helper for both create and update.
- `affectedKeys().hasOnly()` for updates to prevent shadow fields.
- `ownerId` immutability check.
- `isOwner()` check for all writes.
- `isSignedIn()` check for all operations.
