CREATE TABLE `stempelausnahmen` (
	`betrieb_id` text NOT NULL,
	`nutzer_id` text NOT NULL,
	`ab` text NOT NULL,
	`bis` text,
	`eingetragen_von` text NOT NULL,
	`eingetragen_am` integer NOT NULL,
	PRIMARY KEY(`betrieb_id`, `nutzer_id`, `ab`)
);
