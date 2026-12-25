CREATE TABLE `austritte` (
	`betrieb_id` text NOT NULL,
	`nutzer_id` text NOT NULL,
	`letzter_tag` text NOT NULL,
	`eingetragen_von` text NOT NULL,
	`eingetragen_am` integer NOT NULL,
	PRIMARY KEY(`betrieb_id`, `nutzer_id`)
);
