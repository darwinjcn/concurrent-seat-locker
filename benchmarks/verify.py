import sys, psycopg

DSN = "postgresql://app:app@localhost:5432/booking"
EVENT_ID = sys.argv[1]

CHECKS = {
  "Asientos con más de una reserva confirmada": """
      SELECT seat_id, COUNT(*) FROM bookings
      WHERE event_id=%s AND status='CONFIRMED'
      GROUP BY seat_id HAVING COUNT(*) > 1""",
  "Asientos HELD con hold expirado (sin liberar)": """
      SELECT id FROM seats
      WHERE event_id=%s AND status='HELD' AND hold_expires_at < now()""",
  "Asientos BOOKED sin reserva asociada": """
      SELECT s.id FROM seats s
      LEFT JOIN bookings b ON b.seat_id=s.id AND b.status='CONFIRMED'
      WHERE s.event_id=%s AND s.status='BOOKED' AND b.id IS NULL""",
}

failed = False
with psycopg.connect(DSN) as conn:
    for name, sql in CHECKS.items():
        rows = conn.execute(sql, (EVENT_ID,)).fetchall()
        ok = len(rows) == 0
        failed |= not ok
        print(f"[{'OK' if ok else 'FAIL'}] {name}: {len(rows)}")

sys.exit(1 if failed else 0)
