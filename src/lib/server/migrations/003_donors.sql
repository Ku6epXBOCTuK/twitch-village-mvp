CREATE TABLE donors (
	channel TEXT NOT NULL,
	login TEXT NOT NULL,
	PRIMARY KEY (channel, login)
);
