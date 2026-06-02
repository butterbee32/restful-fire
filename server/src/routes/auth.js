const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { authenticate } = require('../middleware/auth');
const { badRequest, sanitizeUser, unauthorized } = require('../utils');

const router = express.Router();

const ALLOWED_ROLES = ['admin', 'parking_attendant', 'user'];

router.post('/signup', async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, role = 'user' } = req.body ?? {};

    if (!firstName || !lastName || !email || !password) {
      throw badRequest('firstName, lastName, email and password are required');
    }

    if (!ALLOWED_ROLES.includes(role)) {
      throw badRequest('Invalid role');
    }

    if (String(password).length < 8) {
      throw badRequest('Password must be at least 8 characters');
    }

    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rowCount > 0) {
      throw badRequest('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (first_name, last_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, first_name, last_name, email, role, created_at`,
      [firstName.trim(), lastName.trim(), email.toLowerCase().trim(), passwordHash, role]
    );

    const user = sanitizeUser(result.rows[0]);
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({ user, token });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      throw badRequest('email and password are required');
    }

    const result = await query(
      'SELECT id, first_name, last_name, email, password_hash, role, created_at FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (result.rowCount === 0) {
      throw unauthorized('Invalid email or password');
    }

    const user = result.rows[0];
    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      throw unauthorized('Invalid email or password');
    }

    const safeUser = sanitizeUser(user);
    const token = jwt.sign(safeUser, process.env.JWT_SECRET, { expiresIn: '7d' });
    return res.json({ user: safeUser, token });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', authenticate, async (req, res) => {
  const result = await query(
    'SELECT id, first_name, last_name, email, role, created_at FROM users WHERE id = $1',
    [req.user.id]
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ message: 'User not found' });
  }

  return res.json({ user: sanitizeUser(result.rows[0]) });
});

module.exports = router;

