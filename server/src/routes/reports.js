const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth');
const {
  badRequest,
  parsePagination,
  paginationMeta,
  parseDateOrNull,
} = require('../utils');

const router = express.Router();

router.get('/outgoing', allowRoles('admin'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const from = parseDateOrNull(req.query.from);
    const to = parseDateOrNull(req.query.to);

    if (!from || !to) {
      throw badRequest('from and to query parameters are required');
    }
    if (from > to) {
      throw badRequest('from must be earlier than to');
    }

    const totalResult = await query(
      `SELECT COUNT(*)::int AS count
       FROM car_entries
       WHERE exit_datetime BETWEEN $1 AND $2`,
      [from.toISOString(), to.toISOString()]
    );

    const sumResult = await query(
      `SELECT COALESCE(SUM(charged_amount), 0)::numeric(12,2) AS total_amount
       FROM car_entries
       WHERE exit_datetime BETWEEN $1 AND $2`,
      [from.toISOString(), to.toISOString()]
    );

    const dataResult = await query(
      `SELECT
        ce.id,
        ce.ticket_number,
        ce.plate_number,
        ce.entry_datetime,
        ce.exit_datetime,
        ce.charged_amount,
        ce.duration_hours,
        p.code AS parking_code,
        p.parking_name,
        p.location
       FROM car_entries ce
       JOIN parkings p ON p.id = ce.parking_id
       WHERE ce.exit_datetime BETWEEN $1 AND $2
       ORDER BY ce.exit_datetime DESC
       LIMIT $3 OFFSET $4`,
      [from.toISOString(), to.toISOString(), limit, offset]
    );

    return res.json({
      data: dataResult.rows,
      summary: {
        totalAmount: sumResult.rows[0].total_amount,
      },
      meta: paginationMeta(page, limit, totalResult.rows[0].count),
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/entered', allowRoles('admin'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const from = parseDateOrNull(req.query.from);
    const to = parseDateOrNull(req.query.to);

    if (!from || !to) {
      throw badRequest('from and to query parameters are required');
    }
    if (from > to) {
      throw badRequest('from must be earlier than to');
    }

    const totalResult = await query(
      `SELECT COUNT(*)::int AS count
       FROM car_entries
       WHERE entry_datetime BETWEEN $1 AND $2`,
      [from.toISOString(), to.toISOString()]
    );

    const dataResult = await query(
      `SELECT
        ce.id,
        ce.ticket_number,
        ce.plate_number,
        ce.entry_datetime,
        ce.exit_datetime,
        ce.charged_amount,
        ce.duration_hours,
        p.code AS parking_code,
        p.parking_name,
        p.location
       FROM car_entries ce
       JOIN parkings p ON p.id = ce.parking_id
       WHERE ce.entry_datetime BETWEEN $1 AND $2
       ORDER BY ce.entry_datetime DESC
       LIMIT $3 OFFSET $4`,
      [from.toISOString(), to.toISOString(), limit, offset]
    );

    return res.json({
      data: dataResult.rows,
      meta: paginationMeta(page, limit, totalResult.rows[0].count),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

