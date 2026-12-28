
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://jevuibnqftokbwifklrh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-eGm63AvTIP97Y1w8oF45w_juE1WJ31";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
