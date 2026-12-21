module.exports = {
  ROLES: ['admin', 'manager', 'team_lead', 'employee'],

  ROLE_RANK: { admin: 4, manager: 3, team_lead: 2, employee: 1 },
  TASK_STATUS: ['todo', 'in_progress', 'in_review', 'completed'],
  TASK_PRIORITY: ['low', 'medium', 'high', 'urgent'],
  ACTIVITY_ACTIONS: [
    'created', 'updated', 'status_changed', 'assigned',
    'reassigned', 'priority_changed', 'due_date_changed', 'commented', 'completed',
    'delegation_requested', 'delegation_approved', 'delegation_rejected',
  ],
  NOTIFICATION_TYPES: [
    'task_assigned', 'task_reassigned', 'status_changed',
    'due_soon', 'overdue', 'comment_added',
    'delegation_requested', 'delegation_approved', 'delegation_rejected',
  ],
  DELEGATION_STATUS: ['pending', 'approved', 'rejected', 'cancelled'],
  INVITE_STATUS: ['pending', 'accepted', 'expired', 'revoked'],

  GST_LOOKUP_STATUS: ['awaiting_captcha', 'pending', 'confirmed', 'cancelled', 'failed'],
};
