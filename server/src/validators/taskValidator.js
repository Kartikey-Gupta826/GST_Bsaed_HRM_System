const { z } = require('zod');
const { TASK_STATUS, TASK_PRIORITY } = require('../models/constants');
const { objectId } = require('./common');

const title = z.string().trim().min(2, 'Title is required').max(200);
const description = z.string().trim().max(5000);
const department = z.string().trim().max(80);

const createTaskSchema = z.object({
  title,
  description: description.optional(),
  assigneeId: objectId,
  priority: z.enum(TASK_PRIORITY).optional(),
  dueDate: z.coerce.date({ invalid_type_error: 'Enter a valid due date' }),
  department: department.optional(),
});

const updateTaskSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    priority: z.enum(TASK_PRIORITY).optional(),
    dueDate: z.coerce.date({ invalid_type_error: 'Enter a valid due date' }).optional(),
    department: department.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const statusSchema = z.object({ status: z.enum(TASK_STATUS) });
const assignSchema = z.object({ assigneeId: objectId });

const commentSchema = z.object({
  text: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
  linkUrl: z.string().trim().url('Enter a valid link').max(500)
    .refine((u) => /^https?:\/\//i.test(u), 'Link must start with http:// or https://')
    .optional(),
});

const taskQuerySchema = z.object({
  view: z.enum(['all', 'assigned', 'created', 'team']).default('all'),
  status: z.enum(TASK_STATUS).optional(),
  priority: z.enum(TASK_PRIORITY).optional(),
  assigneeId: objectId.optional(),
  department: department.optional(),
  overdue: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['dueDate', 'createdAt', 'updatedAt']).default('dueDate'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  statusSchema,
  assignSchema,
  commentSchema,
  taskQuerySchema,
};
