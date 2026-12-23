-- ─── Enable extensions ───────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── PROFILES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT,
  phone         TEXT,
  country       TEXT DEFAULT 'IN',
  default_law   TEXT DEFAULT 'DGCA',
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CLAIMS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS claims (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID REFERENCES profiles(id) ON DELETE CASCADE,
  flight_number         TEXT NOT NULL,
  flight_date           DATE NOT NULL,
  origin_iata           TEXT,
  destination_iata      TEXT,
  airline_name          TEXT,
  airline_iata          TEXT,
  claim_type            TEXT NOT NULL CHECK (
                          claim_type IN (
                            'delay','cancellation',
                            'baggage_damage','baggage_lost',
                            'denied_boarding','missed_connection'
                          )
                        ),
  delay_minutes         INTEGER,
  scheduled_departure   TIMESTAMPTZ,
  actual_departure      TIMESTAMPTZ,
  cancellation_reason   TEXT,
  applicable_law        TEXT CHECK (
                          applicable_law IN ('DGCA','EU261','Montreal','DOT')
                        ),
  compensation_amount   DECIMAL(10,2),
  currency              TEXT DEFAULT 'INR',
  pnr                   TEXT,
  passenger_name        TEXT,
  passenger_email       TEXT,
  passenger_phone       TEXT,
  status                TEXT DEFAULT 'draft' CHECK (
                          status IN (
                            'draft','submitted','pending',
                            'approved','rejected','escalated','closed'
                          )
                        ),
  airline_response      TEXT,
  airline_response_date DATE,
  out_of_pocket_total   DECIMAL(10,2) DEFAULT 0,
  notes                 TEXT,
  submitted_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

-- ─── BAGGAGE CLAIMS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS baggage_claims (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id          UUID REFERENCES claims(id) ON DELETE CASCADE,
  bag_description   TEXT,
  bag_color         TEXT,
  bag_brand         TEXT,
  damage_type       TEXT CHECK (
                      damage_type IN ('damaged','lost','delayed','pilfered')
                    ),
  pir_filed         BOOLEAN DEFAULT FALSE,
  pir_reference     TEXT,
  estimated_value   DECIMAL(10,2),
  items_damaged     TEXT,
  photo_urls        TEXT[],
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ─── EXPENSES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS expenses (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id    UUID REFERENCES claims(id) ON DELETE CASCADE,
  category    TEXT CHECK (
                category IN ('meals','hotel','transport','phone','other')
              ),
  description TEXT,
  amount      DECIMAL(10,2) NOT NULL,
  currency    TEXT DEFAULT 'INR',
  receipt_url TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── GENERATED LETTERS ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS generated_letters (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id      UUID REFERENCES claims(id) ON DELETE CASCADE,
  letter_text   TEXT NOT NULL,
  letter_type   TEXT DEFAULT 'initial' CHECK (
                  letter_type IN ('initial','escalation','followup')
                ),
  version       INTEGER DEFAULT 1,
  generated_at  TIMESTAMPTZ DEFAULT NOW(),
  sent_at       TIMESTAMPTZ,
  sent_to_email TEXT
);

-- ─── FLIGHT SEARCH CACHE ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS flight_search_cache (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  flight_number    TEXT NOT NULL,
  flight_date      DATE NOT NULL,
  raw_response     JSONB,
  delay_minutes    INTEGER,
  status           TEXT,
  cached_at        TIMESTAMPTZ DEFAULT NOW(),
  expires_at       TIMESTAMPTZ DEFAULT NOW() + INTERVAL '6 hours',
  UNIQUE(flight_number, flight_date)
);

-- ─── NOTIFICATIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES profiles(id) ON DELETE CASCADE,
  claim_id   UUID REFERENCES claims(id) ON DELETE SET NULL,
  type       TEXT,
  title      TEXT,
  message    TEXT,
  read       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── INDEXES ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_claims_user_id     ON claims(user_id);
CREATE INDEX IF NOT EXISTS idx_claims_status      ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_flight      ON claims(flight_number, flight_date);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_cache_lookup       ON flight_search_cache(flight_number, flight_date);

-- ─── ROW LEVEL SECURITY ──────────────────────────────────────
ALTER TABLE profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims            ENABLE ROW LEVEL SECURITY;
ALTER TABLE baggage_claims    ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses          ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE flight_search_cache ENABLE ROW LEVEL SECURITY;

-- ─── RLS POLICIES ────────────────────────────────────────────
DROP POLICY IF EXISTS "Users manage own profile"       ON profiles;
DROP POLICY IF EXISTS "Users manage own claims"        ON claims;
DROP POLICY IF EXISTS "Users manage own baggage"       ON baggage_claims;
DROP POLICY IF EXISTS "Users manage own expenses"      ON expenses;
DROP POLICY IF EXISTS "Users manage own letters"       ON generated_letters;
DROP POLICY IF EXISTS "Users manage own notifications" ON notifications;
DROP POLICY IF EXISTS "Anyone can read cache"          ON flight_search_cache;
DROP POLICY IF EXISTS "Service role can write cache"   ON flight_search_cache;

CREATE POLICY "Users manage own profile"
  ON profiles FOR ALL USING (auth.uid() = id);

CREATE POLICY "Users manage own claims"
  ON claims FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own baggage"
  ON baggage_claims FOR ALL
  USING (claim_id IN (SELECT id FROM claims WHERE user_id = auth.uid()));

CREATE POLICY "Users manage own expenses"
  ON expenses FOR ALL
  USING (claim_id IN (SELECT id FROM claims WHERE user_id = auth.uid()));

CREATE POLICY "Users manage own letters"
  ON generated_letters FOR ALL
  USING (claim_id IN (SELECT id FROM claims WHERE user_id = auth.uid()));

CREATE POLICY "Users manage own notifications"
  ON notifications FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Anyone can read cache"
  ON flight_search_cache FOR SELECT USING (true);

-- Writes to flight_search_cache come only from /api/flight with the
-- service-role key, which bypasses RLS, so no INSERT/UPDATE policy is needed.
-- (A WITH CHECK (true) policy here would let any visitor write to the cache.)
DROP POLICY IF EXISTS "Service role can update cache" ON flight_search_cache;

-- ─── AUTO-CREATE PROFILE ON SIGNUP ───────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'User'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─── STORAGE BUCKETS ─────────────────────────────────────────
-- Private: receipts and baggage photos are personal. Only the signed-in owner can
-- read, upload or delete, in a folder named after their user id. To display a
-- file, use createSignedUrl(); getPublicUrl() does not work on private buckets.
INSERT INTO storage.buckets (id, name, public) VALUES ('baggage-photos', 'baggage-photos', false) ON CONFLICT (id) DO UPDATE SET public = false;
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', false) ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Owners upload claim files" ON storage.objects;
DROP POLICY IF EXISTS "Owners delete claim files" ON storage.objects;

DROP POLICY IF EXISTS "Owners read claim files" ON storage.objects;
-- Older rules that these replace. The receipts ones let any signed-in user see every receipt.
DROP POLICY IF EXISTS "Users can upload baggage photos"   ON storage.objects;
DROP POLICY IF EXISTS "Users can view own baggage photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload receipts"         ON storage.objects;
DROP POLICY IF EXISTS "Users can view own receipts"       ON storage.objects;

CREATE POLICY "Owners read claim files"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('baggage-photos', 'receipts')
         AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owners upload claim files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('baggage-photos', 'receipts')
              AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owners delete claim files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('baggage-photos', 'receipts')
         AND (storage.foldername(name))[1] = auth.uid()::text);
