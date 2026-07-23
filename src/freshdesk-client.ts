export class FreshdeskError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
    this.name = "FreshdeskError";
  }
}

export interface FreshdeskConfig {
  domain: string;
  apiKey: string;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export class FreshdeskClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(config: FreshdeskConfig) {
    this.baseUrl = `https://${config.domain}.freshdesk.com/api/v2`;
    this.authHeader = "Basic " + Buffer.from(`${config.apiKey}:X`).toString("base64");
  }

  private async request<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = `${this.baseUrl}${path}${buildQuery(params)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/json",
      },
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get("Retry-After") ?? "unknown";
      throw new FreshdeskError(`Rate limited by Freshdesk. Retry after ${retryAfter}s.`, 429, await safeJson(res));
    }

    if (!res.ok) {
      throw new FreshdeskError(`Freshdesk API error ${res.status} on ${path}`, res.status, await safeJson(res));
    }

    return (await res.json()) as T;
  }

  listTickets(params: {
    filter?: "new_and_my_open" | "watching" | "spam" | "deleted";
    requester_id?: number;
    email?: string;
    company_id?: number;
    updated_since?: string;
    order_by?: "created_at" | "due_by" | "updated_at" | "status";
    order_type?: "asc" | "desc";
    page?: number;
    per_page?: number;
  }) {
    return this.request<unknown[]>("/tickets", params);
  }

  getTicket(id: number, include?: Array<"conversations" | "requester" | "company" | "stats">) {
    return this.request<unknown>(`/tickets/${id}`, {
      include: include?.join(","),
    });
  }

  searchTickets(query: string, page?: number) {
    return this.request<{ results: unknown[]; total: number }>("/search/tickets", {
      query: `"${query}"`,
      page,
    });
  }

  listContacts(params: { email?: string; company_id?: number; page?: number; per_page?: number }) {
    return this.request<unknown[]>("/contacts", params);
  }

  getContact(id: number) {
    return this.request<unknown>(`/contacts/${id}`);
  }

  listCompanies(params: { page?: number; per_page?: number }) {
    return this.request<unknown[]>("/companies", params);
  }

  getCompany(id: number) {
    return this.request<unknown>(`/companies/${id}`);
  }

  autocompleteCompanies(name: string) {
    return this.request<unknown[]>("/companies/autocomplete", { name });
  }
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
