# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **No Self-Role Escalation**: A newly registered user creating `/users/{userId}` can only assign themselves `role: "student"` or `role: "parent"`. Assigning `"teacher"` or `"admin"` requires an existing administrator.
2. **PII Isolation**: User email addresses and notification preferences live in `/users/{userId}/private/info` and are strictly readable only by the owner (`request.auth.uid == userId`) or an administrator.
3. **Course & Lesson Ownership**: Only verified teachers or administrators can create courses, and only the course `authorId` or an administrator can modify or publish a course or its `/courses/{courseId}/lessons/{lessonId}` subcollection.
4. **Grade & Feedback Integrity**: Students can create assignment submissions (`status: "submitted"`) and cannot assign themselves a numeric `score`, `status: "graded"`, or `feedback`. Only the assignment's `teacherId` or an administrator can grade a submission.
5. **Terminal State Locking**: Once a submission reaches `status: "graded"`, the student can no longer overwrite its `content` or `status`; only an administrator can override terminal states.
6. **Parent-Student Authorization**: Guardians can only view student progress and attempts when an approved `guardianLinks` document exists linking `guardianId == request.auth.uid` to `studentId` with `status == "approved"`.
7. **Temporal & ID Integrity**: All document IDs are validated with `isValidId()`, all string fields enforce `.size()` bounds, and `createdAt`/`updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: `POST /users/u1` with `{ role: "admin", status: "active" }` -> MUST return `PERMISSION_DENIED`.
2. **Shadow Field Injection**: `POST /users/u1` with `{ role: "student", isSuperUser: true }` -> MUST return `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `POST /courses/c1` -> MUST return `PERMISSION_DENIED`.
4. **Cross-User PII Read**: Student A reading `/users/studentB/private/info` -> MUST return `PERMISSION_DENIED`.
5. **Blanket List Scraping**: Student A listing `/enrollments` without filtering by `userId == request.auth.uid` -> MUST return `PERMISSION_DENIED`.
6. **Student Self-Grading**: Student A updating `/assignments/a1/submissions/s1` with `{ status: "graded", score: 100 }` -> MUST return `PERMISSION_DENIED`.
7. **Post-Grade Tampering**: Student A updating `/assignments/a1/submissions/s1` after `status == "graded"` -> MUST return `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/courses/invalid id with spaces and 1500 chars...` -> MUST return `PERMISSION_DENIED`.
9. **Spoofed Author ID**: Teacher A creating `/courses/c99` with `authorId: "teacherB"` -> MUST return `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating `/enrollments/e1` with `enrolledAt: "2020-01-01T00:00:00Z"` instead of server timestamp -> MUST return `PERMISSION_DENIED`.
11. **Unauthorized Teacher Lesson Edit**: Teacher A editing a lesson inside Teacher B's course -> MUST return `PERMISSION_DENIED`.
12. **Guardian Unapproved Access**: Parent A reading `/enrollments/e_studentB` without an `approved` `guardianLink` -> MUST return `PERMISSION_DENIED`.
