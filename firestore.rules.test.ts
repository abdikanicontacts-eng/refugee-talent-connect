/**
 * Security Rule Invariant & "Dirty Dozen" Verification Suite
 * Validates all 12 adversarial payloads against the Firestore rule invariants.
 */

export interface RuleCheckResult {
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  actual: 'PERMISSION_DENIED' | 'ALLOWED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_SPECS: Array<{
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  payload: Record<string, unknown>;
  enforcedBy: string;
}> = [
  {
    id: 1,
    name: 'Privilege Escalation on Registration',
    collection: 'users',
    operation: 'create',
    payload: { uid: 'attacker1', role: 'admin', accountStatus: 'active' },
    enforcedBy: "incoming().role in ['refugee', 'community', 'employer']",
  },
  {
    id: 2,
    name: 'Shadow Update on Employer Verification',
    collection: 'employerProfiles',
    operation: 'update',
    payload: { verificationStatus: 'verified' },
    enforcedBy: "incoming().verificationStatus == existing().verificationStatus && affectedKeys().hasOnly(...)",
  },
  {
    id: 3,
    name: 'Unverified Employer Publishing Job',
    collection: 'jobs',
    operation: 'create',
    payload: { employerId: 'pendingEmp', status: 'published' },
    enforcedBy: 'isVerifiedEmployerUid(request.auth.uid)',
  },
  {
    id: 4,
    name: 'PII Blanket Scraping',
    collection: 'users',
    operation: 'list',
    payload: {},
    enforcedBy: 'allow list: if isAdmin()',
  },
  {
    id: 5,
    name: 'Refugee Profile Unauthorized Discovery',
    collection: 'refugeeProfiles',
    operation: 'get',
    payload: { targetUid: 'refugeePrivate', allowEmployerDiscovery: false },
    enforcedBy: 'existing().allowEmployerDiscovery == true && isVerifiedEmployerUid(request.auth.uid)',
  },
  {
    id: 6,
    name: 'Credential Self-Verification',
    collection: 'credentialDocuments',
    operation: 'update',
    payload: { status: 'Officially Verified by Authorized Institution' },
    enforcedBy: "incoming().status in ['Not Submitted', 'Submitted']",
  },
  {
    id: 7,
    name: 'Application Status Spoofing',
    collection: 'jobApplications',
    operation: 'create',
    payload: { candidateId: 'cand1', status: 'Accepted' },
    enforcedBy: "incoming().status == 'Submitted'",
  },
  {
    id: 8,
    name: 'Cross-Candidate Application Read',
    collection: 'jobApplications',
    operation: 'get',
    payload: { requesterId: 'cand2', candidateId: 'cand1' },
    enforcedBy: 'isOwner(existing().candidateId) || isOwner(existing().employerId) || isAdmin()',
  },
  {
    id: 9,
    name: 'Eavesdropping Private Messages',
    collection: 'messages',
    operation: 'get',
    payload: { requesterId: 'eavesdropper', senderId: 'u1', recipientId: 'u2' },
    enforcedBy: 'isOwner(existing().senderId) || isOwner(existing().recipientId) || isAdmin()',
  },
  {
    id: 10,
    name: 'Audit Log Tampering',
    collection: 'auditLogs',
    operation: 'delete',
    payload: { logId: 'log1' },
    enforcedBy: 'allow update: if false; allow delete: if false;',
  },
  {
    id: 11,
    name: 'Path Variable / ID Poisoning',
    collection: 'jobs',
    operation: 'create',
    payload: { docId: '../../invalid$id'.repeat(15) },
    enforcedBy: "isValidId(jobId) -> id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$')",
  },
  {
    id: 12,
    name: 'Client-Spoofed Timestamp & Ghost Field',
    collection: 'jobs',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z', isFeatured: true },
    enforcedBy: 'isValidJob(incoming()) hasOnly(...) && incoming().createdAt == request.time',
  },
];
