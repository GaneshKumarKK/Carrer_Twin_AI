CREATE TABLE `resumes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` int NOT NULL,
	`originalFilename` varchar(255) NOT NULL,
	`fileSize` int NOT NULL,
	`storageKey` varchar(500) NOT NULL,
	`extractedText` text,
	`structuredData` json,
	`processingStatus` enum('uploaded','processing','processed','failed') NOT NULL DEFAULT 'uploaded',
	`processingError` text,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `resumes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `studentSkills` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` int NOT NULL,
	`skillName` varchar(120) NOT NULL,
	`skillCategory` varchar(80) NOT NULL,
	`source` enum('resume','student') NOT NULL,
	`confidence` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `studentSkills_id` PRIMARY KEY(`id`),
	CONSTRAINT `student_skill_unique` UNIQUE(`studentId`,`skillName`)
);
--> statement-breakpoint
ALTER TABLE `resumes` ADD CONSTRAINT `resumes_studentId_users_id_fk` FOREIGN KEY (`studentId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `studentSkills` ADD CONSTRAINT `studentSkills_studentId_users_id_fk` FOREIGN KEY (`studentId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `resumes_student_idx` ON `resumes` (`studentId`);--> statement-breakpoint
CREATE INDEX `student_skills_student_idx` ON `studentSkills` (`studentId`);