"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Profile = { id: string; full_name: string; email: string; role: "admin" | "vendedor"; active: boolean };

export default function UsersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error: loadError } = await supabase.from("profiles").select("id, full_name, email, role, active").order("full_name");
    if (loadError) setError(loadError.message);
    else setProfiles(data || []);
  }

  useEffect(() => { load(); }, []);

  async function update(id: string, field: "role" | "active", value: "admin" | "vendedor" | boolean) {
    const supabase = createClient();
    if (!supabase) return;
    const { error: updateError } = await supabase.from("profiles").update({ [field]: value }).eq("id", id);
    if (updateError) setError(updateError.message);
    else load();
  }

  return (
    <div>
      <div className="mb-6"><p className="text-sm text-slate-500">Control de acceso</p><h1 className="mt-1 text-3xl font-semibold">Usuarios y vendedores</h1></div>
      {error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Correo</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Estado</th></tr></thead>
          <tbody>{profiles.map((profile) => <tr key={profile.id} className="border-t border-slate-100"><td className="px-4 py-4 font-medium">{profile.full_name || "Sin nombre"}</td><td className="px-4 py-4 text-slate-500">{profile.email}</td><td className="px-4 py-4"><select value={profile.role} onChange={(e) => update(profile.id, "role", e.target.value as "admin" | "vendedor")} className="h-9 rounded-lg border border-slate-200 px-2"><option value="admin">Administrador</option><option value="vendedor">Vendedor</option></select></td><td className="px-4 py-4"><button onClick={() => update(profile.id, "active", !profile.active)} className={`rounded-full px-3 py-1 text-xs font-semibold ${profile.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{profile.active ? "Activo" : "Inactivo"}</button></td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}
