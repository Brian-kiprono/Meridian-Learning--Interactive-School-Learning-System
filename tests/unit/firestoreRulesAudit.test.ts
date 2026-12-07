import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Static audit verifying that firestore.rules and storage.rules uphold every
 * invariant documented in security_spec.md.
 *
 * Note: Runtime Firestore Emulator tests (using @firebase/rules-unit-testing)
 * require the Firebase Local Emulator Suite (Java + firebase-tools) and are
 * documented in README.md for CI/local execution.
 */
describe('Firebase Rules Security Invariant Audit', () => {
  const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'firebase/storage.rules'), 'utf8');

  it('enforces a global default-deny catch-all rule in both Firestore and Storage', () => {
    expect(firestoreRules).toContain('match /{document=**}');
    expect(firestoreRules).toContain('allow read, write: if false;');
    expect(storageRules).toContain('match /{allPaths=**}');
    expect(storageRules).toContain('allow read, write: if false;');
  });

  it('prevents self-role escalation to teacher or admin during user signup', () => {
    expect(firestoreRules).toContain("incoming().role in ['student', 'parent']");
    expect(firestoreRules).toContain('incoming().role == existing().role');
  });

  it('isolates PII inside /users/{userId}/private/{docId}', () => {
    expect(firestoreRules).toContain('match /private/{docId}');
    expect(firestoreRules).toContain('allow get: if isValidId(userId) && isValidId(docId) && (isOwner(userId) || isAdmin());');
  });

  it('enforces email verification and ownership checks for courses and lessons', () => {
    expect(firestoreRules).toContain('request.auth.token.email_verified == true');
    expect(firestoreRules).toContain('existing().authorId == request.auth.uid');
  });

  it('locks graded submissions from student tampering and blocks student self-grading', () => {
    expect(firestoreRules).toContain("!('score' in incoming())");
    expect(firestoreRules).toContain("!('feedback' in incoming())");
    expect(firestoreRules).toContain("existing().status != 'graded'");
  });

  it('requires explicit approved guardianLinks for parent access to student records', () => {
    expect(firestoreRules).toContain("get(/databases/$(database)/documents/guardianLinks/$(request.auth.uid + '_' + studentId)).data.status == 'approved'");
  });

  it('enforces document ID syntax, field allowlists (hasOnly), and server timestamps', () => {
    expect(firestoreRules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(firestoreRules).toContain('.keys().hasOnly(');
    expect(firestoreRules).toContain('== request.time');
  });
});
