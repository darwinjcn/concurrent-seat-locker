CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_seat_confirmed
ON bookings (seat_id)
WHERE status = 'CONFIRMED';