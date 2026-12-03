"use client";

import { useEffect, useState } from "react";
import { Boxes, CircleDollarSign, TrendingDown, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Summary = { income: number; expense: number; inventory: number; lowStock: number };

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary>({ income: 0, expense: 0, inventory: 0, lowStock: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const [transactions, products] = await Promise.all([
        supabase.from("transactions").select("type, amount"),
        supabase.from("products").select("purchase_price, sale_price, stock, min_stock"),
      ]);
      const txRows = transactions.data || [];
      const productRows = products.data || [];
      setSummary({
        income: txRows.filter((row) => row.type !== "expense").reduce((sum, row) => sum + Number(row.amount), 0),
        expense: txRows.filter((row) => row.type === "expense").reduce((sum, row) => sum + Number(row.amount), 0),
        inventory: productRows.reduce((sum, row) => sum + Number(row.purchase_price) * row.stock, 0),
        lowStock: productRows.filter((row) => row.stock <= row.min_stock).length,
      });
      setLoading(false);
    }
    load();
  }, []);

  const cards = [
    { title: "Ingresos", value: summary.income, icon: TrendingUp, color: "text-emerald-700 bg-emerald-50" },
    { title: "Egresos", value: summary.expense, icon: TrendingDown, color: "text-red-700 bg-red-50" },
    { title: "Balance neto", value: summary.income - summary.expense, icon: CircleDollarSign, color: "text-blue-700 bg-blue-50" },
    { title: "Valor inventario", value: summary.inventory, icon: Boxes, color: "text-violet-700 bg-violet-50" },
  ];

  return (
    <div>
      <div className="mb-8">
        <p className="text-sm text-slate-500">Resumen general</p>
        <h1 className="mt-1 text-3xl font-semibold">Dashboard financiero</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}><Icon size={21} /></div>
              <p className="text-sm text-slate-500">{card.title}</p>
              <p className="mt-1 text-2xl font-semibold">${loading ? "..." : card.value.toLocaleString("es-DO", { minimumFractionDigits: 2 })}</p>
            </article>
          );
        })}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">Actividad reciente</h2>
          <div className="mt-8 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
            Los movimientos aparecerán al registrar ventas o gastos.
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">Alertas de stock</h2>
          <div className="mt-5 rounded-xl bg-amber-50 p-4">
            <p className="text-3xl font-semibold text-amber-700">{loading ? "..." : summary.lowStock}</p>
            <p className="mt-1 text-sm text-amber-800">productos requieren reposición</p>
          </div>
        </section>
      </div>
    </div>
  );
}
