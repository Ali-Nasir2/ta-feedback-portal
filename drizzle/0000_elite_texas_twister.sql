CREATE TABLE `feedback` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source_section` text NOT NULL,
	`target_section` text NOT NULL,
	`rating` integer,
	`comment` text
);
