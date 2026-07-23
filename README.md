# freshdesk-mcp

A local MCP (Model Context Protocol) server that gives Claude read-only access to Freshdesk: tickets, contacts, and companies.

No create/update/delete/reply tools are exposed — this connector is lookup-only by design.

## What you need

- [Node.js](https://nodejs.org/) 20 or later (LTS recommended)
- Git
- A Freshdesk API key (see below)

## 1. Install

```bash
git clone <this-repo-url>
cd Freshdesk-MCP-Claude
npm install
npm run build
```

`npm run build` compiles TypeScript into `dist/` — re-run it any time you pull changes.

## 2. Configure your Freshdesk credentials

Copy the example config and fill in your own values:

```bash
cp config.example.json config.json
```

Edit `config.json`:

```json
{
  "domain": "yoursubdomain",
  "apiKey": "your-freshdesk-api-key"
}
```

- **domain**: the subdomain from your Freshdesk URL. If you log in at `https://acme.freshdesk.com`, the domain is `acme`.
- **apiKey**: in Freshdesk, click your profile icon (top right) → **Profile Settings** → the API key is shown on the right-hand side of that page.

`config.json` is gitignored — it's local to your machine and never committed.

(Alternative: instead of `config.json`, you can set `FRESHDESK_DOMAIN` and `FRESHDESK_API_KEY` as environment variables, or use a `.env` file. `config.json` takes priority if both are present.)

## 3. Add it to Claude

### Claude Desktop app  --  For Use Everyhere

⚠️ **Back up the file first.** Some versions of Claude Desktop will silently reset `claude_desktop_config.json` (dropping other settings and MCP servers) if it's ever saved with invalid JSON. Before editing, copy the file somewhere safe so a stray bracket doesn't cost you your whole config:

```bash
cp "%APPDATA%\Claude\claude_desktop_config.json" "%APPDATA%\Claude\claude_desktop_config.backup.json"
```

Now open **Settings → Developer → Local MCP servers → Edit Config** — this opens `claude_desktop_config.json` in your editor. **Do not replace the whole file.** Find the existing `"mcpServers": { ... }` block and add a `"freshdesk"` entry as a new sibling inside it, right after the opening `{`, with a comma after it. For example, if the file currently looks like this:

```json
{
  "mcpServers": {
    "some-other-server": { "command": "..." }
  }
}
```

change only the `mcpServers` block to:

```json
{
  "mcpServers": {
    "freshdesk": {
      "command": "node",
      "args": ["<absolute-path-to-this-repo>/dist/index.js"]
    },
    "some-other-server": { "command": "..." }
  }
}
```
**Use forward slashes even on Windows.**

Replace `<absolute-path-to-this-repo>` with the actual path, e.g. `C:/Git/Freshdesk-MCP-Claude/dist/index.js`. If `"mcpServers"` doesn't exist yet in your file, add it as its own top-level key instead.

Before saving, paste the full file into a JSON validator (or your editor's built-in linter) to check for a missing/extra `{`, `}`, or `,` — this is the single most common way this file gets corrupted.

Restart Claude Desktop. `freshdesk` should now appear in the Local MCP servers list and its tools will be available in every chat. If Claude Desktop won't start or the settings look wrong afterward, restore your backup copy and try again.

### Claude Code --  If you want it per-project

Add a `.mcp.json` file in your project root:

```json
{
  "mcpServers": {
    "freshdesk": {
      "command": "node",
      "args": ["<absolute-path-to-this-repo>/dist/index.js"]
    }
  }
}
```

This makes the tools available only in that project.

## 4. Verify it's working

Ask Claude something like "list 1 Freshdesk company" — if it comes back with real data, you're set. If you get an auth error, double-check the `domain` and `apiKey` in `config.json`.

## Available tools

| Tool | Description |
|---|---|
| `list_tickets` | Filter by predefined filter, requester, email, company, `updated_since`; paginated |
| `get_ticket` | Get ticket by ID, optional `include`: conversations, requester, company, stats |
| `search_tickets` | Freshdesk query syntax, e.g. `(priority:3 OR priority:4) AND status:2` |
| `list_contacts` | Filter by email or company, paginated |
| `get_contact` | Get contact by ID |
| `list_companies` | Paginated list |
| `get_company` | Get company by ID |
| `search_companies` | Autocomplete search by (partial) name |

## Notes

- Freshdesk rate limits are plan-dependent (100-700 req/min); a 429 response is surfaced as a tool error including the `Retry-After` value.
- Runs over stdio — it's launched by the MCP client (Claude Desktop/Code), not run standalone.
