CREATE TABLE `canvasCollections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`isActive` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `canvasCollections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `generatedImages` ADD `artStyle` varchar(50) DEFAULT 'watercolor' NOT NULL;--> statement-breakpoint
ALTER TABLE `generatedImages` ADD `canvasId` int DEFAULT 1 NOT NULL;