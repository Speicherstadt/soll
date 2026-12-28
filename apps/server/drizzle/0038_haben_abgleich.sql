CREATE TABLE `haben_abgleiche` (
	`betrieb_id` text PRIMARY KEY NOT NULL,
	`aktiv` integer NOT NULL,
	`abgeglichen_am` integer,
	`fehler` text
);
