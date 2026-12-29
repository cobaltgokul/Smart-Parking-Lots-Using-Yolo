import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** False when .env is missing, so the app can still open in demo mode. */
export const hasBackend = Boolean(url && key);

export const supabase = createClient(url || "http://localhost", key || "missing");
