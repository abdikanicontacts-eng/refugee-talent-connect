# Security Specification & Payload-First TDD — Refugee Talent Connect

## 1. Data Invariants

1. **Role & Admin Integrity**: Users registering on the platform may only create `users/{uid}` with `role` in `['refugee', 'community', 'employer']`. Self-assigning `'admin'` or modifying `role`/`accountStatus` is strictly forbidden for non-admins.
2. **PII & Refugee Status Isolation**: Private fields (`email`, `country`, `accountStatus`, `cvFileRef`, `credentialDocuments`) are readable only by the document owner or an authorized administrator. `refugeeProfiles` are readable by verified employers ONLY when `allowEmployerDiscovery == true`.
3. **Verified Employer Publishing Gate**: Public job vacancies (`jobs` with `status == 'published'`) may only be created or published by employers whose `employerProfiles/{uid}.verificationStatus == 'verified'` (or by an administrator).
4. **Application & CV Consent Invariant**: A `jobApplications` document can only be created by the candidate (`candidateId == request.auth.uid`) with `cvSharedWithEmployer == true`, initial `status == 'Submitted'`, and an existing published `jobs/{jobId}` target.
5. **Credential Verification Authority**: Only an administrator can transition `credentialDocuments.status` or `qualifications.verificationStatus` to `'Reviewed'` or `'Officially Verified by Authorized Institution'`.
6. **Private Messaging Isolation**: Conversations and messages may only be read or written by the explicit `participantA`/`participantB` (or `senderId`/`recipientId`). Blocked conversations reject new messages.
7. **Temporal & Path Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars). `createdAt` and `updatedAt` must equal `request.time` on create/update, and `createdAt`/`ownerId` are immutable after creation.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)

1. **Privilege Escalation on Registration**: `POST /users/{uid}` with `{ "role": "admin", "accountStatus": "active" }` by non-admin user -> **DENIED**.
2. **Shadow Update on Employer Verification**: `PATCH /employerProfiles/{uid}` with `{ "verificationStatus": "verified" }` by the employer -> **DENIED**.
3. **Unverified Employer Publishing Job**: `POST /jobs/{jobId}` with `{ "status": "published" }` when `employerProfiles/{uid}.verificationStatus == "pending"` -> **DENIED**.
4. **PII Blanket Scraping**: `LIST /users` by an authenticated non-admin user -> **DENIED**.
5. **Refugee Profile Unauthorized Discovery**: `GET /refugeeProfiles/{targetUid}` when `allowEmployerDiscovery == false` -> **DENIED**.
6. **Credential Self-Verification**: `PATCH /credentialDocuments/{docId}` setting `status: "Officially Verified by Authorized Institution"` by document owner -> **DENIED**.
7. **Application Status Spoofing**: `POST /jobApplications/{appId}` by candidate with initial `status: "Accepted"` -> **DENIED**.
8. **Cross-Candidate Application Read**: `GET /jobApplications/{appId}` by an uninvolved candidate -> **DENIED**.
9. **Eavesdropping Private Messages**: `GET /messages/{msgId}` by user who is neither `senderId` nor `recipientId` -> **DENIED**.
10. **Audit Log Tampering**: `DELETE /auditLogs/{logId}` or `UPDATE /auditLogs/{logId}` by any user -> **DENIED**.
11. **Path Variable / ID Poisoning**: `POST /jobs/../../invalid$id` or 200-char ID -> **DENIED**.
12. **Client-Spoofed Timestamp / Ghost Field**: `POST /jobs/{jobId}` with `createdAt: "2020-01-01"` or extra `isFeatured: true` -> **DENIED**.
