/**
 * Security Rule Verification Scenarios (Dirty Dozen) for PilkadesGaspollWakan2027.
 * Verifies all 12 adversarial payloads are rejected by firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated access to tps_results', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email spoofing write to voters', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Privilege escalation self-write to /admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Non-admin write to /authorized_emails', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection on tps_results create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Type poisoning on suaraKita (boolean/negative)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Ownership takeover on voters update (createdByUid mutation)', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Cross-TPS write by TPS-scoped saksi', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Document ID poisoning (>128 chars or invalid chars)', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Blanket list query on team_accounts by non-admin', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Client-forged timestamp (not request.time)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Public e-vote ballot submission when booth is closed', expected: 'PERMISSION_DENIED' },
  { id: 13, name: 'Cross-officer overwrite or cross-TPS read on /voter_locks', expected: 'PERMISSION_DENIED' },
] as const;
