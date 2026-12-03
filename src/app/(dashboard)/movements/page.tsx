"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Movement = { id: string; type: "income" | "expense" | "sale" | "purchase"; category: string; description: string; amount: number; payment_method: string; created_at: string };
type ProductOption = { id: string; name: string };

export default function MovementsPage() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [form, setForm] = useState({ type: "expense" as "income" | "expense" | "purchase", category: "Operativo", description: "", amount: 0, payment_method: "cash" as "cash" | "transfer" | "card" });
  const [error, setError] = useState("");
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);

  async function load() {
    const supabase = createClient();
    if (!supabase) return;
    const [movementData, productData] = await Promise.all([
      supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("products").select("id, name").order("name"),
    ]);
    setMovements(movementData.data || []);
    setProducts(productData.data || []);
  }

  useEffect(() => { load(); }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const supabase = createClient();
    if (!supabase) return;
    const user = await supabase.auth.getUser();
    if (!user.data.user) return;
    const { error: insertError } = await supabase.from("transactions").insert({
      ...form,
      amount: Number(form.amount),
      user_id: user.data.user.id,
    });
    if (insertError) setError(insertError.message);
    else {
      if (form.type === "purchase" && productId) {
        await supabase.rpc("restock_product", { p_product_id: productId, p_quantity: Number(quantity) });
      }
      setForm({ type: "expense", category: "Operativo", description: "", amount: 0, payment_method: "cash" });
      load();
    }
  }

  return (
    <div>
      <div className="mb-6"><p className="text-sm text-slate-500">Caja y cuentas</p><h1 className="mt-1 text-3xl font-semibold">Movimientos</h1></div>
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <form onSubmit={add} className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-5 font-semibold">Registrar movimiento</h2>
          <label className="mb-3 block text-sm font-medium">Tipo<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "income" | "expense" | "purchase" })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3"><option value="income">Ingreso</option><option value="expense">Egreso</option><option value="purchase">Compra / reposición</option></select></label>
          <label className="mb-3 block text-sm font-medium">Categoría<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="mb-3 block text-sm font-medium">Descripción<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          {form.type === "purchase" && (
            <>
              <label className="mb-3 block text-sm font-medium">Producto a reponer
                <select value={productId} onChange={(e) => setProductId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3">
                  <option value="">Seleccionar producto</option>
                  {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              </label>
              <label className="mb-3 block text-sm font-medium">Cantidad a ingresar<input type="number" min="1" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
            </>
          )}
          <label className="mb-3 block text-sm font-medium">Monto<input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="mb-5 block text-sm font-medium">Método de pago<select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value as "cash" | "transfer" | "card" })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3"><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="card">Tarjeta</option></select></label>
          {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
          <button className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white"><Plus size={17} /> Registrar</button>
        </form>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Movimiento</th><th className="px-4 py-3">Método</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3 text-right">Monto</th></tr></thead>
            <tbody>{movements.map((movement) => {
              const outgoing = movement.type === "expense" || movement.type === "purchase";
              return <tr key={movement.id} className="border-t border-slate-100"><td className="px-4 py-4"><div className="flex items-center gap-3"><div className={`rounded-lg p-2 ${outgoing ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}>{outgoing ? <ArrowUpRight size={17} /> : <ArrowDownLeft size={17} />}</div><div><p className="font-medium">{movement.category}</p><p className="text-xs text-slate-400">{movement.description || movement.type}</p></div></div></td><td className="px-4 py-4 capitalize">{movement.payment_method}</td><td className="px-4 py-4 text-slate-500">{new Date(movement.created_at).toLocaleDateString("es-DO")}</td><td className={`px-4 py-4 text-right font-semibold ${outgoing ? "text-red-600" : "text-emerald-700"}`}>{outgoing ? "-" : "+"}${Number(movement.amount).toFixed(2)}</td></tr>;
            })}</tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
