# Known issues

- **Password reset emails are not sent.** The reset link is shown only in development. Logged-in users can change their password from the Profile page.
- **No deadline notifications.** Users are not notified when a task is due soon or overdue. Overdue tasks do show on the dashboard and task list.
- **Invite links are not emailed.** The person inviting copies the link and sends it.
- **No file uploads.** Evidence can only be added as a link.
- **Subtasks are one level deep.**
- **Login token is kept in `localStorage`.** An HttpOnly cookie would be safer.
- **GST lookup depends on the official portal.** It can stop working if the portal changes its page or blocks the hosting server.
- **GST sessions are held in memory.** Run one backend instance.
