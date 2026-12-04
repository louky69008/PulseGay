CREATE TABLE `member_locations` (
	`member_id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`latitude` integer NOT NULL,
	`longitude` integer NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "member_location_mode" CHECK("member_locations"."mode" IN ('approximate','exact')),
	CONSTRAINT "member_location_latitude" CHECK("member_locations"."latitude" BETWEEN -85000000 AND 85000000),
	CONSTRAINT "member_location_longitude" CHECK("member_locations"."longitude" BETWEEN -180000000 AND 180000000)
);
