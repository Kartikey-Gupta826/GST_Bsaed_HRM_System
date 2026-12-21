const { z } = require('zod');
const { ROLES } = require('../models/constants');
const { objectId, email, name, password } = require('./common');

const department = z.string().trim().max(80);

const createInviteSchema = z.object({
  email,
  role: z.enum(['manager', 'team_lead', 'employee']),
  managerId: objectId.optional(),
  department: department.optional(),
});

const acceptInviteSchema = z.object({
  token: z.string().min(20).max(200),
  name,
  password,
});

const updateMeSchema = z.object({ name });

const updateUserSchema = z
  .object({
    name: name.optional(),
    role: z.enum(['manager', 'team_lead', 'employee']).optional(),
    managerId: objectId.optional(),
    department: department.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const listUsersQuerySchema = z.object({
  role: z.enum(ROLES).optional(),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  department: department.optional(),
  search: z.string().trim().max(100).optional(),
});

const updateCompanySchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    departments: z.array(department.min(1)).max(30).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

module.exports = {
  createInviteSchema,
  acceptInviteSchema,
  updateMeSchema,
  updateUserSchema,
  listUsersQuerySchema,
  updateCompanySchema,
};
