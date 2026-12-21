CREATE TABLE `local_ai_capability_evidence` (
	`evidence_id` text PRIMARY KEY NOT NULL,
	`provider_id` text NOT NULL,
	`model_id` text NOT NULL,
	`capability` text NOT NULL,
	`state` text NOT NULL,
	`value` text,
	`source` text NOT NULL,
	`probe_id` text,
	`probe_version` text,
	`tested_at` text,
	`endpoint_fingerprint` text,
	`note` text,
	`superseded_at` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `local_ai_cap_evidence_provider_model_idx` ON `local_ai_capability_evidence` (`provider_id`,`model_id`);--> statement-breakpoint
CREATE INDEX `local_ai_cap_evidence_capability_idx` ON `local_ai_capability_evidence` (`provider_id`,`model_id`,`capability`);
