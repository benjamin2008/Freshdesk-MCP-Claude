import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export interface FreshdeskConfig {
  domain: string;
  apiKey: string;
}

const moduleDir = dirname(fileURLToPath(import.meta.url));

function loadConfigFile(): Partial<FreshdeskConfig> | null {
  const configPath = process.env.FRESHDESK_CONFIG_PATH ?? join(moduleDir, "..", "config.json");
  if (!existsSync(configPath)) return null;

  const raw = readFileSync(configPath, "utf-8");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Could not parse config file at ${configPath}: invalid JSON`);
  }
}

export function loadFreshdeskConfig(): FreshdeskConfig {
  const fromFile = loadConfigFile();

  const domain = fromFile?.domain ?? process.env.FRESHDESK_DOMAIN;
  const apiKey = fromFile?.apiKey ?? process.env.FRESHDESK_API_KEY;

  if (!domain || !apiKey) {
    throw new Error(
      "Missing Freshdesk config: set 'domain' and 'apiKey' in config.json (see config.example.json), " +
        "or set FRESHDESK_DOMAIN and FRESHDESK_API_KEY as environment variables.",
    );
  }

  return { domain, apiKey };
}
