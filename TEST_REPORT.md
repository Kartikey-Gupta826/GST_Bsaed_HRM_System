# Test report

Last updated 21 December 2026. Detailed results are from a local setup. Deployed checks are listed separately under **Deployed app**.

## What was run

- **Postman collection (GST Task Manager API):** 1 iteration, 113 checks, all passed, 0 errors. Company signup verification was switched off for this run (`GST_VERIFICATION_REQUIRED=false`) so a second test company could be created.
- **GST parser and mocked flow tests** (`npm run test:gst-parser`, `npm run test:gst-flow`): passed. These do not contact the GST portal.
- **Live GST lookup:** tried by hand, with the CAPTCHA typed by a person, and it worked. The two manual lookup requests in the collection ran no checks and are not part of the 113.

## Results

### Authentication and signup

| Test | Expected | Actual result |
| --- | --- | --- |
| Wrong password | Rejected | Passed: 401 |
| Missing or invalid token | Rejected | Passed: 401 |
| Weak password at signup | Rejected | Passed |
| Duplicate GSTIN at signup | Rejected | Passed: 409 |
| Duplicate email at signup | Rejected | Passed |
| Logout | Protected pages close | Passed |
| Password reset | Old session ends | Passed (development link) |
| Password change | Request succeeds | Passed |
| Old session after password change | Session ends | Passed |
| Deactivated user | Token rejected | Passed: 401 |

### GST lookup

| Test | Expected | Actual result |
| --- | --- | --- |
| Malformed GSTIN | Error shown | Passed: 400 |
| Live GST lookup | Details appear for review | Passed (local, by hand) |
| Wrong or expired CAPTCHA | Clear retry | Passed |
| Cancel or change GSTIN | No duplicate company | Passed |
| GST portal slow or down | Safe error | Passed |
| Lookup source and time saved | Stored on company | Passed |

### Roles and permissions

| Test | Expected | Actual result |
| --- | --- | --- |
| Lead assigning a task upward | Rejected | Passed: 403 |
| Employee creating tasks | Rejected | Passed: 403 |
| Changing your own role | Rejected | Passed: 403 |
| Lead inviting users | Rejected | Passed |
| Employee viewing a manager or the assignable list | Rejected | Passed |
| Manager updating company details | Rejected | Passed |

### Invites, tasks and delegation

| Test | Expected | Actual result |
| --- | --- | --- |
| Accept, reuse and revoke invites | Reused and revoked invites fail | Passed |
| Create, assign, reassign, complete | Works | Passed |
| Overdue filter | Only overdue tasks | Passed |
| Comments and activity | Recorded | Passed |
| Subtask due after its parent | Rejected | Passed |
| Completing a parent with an open subtask | Blocked | Passed |
| Delegation approve, reject, cancel | Works | Passed |
| Self-approval or a second pending request | Blocked | Passed |
| Deactivating a user with an open task | Blocked | Passed |
| Dashboards and notifications | Works | Passed |

### Company separation

| Test | Expected | Actual result |
| --- | --- | --- |
| Company B reading or changing company A | Rejected | Passed: 404 |

## Deployed app

- **Frontend (Vercel):** https://hrm-three-rosy.vercel.app
- **Backend (Render):** https://gst-bsaed-hrm-system.onrender.com
- **Overall check, 21 December 2026:** the deployed app was reported to be working, and all deployed app test rows passed.

| Test | Expected | Actual result |
| --- | --- | --- |
| General use of the deployed app | Works | Passed (overall check) |
| Health route (`/api/health`) | Status `ok` | Passed |
| Live GST lookup with a real GSTIN | Details fill in for review | Passed |
| Wrong or expired CAPTCHA | Clear retry | Passed |
| Signup, login and wrong password | Works, wrong password rejected | Passed |
| Logout | Protected pages close | Passed |
| Invite link, opened directly | Invite page loads | Passed |
| Refresh on an inner page | No 404 | Passed |
| Create, assign and complete a task | Works | Passed |
| Company B opening company A's task | Rejected | Passed |
| Mobile, tablet and desktop widths | No overflow | Passed |

## Bugs found and fixed

| Bug | Fix |
| --- | --- |
| Comments accepted `javascript:` links | Only `http` and `https` are allowed |
| Large requests returned a 500 error | They now return 413 |
| A subtask could be reopened under a completed parent | The parent must be reopened first |

## Known limitations

- Most detailed test cases were run locally.
- The free Render instance sleeps when idle, so the first request can be slow.
- Password reset was tested locally only, using a development link.
- Company separation was tested with GST verification switched off for the second company.
- The automated GST tests use sample data, so they do not show that the live portal works.
- Product limitations are listed in [KNOWN_ISSUES.md](./KNOWN_ISSUES.md).