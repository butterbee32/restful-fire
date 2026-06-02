const express = require('express');
const { query, withTransaction } = require('../db');
const { allowRoles } = require('../middleware/auth');
const {
  badRequest,
  notFound,
  parsePagination,
  paginationMeta,
  generateTicketNumber,
  calculateBilling,
} = require('../utils');

const router = express.Router();

router.post('/', allowRoles('admin', 'parking_attendant'), async (req, res, next) => {
  try {
    const { plateNumber, parkingCode, entryDateTime } = req.body ?? {};
    if (!plateNumber || !parkingCode) {
      throw badRequest('plateNumber and parkingCode are required');
    }

    const entryDate = entryDateTime ? new Date(entryDateTime) : new Date();
    if (Number.isNaN(entryDate.getTime())) {
      throw badRequest('Invalid entryDateTime');
    }

    const ticketNumber = generateTicketNumber();
    const created = await withTransaction(async (client) => {
      const parkingResult = await client.query(
        'SELECT id, code, parking_name, available_spaces, fee_per_hour FROM parkings WHERE code = $1 FOR UPDATE',
        [parkingCode.trim().toUpperCase()]
      );

      if (parkingResult.rowCount === 0) {
        throw notFound('Parking not found');
      }

      const parking = parkingResult.rows[0];
      if (parking.available_spaces <= 0) {
        throw badRequest('No available spaces in this parking');
      }

      const entryResult = await client.query(
        `INSERT INTO car_entries (
          ticket_number, plate_number, parking_id, entry_datetime, created_by
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING id, ticket_number, plate_number, parking_id, entry_datetime, exit_datetime, charged_amount, duration_hours, created_at, updated_at`,
        [ticketNumber, plateNumber.trim().toUpperCase(), parking.id, entryDate.toISOString(), req.user.id]
      );

      await client.query(
        `UPDATE parkings
         SET available_spaces = available_spaces - 1, updated_at = NOW()
         WHERE id = $1`,
        [parking.id]
      );

      return {
        entry: entryResult.rows[0],
        parking,
      };
    });

    return res.status(201).json({
      message: 'Car entry registered successfully',
      ticket: {
        ticketNumber,
        entryId: created.entry.id,
        parkingCode: parkingCode.trim().toUpperCase(),
        plateNumber: plateNumber.trim().toUpperCase(),
        entryDateTime: created.entry.entry_datetime,
        chargedAmount: created.entry.charged_amount,
        durationHours: created.entry.duration_hours,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', allowRoles('admin', 'parking_attendant'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const totalResult = await query('SELECT COUNT(*)::int AS count FROM car_entries');
    const dataResult = await query(
      `SELECT
        ce.id,
        ce.ticket_number,
        ce.plate_number,
        ce.entry_datetime,
        ce.exit_datetime,
        ce.charged_amount,
        ce.duration_hours,
        ce.created_at,
        ce.updated_at,
        p.code AS parking_code,
        p.parking_name,
        p.location,
        p.fee_per_hour
       FROM car_entries ce
       JOIN parkings p ON p.id = ce.parking_id
       ORDER BY ce.entry_datetime DESC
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

router.post('/:id/exit', allowRoles('admin', 'parking_attendant'), async (req, res, next) => {
  try {
    const exitDate = req.body?.exitDateTime ? new Date(req.body.exitDateTime) : new Date();
    if (Number.isNaN(exitDate.getTime())) {
      throw badRequest('Invalid exitDateTime');
    }

    const bill = await withTransaction(async (client) => {
      const entryResult = await client.query(
        `SELECT
          ce.id,
          ce.ticket_number,
          ce.plate_number,
          ce.entry_datetime,
          ce.exit_datetime,
          ce.parking_id,
          p.code AS parking_code,
          p.parking_name,
          p.available_spaces,
          p.fee_per_hour
         FROM car_entries ce
         JOIN parkings p ON p.id = ce.parking_id
         WHERE ce.id = $1
         FOR UPDATE OF ce, p`,
        [req.params.id]
      );

      if (entryResult.rowCount === 0) {
        throw notFound('Car entry not found');
      }

      const entry = entryResult.rows[0];
      if (entry.exit_datetime) {
        throw badRequest('This car has already exited');
      }

      const billing = calculateBilling(entry.entry_datetime, exitDate, entry.fee_per_hour);

      const updateResult = await client.query(
        `UPDATE car_entries
         SET exit_datetime = $1,
             charged_amount = $2,
             duration_hours = $3,
             exited_by = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING id, ticket_number, plate_number, parking_id, entry_datetime, exit_datetime, charged_amount, duration_hours, created_at, updated_at`,
        [
          exitDate.toISOString(),
          billing.chargedAmount,
          billing.durationHours,
          req.user.id,
          entry.id,
        ]
      );

      await client.query(
        `UPDATE parkings
         SET available_spaces = available_spaces + 1, updated_at = NOW()
         WHERE id = $1`,
        [entry.parking_id]
      );

      return {
        entry: updateResult.rows[0],
        parkingCode: entry.parking_code,
        parkingName: entry.parking_name,
        feePerHour: entry.fee_per_hour,
        ...billing,
      };
    });

    return res.json({
      message: 'Car exit registered successfully',
      bill,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

