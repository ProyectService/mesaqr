"use client";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabaseBrowser } from "@/lib/supabase/client";

type Table = { id: string; name: string; token: string; active: boolean };

function randomToken() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export default function TablesManager({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const supabase = supabaseBrowser();
  const [tables, setTables] = useState<Table[]>([]);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [count, setCount] = useState(1);
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("tables").select("id, name, token, active").order("created_at");
    setTables((data ?? []) as Table[]);
  }, [supabase]);
  useEffect(() => { setOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin); load(); }, [load]);

  useEffect(() => {
    if (!origin) return;
    Promise.all(tables.map(async (t) => [t.id, await QRCode.toDataURL(`${origin}/m/${t.token}`, { width: 512, margin: 1 })] as const))
      .then((pairs) => setQrs(Object.fromEntries(pairs)));
  }, [tables, origin]);

  async function addTables() {
    const start = tables.length + 1;
    const rows = Array.from({ length: Math.max(1, Math.min(100, count)) }, (_, i) => ({ restaurant_id: restaurantId, name: `Mesa ${start + i}` }));
    await supabase.from("tables").insert(rows);
    load();
  }
  async function rename(t: Table) {
    const name = prompt("Nombre de la mesa", t.name);
    if (!name?.trim()) return;
    await supabase.from("tables").update({ name: name.trim() }).eq("id", t.id);
    load();
  }
  async function toggle(t: Table) {
    await supabase.from("tables").update({ active: !t.active }).eq("id", t.id);
    load();
  }
  async function regenerate(t: Table) {
    if (!confirm(`¿Cambiar el código QR de ${t.name}? El QR impreso anterior dejará de funcionar.`)) return;
    await supabase.from("tables").update({ token: randomToken() }).eq("id", t.id);
    load();
  }
  async function remove(t: Table) {
    if (!confirm(`¿Borrar ${t.name}? El historial de pedidos se conserva.`)) return;
    await supabase.from("tables").delete().eq("id", t.id);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Mesas y códigos QR</h1>
          <p className="text-sm text-slate-500">Imprime los QR y pégalos en cada mesa. Cada QR abre el menú de esa mesa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} className="input w-20" />
          <button onClick={addTables} className="btn-primary">+ Agregar mesas</button>
          <button onClick={() => window.print()} className="btn-secondary">🖨️ Imprimir QR</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-2">
        {tables.map((t) => (
          <div key={t.id} className={`card break-inside-avoid text-center ${t.active ? "" : "opacity-50 print:hidden"}`}>
            <p className="text-sm font-semibold text-slate-500">{restaurantName}</p>
            <p className="text-2xl font-black">{t.name}</p>
            {qrs[t.id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrs[t.id]} alt={`QR ${t.name}`} className="mx-auto my-3 w-48" />
            )}
            <p className="text-sm font-semibold">Escanea para ver el menú y pedir</p>
            <div className="no-print mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs font-semibold">
              <a href={`/m/${t.token}`} target="_blank" className="text-blue-600">Abrir</a>
              {qrs[t.id] && <a href={qrs[t.id]} download={`${t.name}.png`} className="text-blue-600">Descargar</a>}
              <button onClick={() => rename(t)} className="text-slate-600">Renombrar</button>
              <button onClick={() => toggle(t)} className="text-slate-600">{t.active ? "Desactivar" : "Activar"}</button>
              <button onClick={() => regenerate(t)} className="text-slate-600">Nuevo QR</button>
              <button onClick={() => remove(t)} className="text-red-600">Borrar</button>
            </div>
          </div>
        ))}
      </div>
      {tables.length === 0 && <p className="text-slate-500">Todavía no hay mesas. Agrega las primeras arriba.</p>}
    </div>
  );
}
