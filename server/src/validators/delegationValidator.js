const { z } = require('zod');
const { TASK_PRIORITY, DELEGATION_STATUS } = require('../models/constants');
const { objectId } = require('./common');

const itemSchema = z.object({
  title: z.string().trim().min(2, 'Subtask title is required').max(200),
  description: z.string().trim().max(5000).optional(),
  assigneeId: objectId,
  dueDate: z.coerce.date({ invalid_type_error: 'Enter a valid due date for every subtask' }),
  priority: z.enum(TASK_PRIORITY).optional(),
});

const createDelegationSchema = z.object({
  items: z.array(itemSchema).min(1, 'Add at least one subtask').max(20, 'At most 20 subtasks'),
  note: z.string().trim().max(1000).optional(),
});

const approveSchema = z.object({ note: z.string().trim().max(1000).optional() });
const rejectSchema = z.object({
  note: z.string().trim().min(2, 'Please tell them why you are rejecting').max(1000),
});

const listDelegationQuerySchema = z.object({
  view: z.enum(['mine', 'waiting']).default('mine'),
  status: z.enum(DELEGATION_STATUS).optional(),
});

module.exports = { createDelegationSchema, approveSchema, rejectSchema, listDelegationQuerySchema };
