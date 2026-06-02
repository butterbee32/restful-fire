const jwt = require('jsonwebtoken');
const { unauthorized, forbidden } = require('../utils');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Missing bearer token'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    return next();
  } catch (error) {
    return next(unauthorized('Invalid or expired token'));
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!roles.includes(req.user.role)) {
      return next(forbidden('You do not have permission to access this resource'));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  allowRoles,
};

