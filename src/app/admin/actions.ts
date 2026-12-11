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
    ...(id ? {} : { status: "active" })
  };
  if (!payload.name || !payload.days.length || !payload.start_time || !payload.end_time) throw new Error("Complete all required batch fields.");
  if (payload.end_time <= payload.start_time) throw new Error("End time must be later than start time.");
  const result = id
    ? await supabase.from("batches").update(payload).eq("id", id).eq("owner_id", ownerId)
    : await supabase.from("batches").insert(payload);
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/admin"); revalidatePath("/admin/batches"); revalidatePath("/admin/students");
}

export async function archiveBatch(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const { error } = await supabase.from("batches").update({ status: "archived" }).eq("id", String(formData.get("id"))).eq("owner_id", ownerId);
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
    batch_id: String(formData.get("batch_id") || "") || null,
    monthly_fee: String(formData.get("monthly_fee") || "").trim() ? Number(formData.get("monthly_fee")) : null
  };
  if (!payload.name || !payload.enrolment_id || (payload.monthly_fee !== null && (!Number.isFinite(payload.monthly_fee) || payload.monthly_fee < 0))) throw new Error("Enter a valid student name, enrolment ID and monthly fee.");
  const { error } = await supabase.from("students").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/students"); revalidatePath("/admin/attendance"); revalidatePath("/admin/fees");
}

export async function updateStudent(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const id = String(formData.get("id") || "");
  const payload = {
    enrolment_id: String(formData.get("enrolment_id") || "").trim(),
    name: String(formData.get("name") || "").trim(),
    student_phone: String(formData.get("student_phone") || "").trim(),
    parent_name: String(formData.get("parent_name") || "").trim(),
    parent_phone: String(formData.get("parent_phone") || "").trim(),
    batch_id: String(formData.get("batch_id") || "") || null,
    monthly_fee: String(formData.get("monthly_fee") || "").trim() ? Number(formData.get("monthly_fee")) : null
  };
  if (!id || !payload.name || !payload.enrolment_id || (payload.monthly_fee !== null && (!Number.isFinite(payload.monthly_fee) || payload.monthly_fee < 0))) throw new Error("Enter a valid student name, enrolment ID and monthly fee.");
  const { error } = await supabase.from("students").update(payload).eq("id", id).eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/students"); revalidatePath("/admin/attendance"); revalidatePath("/admin/fees");
}

export async function archiveStudent(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const { error } = await supabase.from("students").update({ is_active: false }).eq("id", String(formData.get("id"))).eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/students"); revalidatePath("/admin/attendance");
}

export async function restoreStudent(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const { error } = await supabase.from("students").update({ is_active: true }).eq("id", String(formData.get("id"))).eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/students"); revalidatePath("/admin/attendance");
}

export async function markAttendance(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const date = String(formData.get("date") || new Date().toISOString().slice(0, 10));
  const studentId = String(formData.get("student_id") || "");
  const status = String(formData.get("status") || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !studentId || !["present", "absent", "late"].includes(status)) throw new Error("Choose a valid date, student and attendance status.");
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
  if (!payload.student_id || !Number.isFinite(payload.amount) || payload.amount <= 0 || !/^\d{4}-\d{2}-01$/.test(payload.month)) throw new Error("Choose a student, valid amount and fee month.");
  const { error } = await supabase.from("payments").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/fees");
}

export async function updatePayment(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const id = String(formData.get("id") || "");
  const payload = {
    student_id: String(formData.get("student_id") || ""),
    amount: Number(formData.get("amount") || 0),
    month: String(formData.get("month") || ""),
    method: String(formData.get("method") || "Cash"),
    note: String(formData.get("note") || "").trim()
  };
  if (!id || !payload.student_id || !Number.isFinite(payload.amount) || payload.amount <= 0 || !/^\d{4}-\d{2}-01$/.test(payload.month)) throw new Error("Choose a student, valid amount and fee month.");
  const { error } = await supabase.from("payments").update(payload).eq("id", id).eq("owner_id", ownerId);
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

export async function saveStudentFeePlan(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const studentId = String(formData.get("student_id") || "");
  const totalFee = Number(formData.get("total_fee") || 0);
  const count = Number(formData.get("installment_count") || 0);
  if (!studentId || !Number.isFinite(totalFee) || totalFee <= 0 || !Number.isInteger(count) || count < 1 || count > 12) {
    throw new Error("Enter a valid total fee and installment count.");
  }
  const installments = Array.from({ length: count }, (_, index) => ({
    installment_number: index + 1,
    amount: Number(formData.get("installment_amount_" + (index + 1)) || 0),
    due_date: String(formData.get("installment_due_" + (index + 1)) || "")
  }));
  if (installments.some((item) => !Number.isFinite(item.amount) || item.amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(item.due_date))) {
    throw new Error("Enter a valid amount and due date for every installment.");
  }
  const allocated = installments.reduce((sum, item) => sum + item.amount, 0);
  if (Math.abs(allocated - totalFee) > 0.01) throw new Error("Installment amounts must add up to the total fee.");

  if (installments.some((item, index) => index > 0 && item.due_date < installments[index - 1].due_date)) {
    throw new Error("Set installment due dates in chronological order.");
  }
  const { data: existing, error: existingPlanError } = await supabase.from("student_fee_plans")
    .select("id").eq("student_id", studentId).eq("owner_id", ownerId).maybeSingle();
  if (existingPlanError) throw new Error(existingPlanError.message);
  if (existing) {
    const { data: existingInstallments, error: existingError } = await supabase.from("fee_installments")
      .select("id").eq("fee_plan_id", existing.id).eq("owner_id", ownerId);
    if (existingError) throw new Error(existingError.message);
    const installmentIds = (existingInstallments || []).map((item) => item.id);
    if (installmentIds.length) {
      const { count: paymentCount, error: paymentError } = await supabase.from("payments")
        .select("id", { count: "exact", head: true }).eq("owner_id", ownerId).in("installment_id", installmentIds);
      if (paymentError) throw new Error(paymentError.message);
      if ((paymentCount || 0) > 0) throw new Error("This plan already has a confirmed payment. Its structure is locked to protect the payment history.");
    }
  }

  const { data: plan, error: planError } = await supabase.from("student_fee_plans")
    .upsert({ owner_id: ownerId, student_id: studentId, total_fee: totalFee, installment_count: count, updated_at: new Date().toISOString() }, { onConflict: "student_id,owner_id" })
    .select("id").single();
  if (planError) throw new Error(planError.message);

  const { error: deleteError } = await supabase.from("fee_installments").delete()
    .eq("fee_plan_id", plan.id).eq("owner_id", ownerId);
  if (deleteError) throw new Error(deleteError.message);
  const { error: insertError } = await supabase.from("fee_installments").insert(
    installments.map((item) => ({ ...item, owner_id: ownerId, fee_plan_id: plan.id }))
  );
  if (insertError) throw new Error(insertError.message);
  revalidatePath("/admin/fees");
}

export async function confirmInstallmentPayment(formData: FormData): Promise<string> {
  const { supabase, ownerId } = await ownerClient();
  const installmentId = String(formData.get("installment_id") || "");
  const amount = Number(formData.get("amount") || 0);
  const method = String(formData.get("method") || "Cash");
  const note = String(formData.get("note") || "").trim();
  if (!installmentId || !Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid payment amount.");
  if (!["Cash", "Bank transfer", "UPI (received separately)", "Other"].includes(method)) throw new Error("Choose a valid payment method.");

  const { data: installment, error: installmentError } = await supabase.from("fee_installments")
    .select("id, owner_id, amount, due_date, fee_plan_id, student_fee_plans!inner(student_id)")
    .eq("id", installmentId).eq("owner_id", ownerId).single();
  if (installmentError || !installment) throw new Error("Installment not found.");
  const { data: receivedRows, error: receivedError } = await supabase.from("payments")
    .select("amount").eq("owner_id", ownerId).eq("installment_id", installmentId);
  if (receivedError) throw new Error(receivedError.message);
  const received = (receivedRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const balance = Math.max(0, Number(installment.amount) - received);
  if (amount > balance + 0.01) throw new Error("The amount is greater than the remaining installment balance.");
  const studentRelation = installment.student_fee_plans as unknown as { student_id: string };
  const dueDate = String(installment.due_date).slice(0, 10);
  const receiptToken = crypto.randomUUID();
  const { data, error } = await supabase.from("payments").insert({
    owner_id: ownerId,
    student_id: studentRelation.student_id,
    installment_id: installmentId,
    amount,
    month: dueDate.slice(0, 7) + "-01",
    method,
    note,
    receipt_token: receiptToken,
    confirmed_at: new Date().toISOString()
  }).select("receipt_token").single();
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/fees");
  return data.receipt_token;
}


export async function assignExistingPaymentToInstallment(formData: FormData) {
  const { supabase, ownerId } = await ownerClient();
  const paymentId = String(formData.get("payment_id") || "");
  const installmentId = String(formData.get("installment_id") || "");
  if (!paymentId || !installmentId) throw new Error("Choose a payment and its matching installment.");

  const { data: payment, error: paymentError } = await supabase.from("payments")
    .select("id, student_id, amount, installment_id, confirmed_at").eq("id", paymentId).eq("owner_id", ownerId).single();
  if (paymentError || !payment) throw new Error("Previous payment not found.");
  if (!payment.confirmed_at) throw new Error("Only confirmed payments can be allocated.");
  if (payment.installment_id) throw new Error("This payment has already been allocated.");

  const { data: installment, error: installmentError } = await supabase.from("fee_installments")
    .select("id, amount, student_fee_plans!inner(student_id)")
    .eq("id", installmentId).eq("owner_id", ownerId).single();
  if (installmentError || !installment) throw new Error("Installment not found.");
  const plan = installment.student_fee_plans as unknown as { student_id: string };
  if (plan.student_id !== payment.student_id) throw new Error("A payment can only be allocated to the same student's installment.");

  const { data: receivedRows, error: receivedError } = await supabase.from("payments")
    .select("amount").eq("owner_id", ownerId).eq("installment_id", installmentId);
  if (receivedError) throw new Error(receivedError.message);
  const alreadyReceived = (receivedRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const remaining = Math.max(0, Number(installment.amount) - alreadyReceived);
  if (Number(payment.amount) > remaining + 0.01) throw new Error("This payment is larger than the installment's remaining balance. It has been left unallocated.");

  const { data: updatedPayment, error } = await supabase.from("payments").update({ installment_id: installmentId })
    .eq("id", paymentId).eq("owner_id", ownerId).is("installment_id", null).select("id").single();
  if (error || !updatedPayment) throw new Error(error?.message || "This payment was already allocated.");
  revalidatePath("/admin/fees");
}
