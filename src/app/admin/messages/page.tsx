import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MessagesClient from "./messages-client";
export const dynamic="force-dynamic";
export default async function MessagesPage({searchParams}:{searchParams:Promise<{type?:string;test_id?:string}>}) {
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const params=await searchParams;
 return <MessagesClient initialType={params.type||""} initialTestId={params.test_id||""}/>;
}
