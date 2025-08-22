import { Client, type File } from "@botpress/client";
import { pLimit } from "./p-limit";
import { ProgressBar } from "./progress";
import { LoadingAnimation, defaultLoadingMessages } from "./loading-animation";

export async function findLegacyFiles(client: Client): Promise<Set<File>> {
  const loadingAnimation = new LoadingAnimation(defaultLoadingMessages);
  loadingAnimation.start();

  const iterator = client.list.files({
    sortDirection: "asc",
    sortField: "status",
  });

  let totalScanned = 0;
  const toMigrate = new Set<File>();

  for await (const file of iterator) {
    if (!file.status.includes("indexing")) {
      break;
    }

    totalScanned++;
    loadingAnimation.updateProgress(
      `Scanned ${totalScanned} files, ${toMigrate.size} to migrate...`
    );
    const isLegacy = file.index && (file as any).indexingStack === "v1";

    if (isLegacy) {
      toMigrate.add(file);
    }
  }

  console.log(...toMigrate.values());

  loadingAnimation.stop();

  return toMigrate;
}

async function migrateFile(
  client: Client,
  file: File,
  onComplete?: () => void
): Promise<void> {
  const res = await fetch(file.url!);
  const buffer = await res.arrayBuffer();

  const indexing = file.metadata?.botpress?.indexing as
    | {
        configuration?: {
          vision?: {
            indexPages: boolean;
            transcribePages: boolean;
          };
        };
      }
    | undefined;

  await client.uploadFile({
    key: file.key,
    content: buffer,
    contentType: file.contentType,
    index: true,
    accessPolicies: file.accessPolicies,
    expiresAt: file.expiresAt,
    indexing: {
      configuration: {
        vision: (indexing?.configuration?.vision as any) ?? undefined,
      },
    },
    metadata: file.metadata,
    tags: file.tags,
  });

  onComplete?.();
}

export async function migrateFiles(
  client: Client,
  files: Set<File>,
  batchSize: number
): Promise<void> {
  console.log(
    `\nStarting migration of ${files.size} files with batch size ${batchSize}...\n`
  );

  const progressBar = new ProgressBar(files.size);
  const limit = pLimit(batchSize);
  const errors: Array<{ file: File; error: unknown }> = [];

  const migrationPromises = Array.from(files).map((file) =>
    limit(async () => {
      try {
        await migrateFile(client, file, () => progressBar.increment());
      } catch (error) {
        progressBar.increment(); // Still increment progress
        errors.push({ file, error });
      }
    })
  );

  await Promise.all(migrationPromises);

  if (errors.length > 0) {
    console.log(`\n\n⚠️  Migration completed with ${errors.length} errors:`);
    errors.forEach(({ file, error }) => {
      console.error(`\n❌ Failed to migrate ${file.key}:`, error);
    });
    console.log(
      `\n✅ Successfully migrated ${files.size - errors.length} out of ${files.size} files.`
    );
  } else {
    console.log(`\n✅ Successfully migrated all ${files.size} files!`);
  }
}
