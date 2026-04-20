-- ============================================================
-- Adaptive Traffic Signal System — Initial Schema
-- ============================================================
-- Run automatically by PostgreSQL Docker init scripts

-- Enable TimescaleDB extension if available (optional, for time-series performance)
-- CREATE EXTENSION IF NOT EXISTS timescaledb;

-- ── Traffic Logs ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS traffic_logs (
    id               SERIAL PRIMARY KEY,
    intersection_id  VARCHAR(20) NOT NULL,
    lane_id          VARCHAR(5)  NOT NULL,
    vehicle_count    INTEGER     DEFAULT 0,
    density          FLOAT       DEFAULT 0.0,
    queue_length     FLOAT       DEFAULT 0.0,
    avg_speed        FLOAT       DEFAULT 0.0,
    emergency_detected BOOLEAN   DEFAULT FALSE,
    recorded_at      TIMESTAMPTZ DEFAULT NOW(),
    raw_detections   JSONB
);

CREATE INDEX idx_traffic_logs_intersection ON traffic_logs (intersection_id, recorded_at DESC);
CREATE INDEX idx_traffic_logs_time        ON traffic_logs (recorded_at DESC);

-- ── Signal Timing Logs ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS signal_timing_logs (
    id                    SERIAL PRIMARY KEY,
    intersection_id       VARCHAR(20) NOT NULL,
    lane_id               VARCHAR(5)  NOT NULL,
    phase                 VARCHAR(10) NOT NULL,  -- RED | YELLOW | GREEN
    duration_seconds      FLOAT       NOT NULL,
    is_override           BOOLEAN     DEFAULT FALSE,
    override_reason       TEXT,
    green_time_allocated  FLOAT,
    density_at_decision   FLOAT,
    started_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_signal_timing_intersection ON signal_timing_logs (intersection_id, started_at DESC);

-- ── System Events ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS system_events (
    id              SERIAL PRIMARY KEY,
    event_type      VARCHAR(50) NOT NULL,  -- override | error | config | startup | emergency
    intersection_id VARCHAR(20),
    description     TEXT,
    payload         JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_system_events_type ON system_events (event_type, created_at DESC);

-- ── Intersection Config ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS intersection_configs (
    intersection_id   VARCHAR(20) PRIMARY KEY,
    name              TEXT NOT NULL,
    lat               FLOAT,
    lng               FLOAT,
    lane_ids          TEXT[]   DEFAULT ARRAY['N','S','E','W'],
    lane_capacity     INTEGER  DEFAULT 20,
    min_green         FLOAT    DEFAULT 10,
    max_green         FLOAT    DEFAULT 90,
    yellow_duration   FLOAT    DEFAULT 3,
    all_red_clearance FLOAT    DEFAULT 2,
    cycle_budget      FLOAT    DEFAULT 120,
    is_active         BOOLEAN  DEFAULT TRUE,
    created_at        TIMESTAMPTZ DEFAULT NOW(),
    updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Seed Chandigarh intersections
INSERT INTO intersection_configs
    (intersection_id, name, lat, lng, lane_capacity, min_green, max_green, cycle_budget)
VALUES
    ('CHD-001', 'Madhya Marg × Sector 17',   30.7414, 76.7682, 22, 12, 80, 120),
    ('CHD-002', 'Jan Marg × Sector 22',       30.7333, 76.7794, 18, 10, 75, 110),
    ('CHD-003', 'Udyog Path × Sector 34',     30.7221, 76.7685, 20, 10, 90, 120),
    ('CHD-004', 'Himalaya Marg × Sector 43',  30.7071, 76.7843, 25, 15, 90, 130)
ON CONFLICT (intersection_id) DO NOTHING;

-- ── Materialized view for hourly analytics ────────────────────────────────────
CREATE MATERIALIZED VIEW IF NOT EXISTS hourly_density_summary AS
SELECT
    intersection_id,
    lane_id,
    DATE_TRUNC('hour', recorded_at) AS hour_bucket,
    AVG(density)          AS avg_density,
    MAX(density)          AS max_density,
    AVG(vehicle_count)    AS avg_vehicle_count,
    SUM(CASE WHEN emergency_detected THEN 1 ELSE 0 END) AS emergency_count,
    COUNT(*)              AS sample_count
FROM traffic_logs
GROUP BY intersection_id, lane_id, hour_bucket;

CREATE UNIQUE INDEX ON hourly_density_summary (intersection_id, lane_id, hour_bucket);

COMMENT ON TABLE traffic_logs        IS 'Per-frame vehicle detection snapshots from ML pipeline';
COMMENT ON TABLE signal_timing_logs  IS 'Signal phase transition history for audit and analytics';
COMMENT ON TABLE system_events       IS 'System-wide event log for monitoring and alerting';
COMMENT ON TABLE intersection_configs IS 'Static configuration per intersection';
