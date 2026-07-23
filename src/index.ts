#!/usr/bin/env node
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { FreshdeskClient, FreshdeskError } from "./freshdesk-client.js";
import { loadFreshdeskConfig } from "./config.js";

let freshdeskConfig;
try {
  freshdeskConfig = loadFreshdeskConfig();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const freshdesk = new FreshdeskClient(freshdeskConfig);

const server = new McpServer({
  name: "freshdesk-mcp",
  version: "0.1.0",
});

function toResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function toError(err: unknown) {
  const message = err instanceof FreshdeskError ? `${err.message}: ${JSON.stringify(err.body)}` : String(err);
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

server.registerTool(
  "list_tickets",
  {
    title: "List Freshdesk tickets",
    description:
      "List/filter Freshdesk tickets. Supports predefined filters, requester/company scoping, and updated_since. Returns up to per_page (max 100) tickets for the given page.",
    inputSchema: {
      filter: z.enum(["new_and_my_open", "watching", "spam", "deleted"]).optional(),
      requester_id: z.number().optional(),
      email: z.string().optional().describe("Filter tickets by requester email"),
      company_id: z.number().optional(),
      updated_since: z.string().optional().describe("ISO 8601 timestamp, e.g. 2026-07-01T00:00:00Z"),
      order_by: z.enum(["created_at", "due_by", "updated_at", "status"]).optional(),
      order_type: z.enum(["asc", "desc"]).optional(),
      page: z.number().int().min(1).optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
  },
  async (params) => {
    try {
      return toResult(await freshdesk.listTickets(params));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "get_ticket",
  {
    title: "Get a Freshdesk ticket",
    description: "Fetch a single Freshdesk ticket by ID, optionally including requester, company, stats, or recent conversations.",
    inputSchema: {
      id: z.number().int(),
      include: z.array(z.enum(["conversations", "requester", "company", "stats"])).optional(),
    },
  },
  async ({ id, include }) => {
    try {
      return toResult(await freshdesk.getTicket(id, include));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "search_tickets",
  {
    title: "Search Freshdesk tickets",
    description:
      'Full Freshdesk ticket search query syntax, e.g. (priority:3 OR priority:4) AND status:2. See Freshdesk docs for field names. Do not wrap the query in quotes yourself.',
    inputSchema: {
      query: z.string(),
      page: z.number().int().min(1).max(10).optional(),
    },
  },
  async ({ query, page }) => {
    try {
      return toResult(await freshdesk.searchTickets(query, page));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "list_contacts",
  {
    title: "List Freshdesk contacts",
    description: "List/filter Freshdesk contacts by email or company.",
    inputSchema: {
      email: z.string().optional(),
      company_id: z.number().optional(),
      page: z.number().int().min(1).optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
  },
  async (params) => {
    try {
      return toResult(await freshdesk.listContacts(params));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "get_contact",
  {
    title: "Get a Freshdesk contact",
    description: "Fetch a single Freshdesk contact by ID.",
    inputSchema: { id: z.number().int() },
  },
  async ({ id }) => {
    try {
      return toResult(await freshdesk.getContact(id));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "list_companies",
  {
    title: "List Freshdesk companies",
    description: "List Freshdesk companies (paginated).",
    inputSchema: {
      page: z.number().int().min(1).optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
  },
  async (params) => {
    try {
      return toResult(await freshdesk.listCompanies(params));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "get_company",
  {
    title: "Get a Freshdesk company",
    description: "Fetch a single Freshdesk company by ID.",
    inputSchema: { id: z.number().int() },
  },
  async ({ id }) => {
    try {
      return toResult(await freshdesk.getCompany(id));
    } catch (err) {
      return toError(err);
    }
  },
);

server.registerTool(
  "search_companies",
  {
    title: "Search Freshdesk companies by name",
    description: "Autocomplete-style search for Freshdesk companies by (partial) name.",
    inputSchema: { name: z.string() },
  },
  async ({ name }) => {
    try {
      return toResult(await freshdesk.autocompleteCompanies(name));
    } catch (err) {
      return toError(err);
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
