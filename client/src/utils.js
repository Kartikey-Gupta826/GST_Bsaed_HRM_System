export const ROLE_LABEL = { admin: 'Admin', manager: 'Manager', team_lead: 'Team lead', employee: 'Employee' };
export const ROLE_RANK = { admin: 4, manager: 3, team_lead: 2, employee: 1 };
export const STATUS_LABEL = { todo: 'To do', in_progress: 'In progress', in_review: 'In review', completed: 'Completed' };
export const STATUSES = Object.keys(STATUS_LABEL);
export const PRIORITY_LABEL = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
export const PRIORITIES = Object.keys(PRIORITY_LABEL);

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const ACTIVITY_LABEL = {
  created: 'created the task',
  updated: 'updated',
  status_changed: 'changed status',
  assigned: 'assigned the task',
  reassigned: 'reassigned the task',
  priority_changed: 'changed priority',
  due_date_changed: 'changed the due date',
  commented: 'added a comment',
  completed: 'completed the task',
  delegation_requested: 'requested to split the task',
  delegation_approved: 'approved the split plan',
  delegation_rejected: 'rejected the split plan',
};

export const describeValue = (v) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v);
  if (STATUS_LABEL[v]) return STATUS_LABEL[v];
  return String(v);
};
