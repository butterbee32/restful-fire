const crypto = require('crypto');

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function badRequest(message) {
  return new HttpError(400, message);
}

function unauthorized(message = 'Unauthorized') {
  return new HttpError(401, message);
}

function forbidden(message = 'Forbidden') {
  return new HttpError(403, message);
}

function notFound(message = 'Not found') {
  return new HttpError(404, message);
}

function sanitizeUser(user) {
  return {
    id: Number(user.id),
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
  };
}

function generateTicketNumber() {
  return `TCK-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit ?? '10', 10) || 10));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function parseDateOrNull(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw badRequest(`Invalid date value: ${value}`);
  }
  return date;
}

function calculateBilling(entryDate, exitDate, feePerHour) {
  const entry = new Date(entryDate);
  const exit = new Date(exitDate);
  const diffMs = Math.max(0, exit.getTime() - entry.getTime());
  const rawHours = diffMs / 36e5;
  const billedHours = Math.max(1, Math.ceil(rawHours));
  const chargedAmount = Number((billedHours * Number(feePerHour)).toFixed(2));
  return {
    durationHours: Number(rawHours.toFixed(2)),
    billedHours,
    chargedAmount,
  };
}

function paginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

module.exports = {
  HttpError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  sanitizeUser,
  generateTicketNumber,
  parsePagination,
  parseDateOrNull,
  calculateBilling,
  paginationMeta,
};

