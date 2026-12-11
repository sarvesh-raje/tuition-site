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

export async function saveBatch(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const id = String(formData.get("id") || "");
  const days = formData.getAll("days").map(String);
  const payload = {
    owner_id: ownerId,
    class_level: Number(formData.get("class_level")),
    name: String(formData.get("name") || "").trim(),
    days,
    start_time: String(formData.get("start_time") || ""),
    end_time: String(formData.get("end_time") || ""),
    monthly_fee: Number(formData.get("monthly_fee") || 0),
    status: String(formData.get("status") || "active")
  };
  if (!payload.name || !payload.days.length || !payload.start_time || !payload.end_time) throw new Error("Complete all required batch fields.");
  const result = id
    ? await supabase.from("batches").update(payload).eq("id", id)
    : await supabase.from("batches").insert(payload);
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/admin"); revalidatePath("/admin/batches");
}

export async function archiveBatch(formData: FormData) {
  const { supabase } = await ownerClient();
  const { error } = await supabase.from("batches").update({ status: "archived" }).eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/batches");
}

export async function saveStudent(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const payload = {
    owner_id: ownerId,
    enrolment_id: String(formData.get("enrolment_id") || "").trim(),
    name: String(formData.get("name") || "").trim(),
    student_phone: String(formData.get("student_phone") || "").trim(),
    parent_name: String(formData.get("parent_name") || "").trim(),
    parent_phone: String(formData.get("parent_phone") || "").trim(),
    batch_id: String(formData.get("batch_id") || "") || null
  };
  if (!payload.name || !payload.enrolment_id) throw new Error("Student name and enrolment ID are required.");
  const { error } = await supabase.from("students").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/students"); revalidatePath("/admin/attendance");
}

export async function markAttendance(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const date = String(formData.get("date") || new Date().toISOString().slice(0, 10));
  const studentId = String(formData.get("student_id") || "");
  const status = String(formData.get("status") || "");
  if (!studentId || !["present", "absent", "late"].includes(status)) throw new Error("Choose a student and attendance status.");
  const { error } = await supabase.from("attendance").upsert(
    { owner_id: ownerId, student_id: studentId, date, status },
    { onConflict: "student_id,date" }
  );
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/attendance");
}

export async function recordPayment(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const payload = {
    owner_id: ownerId,
    student_id: String(formData.get("student_id") || ""),
    amount: Number(formData.get("amount") || 0),
    month: String(formData.get("month") || ""),
    method: String(formData.get("method") || "Cash"),
    note: String(formData.get("note") || "").trim(),
    confirmed_at: new Date().toISOString()
  };
  if (!payload.student_id || payload.amount <= 0 || !payload.month) throw new Error("Choose a student, amount and fee month.");
  const { error } = await supabase.from("payments").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/fees");
}

export async function updateSettings(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const payload = {
    coaching_name: String(formData.get("coaching_name") || "mv²").trim(),
    teacher_name: String(formData.get("teacher_name") || "Mr. Vivekanand Suryawanshi").trim(),
    tagline: String(formData.get("tagline") || "").trim(),
    teacher_phone: String(formData.get("teacher_phone") || "").trim(),
    address: String(formData.get("address") || "").trim()
  };
  const { error } = await supabase.from("settings").upsert({ ...payload, owner_id: ownerId }, { onConflict: "owner_id" });
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/admin"); revalidatePath("/admin/settings");
}
