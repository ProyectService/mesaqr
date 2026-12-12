"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useLive } from "@/components/useLive";
import { beep, minutesAgo } from "@/lib/format";

type Order = {
  id: string; number: number; status: string; table_name: string; notes: string;
  customer_name: string; source: string; created_at: string;
  order_items: { id: string; name: string; quantity: number; notes: string }[];
};

const COLUMNS = [
  { status: "nuevo", title: "Nuevos", next: "preparando", action: "Empezar", color: "border-red-400" },
  { status: "preparando", title: "En preparación", next: "listo", action: "¡Listo!", color: "border-amber-400" },
  { status: "listo", title: "Listos para servir", next: "entregado", action: "Entregado", color: "border-green-500" },
];

export default function KitchenBoard({ restaurantId }: { restaurantId: string }) {
  const supabase = supabaseBrowser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [sound, setSound] = useState(true);
  const [, tick] = useState(0);
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data } = await supabase
      .from("orders")
      .select("id, number, status, table_name, notes, customer_name, source, created_at, order_items(id, name, quantity, notes)")
      .in("status", ["nuevo", "preparando", "listo"])
      .gte("created_at", since)
      .order("created_at");
    const list = (data ?? []) as Order[];
    if (known.current && sound && list.some((o) => o.status === "nuevo" && !known.current!.has(o.id))) beep();
    known.current = new Set(list.map((o) => o.id));
    setOrders(list);
  }, [supabase, sound]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  useLive(restaurantId, ["orders"], load);

  async function move(o: Order, status: string) {
    setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status } : x)).filter((x) => x.status !== "entregado" && x.status !== "cancelado"));
    await supabase.from("orders").update({ status }).eq("id", o.id);
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-black">Cocina</h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); if (e.target.checked) beep(); }} />
          Sonido al llegar pedidos
        </label>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="rounded-2xl bg-slate-100 p-3">
              <h2 className="mb-3 flex items-center justify-between font-bold">
                {col.title}
                <span className="rounded-full bg-white px-2.5 py-0.5 text-sm">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Sin pedidos</p>}
                {list.map((o) => (
                  <article key={o.id} className={`card border-l-4 p-4 ${col.color}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-lg font-black">#{o.number} · {o.table_name}</p>
                        <p className="text-xs text-slate-500">
                          {minutesAgo(o.created_at)}
                          {o.customer_name && ` · ${o.customer_name}`}
                          {o.source === "mesero" && " · tomado por mesero"}
                        </p>
                      </div>
                      {col.status === "nuevo" && (
                        <button onClick={() => move(o, "cancelado")} className="text-xs text-slate-400 hover:text-red-600">Cancelar</button>
                      )}
                    </div>
                    <ul className="mt-3 space-y-1">
                      {o.order_items.map((i) => (
                        <li key={i.id}>
                          <span className="text-lg font-bold">{i.quantity}×</span> <span className="text-lg">{i.name}</span>
                          {i.notes && <p className="ml-7 text-sm font-medium text-red-700">→ {i.notes}</p>}
                        </li>
                      ))}
                    </ul>
                    {o.notes && <p className="mt-2 rounded-lg bg-yellow-50 p-2 text-sm">📝 {o.notes}</p>}
                    <button onClick={() => move(o, col.next)} className="btn-primary mt-3 w-full">{col.action}</button>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
