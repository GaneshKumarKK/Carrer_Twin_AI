CREATE TABLE `roadmaps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` int NOT NULL,
	`careerId` varchar(120) NOT NULL,
	`careerName` varchar(180) NOT NULL,
	`matchPercentage` int NOT NULL,
	`currentSkills` json NOT NULL,
	`missingSkills` json NOT NULL,
	`approvedPriority` json NOT NULL,
	`items` json NOT NULL,
	`explanation` text,
	`explanationModel` varchar(120),
	`explanationPromptVersion` varchar(32),
	`status` enum('active','superseded') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `roadmaps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `roadmaps` ADD CONSTRAINT `roadmaps_studentId_users_id_fk` FOREIGN KEY (`studentId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `roadmaps_student_idx` ON `roadmaps` (`studentId`);--> statement-breakpoint
CREATE INDEX `roadmaps_career_idx` ON `roadmaps` (`careerId`);