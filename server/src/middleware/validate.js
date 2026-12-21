const ApiError = require('../utils/ApiError');

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    return next(ApiError.badRequest(details[0]?.message || 'Validation failed', details));
  }
  req[source] = result.data;
  next();
};

const validateIds = (...names) => (req, res, next) => {
  for (const name of names) {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params[name] || '')) {
      return next(ApiError.badRequest(`Invalid ${name}`));
    }
  }
  next();
};

module.exports = { validate, validateIds };
