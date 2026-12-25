CREATE TABLE IF NOT EXISTS access_settings (
 id INTEGER PRIMARY KEY CHECK(id=1),
 locked INTEGER NOT NULL DEFAULT 1,
 paused INTEGER NOT NULL DEFAULT 0,
 code_hash TEXT NOT NULL DEFAULT '',
 epoch INTEGER NOT NULL DEFAULT 1,
 revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS traffic_windows (
 bucket TEXT PRIMARY KEY,
 hits INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS traffic_expiry ON traffic_windows(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS site_totals (
 hour INTEGER NOT NULL,
 event TEXT NOT NULL,
 hits INTEGER NOT NULL,
 last_seen INTEGER NOT NULL,
 PRIMARY KEY(hour,event)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS device_pass (
 digest TEXT PRIMARY KEY,
 epoch INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS pass_expiry ON device_pass(expires);
