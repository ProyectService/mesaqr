import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/session";

export default async function PanelHome() {
  const s = await getSession();
  if (!s) redirect("/login");
  redirect(homeFor(s));
}
