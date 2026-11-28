/**
 * Security assertions specification for BACHE Firestore Rules.
 * Covers the Dirty Dozen payloads against firestore.rules.
 */
export const DIRTY_DOZEN_SPECS = [
  { name: 'Unauthenticated users list', path: '/users', expected: 'PERMISSION_DENIED' },
  { name: 'Citizen lists all users PII', path: '/users', expected: 'PERMISSION_DENIED' },
  { name: 'Citizen self-assigns admin role', path: '/users/{uid}', expected: 'PERMISSION_DENIED' },
  { name: 'Citizen escalates role on update', path: '/users/{uid}', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoof', path: '/activity', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan dispatch without report', path: '/dispatches/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field on dispatch update', path: '/dispatches/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Donation to solved report', path: '/donations/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Desynced donation without report increment', path: '/donations/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized document ID poisoning', path: '/reports/{longId}', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed userEmail on dispatch create', path: '/dispatches/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Immutable createdAt tampering', path: '/reports/{id}', expected: 'PERMISSION_DENIED' },
] as const;
