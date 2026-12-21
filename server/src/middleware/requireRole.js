const ApiError = require('../utils/ApiError');

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(ApiError.forbidden('Your role is not allowed to perform this action'));
  }
  next();
};

module.exports = requireRole;
