ALTER TABLE `users` ADD `passwordHash` varchar(255);--> statement-breakpoint
ALTER TABLE `users` ADD `college` varchar(180);--> statement-breakpoint
ALTER TABLE `users` ADD `degree` varchar(180);--> statement-breakpoint
ALTER TABLE `users` ADD `department` varchar(180);--> statement-breakpoint
ALTER TABLE `users` ADD `currentYear` int;--> statement-breakpoint
ALTER TABLE `users` ADD `skills` json DEFAULT ('[]');--> statement-breakpoint
ALTER TABLE `users` ADD `interests` json DEFAULT ('[]');--> statement-breakpoint
ALTER TABLE `users` ADD `targetCareer` varchar(180);--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_email_unique` UNIQUE(`email`);