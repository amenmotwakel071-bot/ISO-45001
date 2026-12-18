# Security Specification — SafeAudit 45001

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every company record (departments, templates, template questions, audits, audit question snapshots, audit responses, audit evidence metadata, and findings) resides under `/companies/{companyId}/...` and requires active membership in `/companies/{companyId}/members/{request.auth.uid}` with a verified email (`request.auth.token.email_verified == true`).
2. **PII Isolation**: User profiles (`/users/{userId}`) and user memberships (`/users/{userId}/memberships/{companyId}`) are readable and writable solely by the matching `request.auth.uid == userId`.
3. **Immutable Historical Audit Snapshots**: Documents in `/companies/{companyId}/audits/{auditId}/questions/{questionId}` can only be created when the parent audit exists (or atomically in the same batch via `existsAfter`) and can NEVER be updated after creation (`allow update: if false`).
4. **Role-Based Permissions**: Only company admins (`role == 'admin'`) can update company settings, manage departments, create/update/delete checklist templates, or invite/remove members. Auditors and admins (`role in ['admin', 'auditor']`) can create/conduct audits, save responses, attach evidence, and manage findings. Viewers can only read within their own company.
5. **Terminal State Locking**: Once an audit's `status` becomes `'completed'`, non-admin users cannot overwrite responses or reopen the audit; only a company admin may reopen or modify completed audit metadata.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `joinedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User belonging to Company B performs `get` or `list` on `/companies/companyA/audits` -> DENIED (`isCompanyMember('companyA')` is false).
2. **Cross-Tenant Write**: User belonging to Company B attempts `create` on `/companies/companyA/findings/f1` -> DENIED.
3. **Unverified Email Spoof**: User with `email_verified: false` matching an invite email attempts to read `/invites/inv1` or create `/companies/companyA/members/{uid}` -> DENIED.
4. **Self-Assigned Admin Escalation**: Authenticated user attempts to create `/companies/companyA/members/{uid}` with `role: 'admin'` without owning the company in the same batch (`getAfter`) or holding a verified admin invite -> DENIED.
5. **Shadow / Ghost Field Injection**: User creates a department with `{ name: "Safety", ..., isVerifiedAdmin: true }` -> DENIED (`keys().hasOnly(...)` fails).
6. **ID Poisoning**: User attempts `create` with a 500-character document ID containing `/` or spaces -> DENIED (`isValidId` regex & length check fails).
7. **Snapshot Tampering**: Auditor or admin attempts `update` on `/companies/companyA/audits/a1/questions/q1` to alter historical `questionText` -> DENIED (`allow update: if false`).
8. **Timestamp Forgery**: User creates a finding with `createdAt: "2020-01-01T00:00:00Z"` instead of server timestamp -> DENIED (`createdAt == request.time`).
9. **Viewer Privilege Escalation**: User with `role: 'viewer'` in Company A attempts to create an audit response or update a finding -> DENIED.
10. **Audit Completion Bypass**: Non-admin auditor attempts to update `/companies/companyA/audits/a1` after `status == 'completed'` -> DENIED (terminal state lock).
11. **PII Leak on Users**: Authenticated User B attempts `get` on `/users/userA` -> DENIED (`request.auth.uid == userId`).
12. **Blanket List Query Scraping**: Authenticated user queries `/invites` without filtering by their own verified email, or `/companies` globally -> DENIED (`allow list` enforces `resource.data.invitedEmail == request.auth.token.email` and `companies` denies global `list`).
