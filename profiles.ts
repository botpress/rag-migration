import os from "os";
import { join } from "path";

const GLOBAL_CACHE_DIR = join(os.homedir(), ".botpress");
const PROFILES_FILE = join(GLOBAL_CACHE_DIR, "profiles.json");
const CACHE_FILE = join(GLOBAL_CACHE_DIR, "global.cache.json");

type Profile = {
  token: string;
  workspaceId: string;
  apiUrl: string;
};

type Credentials = {
  botId: string;
  apiUrl: string;
  token: string;
};

const profiles: Record<string, Profile> = await Bun.file(PROFILES_FILE).json();
const cache: { activeProfile?: string } = await Bun.file(CACHE_FILE).json();

export function getCurrentProfile(): Profile {
  if (!cache || !cache.activeProfile) {
    throw new Error(
      `You need to set a current profile using the Botpress CLI. Use the command: "bp profiles --help" to see available options.`
    );
  }

  const profileNames = Object.keys(profiles);

  if (profileNames.length === 0) {
    throw new Error(
      `No profiles found. Please create a profile using the Botpress CLI. Use the command: "bp profiles --help" to see available options.`
    );
  }

  if (!cache.activeProfile || !profileNames.includes(cache.activeProfile)) {
    throw new Error(
      `No active profile set. Available profiles: ${profileNames.join(", ")}. Please set a current profile using the Botpress CLI.`
    );
  }

  const profile = profiles[cache.activeProfile];

  if (!profile) {
    throw new Error(
      `Profile "${cache.activeProfile}" not found. Please check your profiles or set a different current profile using the Botpress CLI.`
    );
  }

  return profile;
}

function parseArgs(args: string[]) {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg?.startsWith("--")) {
      const key = arg.slice(2);
      const val =
        args[i + 1] && !args[i + 1]?.startsWith("--") ? args[++i] : true;
      out[key.toLowerCase()] = val!;
      out[key] = val!;
    }
  }
  return out;
}

export async function getCredentials(): Promise<Credentials> {
  const profile = await Promise.try(() => getCurrentProfile()).catch(
    () => null
  );

  const args = parseArgs(process.argv);

  const BOT_ID = args.botid?.toString() || process.env.BOT_ID;
  const API_URL =
    args.apiurl?.toString() || process.env.API_URL || profile?.apiUrl;
  const TOKEN = args.token?.toString() || process.env.TOKEN || profile?.token;

  const mask = (value: string | undefined) =>
    value?.slice(0, 4) + "****" + value?.slice(-4);

  const showSetOrNot = (value: string | undefined) =>
    value?.trim().length ? "✅" : "❌";

  if (!BOT_ID || !API_URL || !TOKEN) {
    throw new Error(
      `
Missing required environment variables: BOT_ID, API_URL, or TOKEN.
You can also pass them as arguments to the CLI: --botId, --apiUrl, --token.
You can also use Botpress Profiles using the CLI: "bp profiles --help"

============================================================
Bot ID: ${BOT_ID} ${showSetOrNot(BOT_ID)}
API URL: ${API_URL} ${showSetOrNot(API_URL)}
Token: ${mask(TOKEN)} ${showSetOrNot(TOKEN)}
============================================================`
    );
  }

  return {
    botId: BOT_ID,
    apiUrl: API_URL,
    token: TOKEN,
  };
}
