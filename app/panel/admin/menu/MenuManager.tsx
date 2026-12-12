"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { money } from "@/lib/format";

type Category = { id: string; name: string; position: number; active: boolean };
type Item = {
  id: string; category_id: string | null; name: string; description: string; price: number;
  image_url: string | null; available: boolean; position: number;
};
const EMPTY: Omit<Item, "id"> = { category_id: null, name: "", description: "", price: 0, image_url: null, available: true, position: 0 };

export default function MenuManager({ restaurantId, currency }: { restaurantId: string; currency: string }) {
  const supabase = supabaseBrowser();
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [newCat, setNewCat] = useState("");
  const [editing, setEditing] = useState<(Omit<Item, "id"> & { id?: string }) | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, i] = await Promise.all([
      supabase.from("categories").select("*").order("position").order("name"),
      supabase.from("menu_items").select("*").order("position").order("name"),
    ]);
    setCats((c.data ?? []) as Category[]);
    setItems((i.data ?? []) as Item[]);
  }, [supabase]);
  useEffect(() => { load(); }, [load]);

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCat.trim()) return;
    await supabase.from("categories").insert({ restaurant_id: restaurantId, name: newCat.trim(), position: cats.length + 1 });
    setNewCat("");
    load();
  }
  async function renameCategory(c: Category) {
    const name = prompt("Nuevo nombre de la categoría", c.name);
    if (!name?.trim()) return;
    await supabase.from("categories").update({ name: name.trim() }).eq("id", c.id);
    load();
  }
  async function deleteCategory(c: Category) {
    if (!confirm(`¿Borrar la categoría "${c.name}"? Los productos quedarán sin categoría.`)) return;
    await supabase.from("categories").delete().eq("id", c.id);
    load();
  }
  async function moveCategory(c: Category, dir: -1 | 1) {
    const idx = cats.findIndex((x) => x.id === c.id);
    const other = cats[idx + dir];
    if (!other) return;
    await Promise.all([
      supabase.from("categories").update({ position: idx + dir }).eq("id", c.id),
      supabase.from("categories").update({ position: idx }).eq("id", other.id),
    ]);
    load();
  }

  async function toggleAvailable(i: Item) {
    setItems((l) => l.map((x) => (x.id === i.id ? { ...x, available: !x.available } : x)));
    await supabase.from("menu_items").update({ available: !i.available }).eq("id", i.id);
  }
  async function deleteItem(i: Item) {
    if (!confirm(`¿Borrar "${i.name}" del menú?`)) return;
    await supabase.from("menu_items").delete().eq("id", i.id);
    load();
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    let image_url = editing.image_url;
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${restaurantId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("menu").upload(path, file, { contentType: file.type });
      if (up.error) { setSaving(false); return setError("No se pudo subir la foto: " + up.error.message); }
      image_url = supabase.storage.from("menu").getPublicUrl(path).data.publicUrl;
    }
    const row = {
      restaurant_id: restaurantId, category_id: editing.category_id || null, name: editing.name.trim(),
      description: editing.description.trim(), price: Number(editing.price), image_url, available: editing.available,
    };
    const res = editing.id
      ? await supabase.from("menu_items").update(row).eq("id", editing.id)
      : await supabase.from("menu_items").insert({ ...row, position: items.length + 1 });
    setSaving(false);
    if (res.error) return setError(res.error.message);
    setEditing(null);
    setFile(null);
    load();
  }

  const groups = [...cats.map((c) => ({ cat: c as Category | null, list: items.filter((i) => i.category_id === c.id) })),
    { cat: null, list: items.filter((i) => !i.category_id || !cats.some((c) => c.id === i.category_id)) }];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Menú</h1>
        <button onClick={() => { setEditing({ ...EMPTY, category_id: cats[0]?.id ?? null }); setFile(null); }} className="btn-primary">+ Nuevo producto</button>
      </div>

      <section className="card">
        <h2 className="font-bold">Categorías</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {cats.map((c, idx) => (
            <span key={c.id} className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm">
              <button onClick={() => renameCategory(c)} className="font-semibold">{c.name}</button>
              <button disabled={idx === 0} onClick={() => moveCategory(c, -1)} className="px-1 text-slate-400 disabled:opacity-30">←</button>
              <button disabled={idx === cats.length - 1} onClick={() => moveCategory(c, 1)} className="px-1 text-slate-400 disabled:opacity-30">→</button>
              <button onClick={() => deleteCategory(c)} className="px-1 text-slate-400 hover:text-red-600">×</button>
            </span>
          ))}
        </div>
        <form onSubmit={addCategory} className="mt-3 flex max-w-md gap-2">
          <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nueva categoría (ej. Bebidas)" className="input" />
          <button className="btn-secondary">Agregar</button>
        </form>
      </section>

      {groups.filter((g) => g.cat || g.list.length).map((g) => (
        <section key={g.cat?.id ?? "sin"}>
          <h2 className="mb-2 font-bold">{g.cat?.name ?? "Sin categoría"}</h2>
          {g.list.length === 0 && <p className="text-sm text-slate-400">Sin productos</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.list.map((i) => (
              <div key={i.id} className={`card flex gap-3 p-3 ${i.available ? "" : "opacity-60"}`}>
                {i.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.image_url} alt="" className="h-16 w-16 flex-none rounded-xl object-cover" />
                ) : (
                  <div className="flex h-16 w-16 flex-none items-center justify-center rounded-xl bg-slate-100 text-2xl">🍽️</div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{i.name}</p>
                  <p className="font-bold text-brand-700">{money(i.price, currency)}</p>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs">
                    <button onClick={() => { setEditing(i); setFile(null); }} className="font-semibold text-blue-600">Editar</button>
                    <button onClick={() => toggleAvailable(i)} className="font-semibold text-slate-600">{i.available ? "Marcar agotado" : "Marcar disponible"}</button>
                    <button onClick={() => deleteItem(i)} className="font-semibold text-red-600">Borrar</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {editing && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditing(null)}>
          <form onSubmit={saveItem} onClick={(e) => e.stopPropagation()} className="card max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto">
            <h2 className="text-xl font-bold">{editing.id ? "Editar producto" : "Nuevo producto"}</h2>
            <div>
              <label className="label">Nombre</label>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Descripción</label>
              <textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Precio ({currency})</label>
                <input required type="number" min="0" step="0.01" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value as unknown as number })} className="input" />
              </div>
              <div>
                <label className="label">Categoría</label>
                <select value={editing.category_id ?? ""} onChange={(e) => setEditing({ ...editing, category_id: e.target.value || null })} className="input">
                  <option value="">Sin categoría</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Foto</label>
              <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
              {editing.image_url && !file && (
                <button type="button" onClick={() => setEditing({ ...editing, image_url: null })} className="ml-2 text-xs text-red-600">Quitar foto actual</button>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={editing.available} onChange={(e) => setEditing({ ...editing, available: e.target.checked })} />
              Disponible
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancelar</button>
              <button disabled={saving} className="btn-primary">{saving ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
