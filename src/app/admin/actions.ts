"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

async function ownerClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, ownerId: user.id };
}

export async function confirmPayment(formData: FormData): Promise<string> {
  const { supabase, ownerId } = await ownerClient();
  const studentId = String(formData.get("student_id") || "");
  const amount = Number(formData.get("amount") || 0);
  const label = String(formData.get("label") || "").trim();
  const method = String(formData.get("method") || "Cash");
  const note = String(formData.get("note") || "").trim();
  if (!studentId || !Number.isFinite(amount) || amount <= 0 || !label) throw new Error("Enter a student, valid amount and payment label.");
  if (!["Cash", "UPI", "Other"].includes(method)) throw new Error("Choose a valid payment method.");
  const { data: student, error: studentError } = await supabase.from("students").select("id").eq("id", studentId).eq("owner_id", ownerId).single();
  if (studentError || !student) throw new Error("Choose a student from your own student list.");
  const receiptToken = crypto.randomUUID();
  const { data, error } = await supabase.from("payments").insert({
    owner_id: ownerId, student_id: studentId, amount, label, method, note,
    receipt_token: receiptToken, confirmed_at: new Date().toISOString()
  }).select("receipt_token").single();
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/payments");
  return data.receipt_token;
}

export async function deletePayment(paymentId: string) {
  const { supabase, ownerId } = await ownerClient();
  if (!paymentId) throw new Error("Choose a payment to delete.");
  const { data, error } = await supabase.from("payments").delete().eq("id", paymentId).eq("owner_id", ownerId).select("id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Payment not found or you do not have permission to delete it.");
  revalidatePath("/admin"); revalidatePath("/admin/payments");
}

export async function updateSettings(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const payload = {
    coaching_name: String(formData.get("coaching_name") || "").trim(),
    tagline: String(formData.get("tagline") || "").trim(),
    teacher_phone: String(formData.get("teacher_phone") || "").trim(),
    address: String(formData.get("address") || "").trim()
  };
  if (!payload.coaching_name) throw new Error("Enter a coaching name.");
  const { error } = await supabase.from("settings").upsert({ ...payload, owner_id: ownerId }, { onConflict: "owner_id" });
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/admin"); revalidatePath("/admin/settings");
}
