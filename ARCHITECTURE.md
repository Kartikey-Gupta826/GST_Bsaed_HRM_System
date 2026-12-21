# Architecture

The React app calls an Express API, which stores data in MongoDB. All permission checks happen in the API. The frontend only hides buttons.

A request passes through: route → middleware (login, role, input validation) → controller → service → Mongoose model.

| Folder in `server/src` | What it holds                              |
| ---------------------- | ------------------------------------------ |
| `routes`               | Endpoints                                  |
| `middleware`           | Login check, roles, validation, errors     |
| `validators`           | Zod schemas                                |
| `controllers`          | Request handling                           |
| `services`             | Hierarchy, task scope, delegation, notifications, GST |
| `models`               | Database schemas                           |

## Data model

![Data model](./docs/images/data-model.png)

```mermaid
erDiagram
    COMPANY ||--o{ USER : "has"
    COMPANY ||--o{ TASK : "owns"
    COMPANY ||--o{ INVITE : "sends"
    USER ||--o{ USER : "manages"
    USER ||--o{ TASK : "creates and is assigned"
    TASK ||--o{ TASK : "has subtasks"
    TASK ||--o{ COMMENT : "has"
    TASK ||--o{ TASKACTIVITY : "logs"
    TASK ||--o{ DELEGATIONREQUEST : "receives"
    USER ||--o{ NOTIFICATION : "gets"
    GSTLOOKUP |o--o| COMPANY : "verifies"
```

Each user stores their manager and a list of everyone above them (`ancestors`). This makes "is this person in my team?" a single check.

## Permissions

| Action                                      | Admin                | Manager             | Team Lead               | Employee                                              |
| ------------------------------------------- | -------------------- | ------------------- | ----------------------- | ----------------------------------------------------- |
| Edit company settings                       | Yes                  | No                  | No                      | No                                                    |
| Invite people                               | Any lower role       | Lower roles in own team | No                   | No                                                    |
| Edit, deactivate, reactivate users          | Yes                  | No                  | No                      | No                                                    |
| Create and assign tasks                     | Anyone               | Self and own team   | Self and direct reports | No                                                    |
| Edit, reassign, complete tasks              | All                  | Own or team tasks   | Own or team tasks       | No                                                    |
| Change task status                          | All                  | Own or team tasks   | Own or team tasks       | Assigned tasks, but cannot complete or reopen them    |
| Delete tasks                                | All                  | Tasks they created  | Tasks they created      | No                                                    |
| Comment                                     | On any task they can see | Same             | Same                    | Same                                                  |
| Request subtasks on a task assigned to them | Yes                  | Yes                 | Yes                     | No                                                    |

A subtask request is approved by the parent task's creator or the admin. If you created the parent task yourself, it is approved automatically. Nobody can see or change another company's data.

## GST lookup

The server opens the official GST search page with Playwright and shows its CAPTCHA in the signup form. The user types it, the server submits it and reads the result. Signup copies the taxpayer details from the server's stored lookup, so they cannot be typed in by hand. See [GST lookup](./server/GST_PLAYWRIGHT_README.md).

Open browser sessions are held in memory, so the backend should run as a single instance.
