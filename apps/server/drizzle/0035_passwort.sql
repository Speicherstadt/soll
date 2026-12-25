CREATE TABLE `passwort_vorgaenge` (
	`betrieb_id` text NOT NULL,
	`vorgang_id` text NOT NULL,
	`nutzer_id` text NOT NULL,
	`art` text NOT NULL,
	`erstellt_von` text NOT NULL,
	`erstellt_am` integer NOT NULL,
	`gueltig_bis` integer,
	`gesetzt_am` integer,
	PRIMARY KEY(`betrieb_id`, `vorgang_id`)
);
--> statement-breakpoint
CREATE INDEX `passwort_vorgaenge_person` ON `passwort_vorgaenge` (`betrieb_id`,`nutzer_id`);