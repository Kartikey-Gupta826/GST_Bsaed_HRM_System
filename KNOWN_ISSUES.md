# Known issues

- **Password reset emails are not sent.** The reset link is shown only in development. Logged-in users can change their password from the Profile page.
- **No deadline notifications.** Users are not notified when a task is due soon or overdue. Overdue tasks do show on the dashboard and task list.
- **Invite links are not emailed.** The person inviting copies the link and sends it.
- **No file uploads.** Evidence can only be added as a link.
- **Subtasks are one level deep.**
- **Login token is kept in `localStorage`.** An HttpOnly cookie would be safer.
- **GST lookup depends on the official portal.** It can stop working if the portal changes its page or blocks the hosting server.
- **GST sessions are held in memory.** Run one backend instance.
- **Dashboard workload can be improved.** The current person-wise workload is based on total assigned tasks and completed tasks, not on open workload alone. It also mixes normal completion numbers with overdue numbers and does not calculate a configurable overload status. People with no tasks may not appear in the workload result, and the list is limited to 20 people.

  In future, the dashboard could show separate counts for open, overdue, due soon, in review and blocked tasks. An overload count or score could use open capacity, due-date pressure, task priority or estimated effort rather than only the raw number of assigned tasks. Configurable overload thresholds would make the meaning clearer. Workload charts could also include department/team trends, workload over time, people with no assigned tasks and pagination or filtering for larger companies.

  The dashboard could also benefit from a lighter pending-approval endpoint. The navigation currently asks for the full dashboard every minute to refresh only the approval count, which can create avoidable database work.

## Other code issues and future improvements

- **Reporting-line changes need stronger regression coverage.** Reparenting a user updates the stored ancestor chains of descendants. The update should be checked carefully for direct reports and deeper descendants after a manager change, especially if an employee is moved to another reporting line.
- **Notification and activity writes can fail silently.** The notification and task activity services catch database/write errors, log a message and let the main task operation continue. This prevents the user-facing task request from failing, but a notification or activity record can be missing without the caller knowing.
- **General automated coverage is limited.** The server scripts mainly cover GST parser and mocked GST flow; there are no broad project test scripts covering every task, role, hierarchy and tenant-isolation case. The Postman/API collection and manual checks are useful, but future development would benefit from repeatable integration tests and CI.
- **Deadlines and approvals could use lighter, more specific APIs.** Dashboard refreshes and polling can be split into smaller endpoints for pending approvals and notification counts. This would reduce repeated large dashboard queries.
- **Future product features could include:** deadline/due-soon notifications, email delivery for password reset and invitations, file attachments with type and size checks, deeper subtasks or dependencies, recurring tasks, CSV/PDF exports, audit logs, configurable workflows, calendars and more detailed team/department reports.
