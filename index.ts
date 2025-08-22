import { Client } from "@botpress/client";
import { getCredentials } from "./profiles";
import { findLegacyFiles, migrateFiles } from "./migration";

const BATCH_SIZE = 5;

const credentials = await getCredentials();

const client = new Client(credentials);

const { bot } = await client.getBot({ id: credentials.botId });
const { workspaceId } = await client.introspect({ botId: bot.id });
const workspace = await client.getWorkspace({
  id: workspaceId,
});

console.table({
  workspaceId: workspace.id,
  workspace: workspace.name,
  plan: workspace.plan,
});

console.table({
  botId: bot.id,
  name: bot.name,
  createdAt: bot.createdAt,
  updatedAt: bot.updatedAt,
});

// Find legacy files
const toMigrate = await findLegacyFiles(client);

console.log(`Found ${toMigrate.size} files to migrate`);
if (toMigrate.size === 0) {
  process.exit(0);
}

// Ask for user confirmation
console.log(
  `\nThis will migrate ${toMigrate.size} files from v1 to v2 indexing stack.`
);
const proceed = confirm("Do you want to proceed with the migration?");

if (!proceed) {
  console.log("Migration cancelled by user.");
  process.exit(0);
}

// Migrate files
try {
  await migrateFiles(client, toMigrate, BATCH_SIZE);
} catch (error) {
  console.error("\n❌ Error during migration:", error);
  process.exit(1);
}
