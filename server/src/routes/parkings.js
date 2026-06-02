const express = require('express');
const { query, withTransaction } = require('../db');
const { authenticate, allowRoles } = require('../middleware/auth');
const {
  badRequest,
  notFound,
  parsePagination,
  paginationMeta,
} = require('../utils');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const totalResult = await query('SELECT COUNT(*)::int AS count FROM parkings');
    const dataResult = await query(
      `SELECT id, code, parking_name, total_spaces, available_spaces, location, fee_per_hour, created_at, updated_at
       FROM parkings
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return res.json({
      data: dataResult.rows,
      meta: paginationMeta(page, limit, totalResult.rows[0].count),
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/', allowRoles('admin'), async (req, res, next) => {
  try {
    const { code, parkingName, totalSpaces, location, feePerHour } = req.body ?? {};
    if (!code || !parkingName || totalSpaces === undefined || !location || feePerHour === undefined) {
      throw badRequest('code, parkingName, totalSpaces, location and feePerHour are required');
    }

    const total = Number.parseInt(totalSpaces, 10);
    const fee = Number(feePerHour);
    if (!Number.isInteger(total) || total < 0) {
      throw badRequest('totalSpaces must be a non-negative integer');
    }
    if (Number.isNaN(fee) || fee < 0) {
      throw badRequest('feePerHour must be a non-negative number');
    }

    const existing = await query('SELECT id FROM parkings WHERE code = $1', [code.trim()]);
    if (existing.rowCount > 0) {
      throw badRequest('Parking code already exists');
    }

    const result = await query(
      `INSERT INTO parkings (code, parking_name, total_spaces, available_spaces, location, fee_per_hour)
       VALUES ($1, $2, $3, $3, $4, $5)
       RETURNING id, code, parking_name, total_spaces, available_spaces, location, fee_per_hour, created_at, updated_at`,
      [code.trim().toUpperCase(), parkingName.trim(), total, location.trim(), fee]
    );

    return res.status(201).json({ parking: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.get('/:code', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, code, parking_name, total_spaces, available_spaces, location, fee_per_hour, created_at, updated_at
       FROM parkings
       WHERE code = $1`,
      [req.params.code.trim().toUpperCase()]
    );

    if (result.rowCount === 0) {
      throw notFound('Parking not found');
    }

    return res.json({ parking: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:code/availability', allowRoles('admin', 'parking_attendant'), async (req, res, next) => {
  try {
    const { availableSpaces } = req.body ?? {};
    const available = Number.parseInt(availableSpaces, 10);
    if (!Number.isInteger(available) || available < 0) {
      throw badRequest('availableSpaces must be a non-negative integer');
    }

    const result = await query(
      `UPDATE parkings
       SET available_spaces = $1, updated_at = NOW()
       WHERE code = $2
       RETURNING id, code, parking_name, total_spaces, available_spaces, location, fee_per_hour, created_at, updated_at`,
      [available, req.params.code.trim().toUpperCase()]
    );

    if (result.rowCount === 0) {
      throw notFound('Parking not found');
    }

    return res.json({ parking: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
