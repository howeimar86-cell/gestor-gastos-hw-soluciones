"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    if (!supabase) {
      setError("Configura las variables de Supabase antes de iniciar sesión.");
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-950">
      <div className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-2xl lg:grid-cols-[1.05fr_.95fr]">
        <section className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
          <div className="text-xl font-bold">HW <span className="text-emerald-400">Soluciones</span></div>
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-emerald-400">Sistema empresarial</p>
            <h1 className="max-w-md text-5xl font-semibold leading-tight">Control total de tu operación.</h1>
            <p className="mt-6 max-w-md text-lg text-slate-300">Ventas, inventario, caja y contabilidad en una sola plataforma.</p>
          </div>
          <p className="text-sm text-slate-500">Hardware · Tecnología · Servicio</p>
        </section>

        <section className="flex items-center justify-center p-8 sm:p-12">
          <form onSubmit={submit} className="w-full max-w-sm">
            <div className="mb-10">
              <p className="text-sm font-medium text-emerald-700">Bienvenido</p>
              <h2 className="mt-2 text-3xl font-semibold">Iniciar sesión</h2>
            </div>
            <label className="mb-2 block text-sm font-medium">Correo electrónico</label>
            <div className="mb-5 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-emerald-500">
              <Mail size={18} className="text-slate-400" />
              <input className="h-12 w-full bg-transparent px-3 outline-none" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <label className="mb-2 block text-sm font-medium">Contraseña</label>
            <div className="mb-6 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-emerald-500">
              <LockKeyhole size={18} className="text-slate-400" />
              <input className="h-12 w-full bg-transparent px-3 outline-none" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60">
              {loading ? "Ingresando..." : "Ingresar"} <ArrowRight size={18} />
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
