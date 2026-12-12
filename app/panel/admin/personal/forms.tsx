"use client";
import { useActionState, useTransition } from "react";
import { createStaff, deleteStaff, resetPassword, updateRestaurant } from "./actions";

export function StaffForm() {
  const [state, action, pending] = useActionState(createStaff, null);
  return (
    <form action={action} className="mt-3 space-y-3" key={state?.ok}>
      <div><label className="label">Nombre</label><input name="name" required className="input" /></div>
      <div><label className="label">Correo</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Contraseña</label><input name="password" type="text" required minLength={6} className="input" /></div>
      <div>
        <label className="label">Rol</label>
        <select name="role" className="input" defaultValue="waiter">
          <option value="waiter">Mesero</option>
          <option value="kitchen">Cocina</option>
          <option value="owner">Administrador</option>
        </select>
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Creando…" : "Crear usuario"}</button>
    </form>
  );
}

export function StaffRow({ userId, name, email, role, isMe }: { userId: string; name: string; email: string; role: string; isMe: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div>
        <p className="font-semibold">{name || email} {isMe && <span className="text-xs text-slate-400">(tú)</span>}</p>
        <p className="text-sm text-slate-500">{email} · {role}</p>
      </div>
      {!isMe && (
        <div className="flex gap-3 text-sm font-semibold">
          <button disabled={pending} className="text-slate-600" onClick={() => {
            const p = prompt(`Nueva contraseña para ${email}`);
            if (p) start(async () => { const r = await resetPassword(userId, p); alert(r?.error ?? r?.ok); });
          }}>Cambiar contraseña</button>
          <button disabled={pending} className="text-red-600" onClick={() => {
            if (confirm(`¿Eliminar a ${email}?`)) start(() => deleteStaff(userId));
          }}>Eliminar</button>
        </div>
      )}
    </div>
  );
}

export function RestaurantForm({ name, phone, address }: { name: string; phone: string; address: string }) {
  const [state, action, pending] = useActionState(updateRestaurant, null);
  return (
    <form action={action} className="mt-3 space-y-3">
      <div><label className="label">Nombre</label><input name="name" defaultValue={name} className="input" /></div>
      <div><label className="label">Teléfono</label><input name="phone" defaultValue={phone} className="input" /></div>
      <div><label className="label">Dirección</label><input name="address" defaultValue={address} className="input" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      <button disabled={pending} className="btn-primary">Guardar</button>
    </form>
  );
}
