CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  api_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  section TEXT,
  row TEXT,
  number INT,
  price_cents INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'AVAILABLE',  -- AVAILABLE | HELD | BOOKED
  hold_id UUID,
  hold_expires_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 0,
  UNIQUE (event_id, code)
);

CREATE TABLE IF NOT EXISTS holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id),
  seat_id UUID REFERENCES seats(id),
  user_id TEXT NOT NULL,
  strategy TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE | CONFIRMED | EXPIRED | CANCELLED
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id),
  seat_id UUID REFERENCES seats(id),
  hold_id UUID REFERENCES holds(id),
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CONFIRMED',
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (event_id, seat_id, status)
);

CREATE INDEX IF NOT EXISTS idx_seats_event_status ON seats(event_id, status);
CREATE INDEX IF NOT EXISTS idx_holds_expiry ON holds(expires_at) WHERE status='ACTIVE';
