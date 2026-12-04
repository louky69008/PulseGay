ALTER TABLE `members` ADD COLUMN `show_age` integer DEFAULT 1 NOT NULL
  CONSTRAINT "member_show_age" CHECK ("show_age" IN (0,1));
