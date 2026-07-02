-- ============================================================
-- AI 여행 플래너 - Supabase 테이블 생성 스크립트
-- Supabase Dashboard > SQL Editor 에서 실행하세요.
-- ============================================================

-- 1. trips 테이블: 여행 기본 정보
CREATE TABLE IF NOT EXISTS trips (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  people INTEGER NOT NULL DEFAULT 2,
  budget BIGINT DEFAULT 0,
  style_sightseeing INTEGER DEFAULT 25,
  style_shopping INTEGER DEFAULT 25,
  style_experience INTEGER DEFAULT 25,
  style_food INTEGER DEFAULT 25,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. day_plans 테이블: 각 일차별 AI 생성 일정
CREATE TABLE IF NOT EXISTS day_plans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  day_date DATE NOT NULL,
  weather TEXT,
  preferences TEXT,
  program_count INTEGER DEFAULT 5,
  requirements TEXT,
  programs JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 인덱스
CREATE INDEX IF NOT EXISTS idx_day_plans_trip_id ON day_plans(trip_id);
CREATE INDEX IF NOT EXISTS idx_trips_created_at ON trips(created_at DESC);

-- 4. updated_at 자동 갱신 트리거
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_trips_updated_at ON trips;
CREATE TRIGGER set_trips_updated_at
  BEFORE UPDATE ON trips
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 5. RLS (Row Level Security) 비활성화
--    클라이언트 앱에서 anon key로 직접 접근하므로 RLS를 비활성화합니다.
--    프로덕션 환경에서는 적절한 RLS 정책을 설정하세요.
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE day_plans ENABLE ROW LEVEL SECURITY;

-- 모든 사용자가 CRUD 가능한 정책
CREATE POLICY "Allow all access to trips" ON trips
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow all access to day_plans" ON day_plans
  FOR ALL USING (true) WITH CHECK (true);
