import createClient from "openapi-fetch";
import type { paths } from "@eventhub/contracts";

const baseUrl = import.meta.env.VITE_API_URL ?? "/api";

export const apiClient = createClient<paths>({ baseUrl });
