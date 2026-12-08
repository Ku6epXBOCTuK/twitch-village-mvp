CREATE TABLE viewer_writes (
	channel TEXT NOT NULL,
	write_id TEXT NOT NULL,
	expires_at INTEGER NOT NULL,
	PRIMARY KEY (channel, write_id)
);

CREATE INDEX viewer_writes_expiry ON viewer_writes (expires_at);
