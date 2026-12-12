import { createClient } from "@supabase/supabase-js";
import MenuClient, { type MenuData } from "./MenuClient";

export const dynamic = "force-dynamic";

export default async function TableMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ mesero?: string }>;
}) {
  const { token } = await params;
  const byWaiter = (await searchParams).mesero === "1";
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await supabase.rpc("get_table_menu", { p_token: token });
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <div className="text-5xl">🤔</div>
          <h1 className="mt-3 text-xl font-bold">Este código QR no está activo</h1>
          <p className="mt-1 text-slate-600">Pide ayuda al personal del restaurante.</p>
        </div>
      </main>
    );
  }
  return <MenuClient token={token} data={data as MenuData} byWaiter={byWaiter} />;
}
