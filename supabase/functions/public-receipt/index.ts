import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "no-store, max-age=0",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  const token = new URL(req.url).searchParams.get("token") ?? "";
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(token)) return Response.json({ error: "Receipt not found" }, { status: 404, headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return Response.json({ error: "Receipt service unavailable" }, { status: 503, headers: corsHeaders });

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase
    .from("payments")
    .select("id, owner_id, amount, month, confirmed_at, created_at, students!inner(name, batch_id, batches(name))")
    .eq("receipt_token", token)
    .not("confirmed_at", "is", null)
    .limit(1)
    .maybeSingle();

  if (error || !data) return Response.json({ error: "Receipt not found" }, { status: 404, headers: corsHeaders });

  const { data: settings, error: settingsError } = await supabase
    .from("settings")
    .select("coaching_name")
    .eq("owner_id", data.owner_id)
    .limit(1)
    .maybeSingle();
  const student = Array.isArray(data.students) ? data.students[0] : data.students;
  const batch = student?.batches;
  if (settingsError || !settings || !student) return Response.json({ error: "Receipt not found" }, { status: 404, headers: corsHeaders });

  return Response.json({
    receipt_number: `MV-${data.id.replaceAll("-", "").slice(0, 8).toUpperCase()}`,
    student_name: student.name,
    batch_name: batch?.name ?? "—",
    amount: data.amount,
    month: data.month,
    paid_at: data.confirmed_at ?? data.created_at,
    coaching_name: settings.coaching_name,
  }, { headers: corsHeaders });
});
