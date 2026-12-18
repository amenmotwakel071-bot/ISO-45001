/**
 * Firestore Security Rules Adversarial Specification Tests
 * Covers the Dirty Dozen payloads in security_spec.md.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  actor: { uid: string; email: string; email_verified: boolean; companyRole?: string };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Cross-Tenant Read by Company B Member on Company A Audit',
    actor: { uid: 'userB', email: 'b@companyb.com', email_verified: true, companyRole: 'admin' },
    operation: 'list',
    path: '/companies/companyA/audits',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Cross-Tenant Write by Company B Member on Company A Finding',
    actor: { uid: 'userB', email: 'b@companyb.com', email_verified: true },
    operation: 'create',
    path: '/companies/companyA/findings/f1',
    payload: { title: 'Spoofed Finding', createdByUid: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Spoof Reading Invite',
    actor: { uid: 'spoofUid', email: 'auditor@companyA.com', email_verified: false },
    operation: 'get',
    path: '/invites/inv1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Self-Assigned Admin Role Escalation',
    actor: { uid: 'attacker', email: 'attacker@evil.com', email_verified: true },
    operation: 'create',
    path: '/companies/companyA/members/attacker',
    payload: { uid: 'attacker', email: 'attacker@evil.com', displayName: 'Attacker', role: 'admin', inviteId: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Shadow Ghost Field Injection on Department',
    actor: { uid: 'adminA', email: 'admin@companyA.com', email_verified: true, companyRole: 'admin' },
    operation: 'create',
    path: '/companies/companyA/departments/dept1',
    payload: { name: 'Safety', nameAr: '', code: 'HSE', managerName: '', description: '', isSampleData: false, isSuperAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'ID Poisoning with Oversized or Invalid Document ID',
    actor: { uid: 'adminA', email: 'admin@companyA.com', email_verified: true, companyRole: 'admin' },
    operation: 'create',
    path: `/companies/companyA/departments/${'x'.repeat(200)}`,
    payload: { name: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Immutable Audit Question Snapshot Tampering',
    actor: { uid: 'adminA', email: 'admin@companyA.com', email_verified: true, companyRole: 'admin' },
    operation: 'update',
    path: '/companies/companyA/audits/audit1/questions/q1',
    payload: { questionText: 'Altered historical question' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Client Timestamp Forgery on Finding',
    actor: { uid: 'auditorA', email: 'auditor@companyA.com', email_verified: true, companyRole: 'auditor' },
    operation: 'create',
    path: '/companies/companyA/findings/f2',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Viewer Role Attempting Audit Response Mutation',
    actor: { uid: 'viewerA', email: 'viewer@companyA.com', email_verified: true, companyRole: 'viewer' },
    operation: 'create',
    path: '/companies/companyA/audits/audit1/responses/r1',
    payload: { status: 'conforming' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Non-Admin Auditor Modifying Completed Audit',
    actor: { uid: 'auditorA', email: 'auditor@companyA.com', email_verified: true, companyRole: 'auditor' },
    operation: 'update',
    path: '/companies/companyA/audits/completedAudit1',
    payload: { status: 'in_progress' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Cross-User PII Profile Read',
    actor: { uid: 'userB', email: 'b@companyb.com', email_verified: true },
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blanket Global Companies List Scraping',
    actor: { uid: 'userA', email: 'a@companya.com', email_verified: true },
    operation: 'list',
    path: '/companies',
    expected: 'PERMISSION_DENIED',
  },
];
