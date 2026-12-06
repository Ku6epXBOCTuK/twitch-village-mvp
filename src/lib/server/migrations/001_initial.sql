CREATE TABLE viewers (
	channel TEXT NOT NULL,
	user_id TEXT NOT NULL,
	user TEXT NOT NULL DEFAULT '',
	login TEXT NOT NULL DEFAULT '',
	last_seen INTEGER NOT NULL,
	bot INTEGER NOT NULL DEFAULT 0,
	state TEXT,
	updated_at INTEGER NOT NULL DEFAULT 0,
	deleted_at INTEGER,
	PRIMARY KEY (channel, user_id)
);

CREATE TABLE viewer_revisions (
	channel TEXT PRIMARY KEY,
	revision INTEGER NOT NULL DEFAULT 0
);
