"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Movement = { id: string; type: string; category: string; description: string; amount: number; payment_method: string; created_at: string };

export default function ReportsPage() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [type, setType] = useState("all");

  async function load() {
    const supabase = createClient();
    if (!supabase) return;
    let query = supabase.from("transactions").select("*").order("created_at", { ascending: false });
    if (start) query = query.gte("created_at", `${start}T00:00:00`);
    if (end) query = query.lte("created_at", `${end}T23:59:59`);
    if (type !== "all") query = query.eq("type", type);
    const { data } = await query;
    setMovements(data || []);
  }

  useEffect(() => { load(); }, [start, end, type]);

  function exportCSV() {
    const header = ["Fecha", "Tipo", "Categoria", "Descripcion", "Metodo", "Monto"];
    const rows = movements.map((row) => [
      new Date(row.created_at).toLocaleString("es-DO"),
      row.type,
      row.category,
      row.description,
      row.payment_method,
      Number(row.amount).toFixed(2),
    ]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "reportes-hw-soluciones.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between"><div><p className="text-sm text-slate-500">Historial contable</p><h1 className="mt-1 text-3xl font-semibold">Reportes</h1></div><button onClick={exportCSV} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold"><Download size={16} /> Exportar CSV</button></div>
      <div className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <label className="text-sm font-medium">Desde<input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
        <label className="text-sm font-medium">Hasta<input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
        <label className="text-sm font-medium">Tipo<select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3"><option value="all">Todos</option><option value="income">Ingreso</option><option value="expense">Egreso</option><option value="sale">Venta</option><option value="purchase">Compra</option></select></label>
      </div>
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Categoría</th><th className="px-4 py-3">Descripción</th><th className="px-4 py-3">Método</th><th className="px-4 py-3 text-right">Monto</th></tr></thead>
          <tbody>{movements.map((movement) => <tr key={movement.id} className="border-t border-slate-100"><td className="px-4 py-4 text-slate-500">{new Date(movement.created_at).toLocaleString("es-DO")}</td><td className="px-4 py-4 capitalize">{movement.type}</td><td className="px-4 py-4">{movement.category}</td><td className="px-4 py-4">{movement.description}</td><td className="px-4 py-4 capitalize">{movement.payment_method}</td><td className="px-4 py-4 text-right font-semibold">${Number(movement.amount).toFixed(2)}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}
