ALTER TABLE `haben_zugaenge` ADD `abgleich` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `haben_zugaenge` ADD `abgeglichen_am` integer;--> statement-breakpoint
ALTER TABLE `haben_zugaenge` ADD `abgleich_fehler` text;