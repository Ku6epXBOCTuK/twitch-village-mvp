CREATE TABLE command_cooldowns (
	channel TEXT NOT NULL,
	cooldown_id TEXT NOT NULL,
	subject TEXT NOT NULL,
	ready_at INTEGER NOT NULL,
	PRIMARY KEY (channel, cooldown_id, subject)
);
