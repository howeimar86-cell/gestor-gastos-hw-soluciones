"use client";

import { useEffect, useState } from "react";
import { Minus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  purchase_price: number;
  sale_price: number;
  stock: number;
  min_stock: number;
};

const emptyProduct = { sku: "", name: "", category: "Laptops", purchase_price: 0, sale_price: 0, stock: 0, min_stock: 0 };

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyProduct);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase.from("products").select("*").order("name");
    setProducts(data || []);
  }

  useEffect(() => { load(); }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const supabase = createClient();
    if (!supabase) return;
    const payload = { ...form, purchase_price: Number(form.purchase_price), sale_price: Number(form.sale_price), stock: Number(form.stock), min_stock: Number(form.min_stock) };
    const result = editing
      ? await supabase.from("products").update(payload).eq("id", editing)
      : await supabase.from("products").insert(payload);
    if (result.error) setError(result.error.message);
    else {
      setForm(emptyProduct);
      setEditing(null);
      load();
    }
  }

  async function remove(id: string) {
    const supabase = createClient();
    const confirmed = window.confirm("¿Eliminar este producto?");
    if (!confirmed || !supabase) return;
    const { error: removeError } = await supabase.from("products").delete().eq("id", id);
    if (removeError) setError(removeError.message);
    else load();
  }

  function edit(product: Product) {
    setEditing(product.id);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      purchase_price: product.purchase_price,
      sale_price: product.sale_price,
      stock: product.stock,
      min_stock: product.min_stock,
    });
  }

  const visible = products.filter((product) =>
    `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div><p className="text-sm text-slate-500">Catálogo</p><h1 className="mt-1 text-3xl font-semibold">Inventario</h1></div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-3 border-b border-slate-200 p-4">
            <Search size={18} className="text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por SKU, nombre o categoría" className="h-9 w-full outline-none" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="px-4 py-3">Producto</th><th className="px-4 py-3">Precio</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3"></th></tr>
              </thead>
              <tbody>
                {visible.map((product) => (
                  <tr key={product.id} className="border-t border-slate-100">
                    <td className="px-4 py-4"><p className="font-medium">{product.name}</p><p className="text-xs text-slate-400">{product.sku} · {product.category}</p></td>
                    <td className="px-4 py-4">${Number(product.sale_price).toFixed(2)}</td>
                    <td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${product.stock <= product.min_stock ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{product.stock} uds.</span></td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => edit(product)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button>
                        <button onClick={() => remove(product.id)} className="rounded-lg p-2 text-red-500 hover:bg-red-50"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <form onSubmit={save} className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-5 font-semibold">{editing ? "Editar producto" : "Nuevo producto"}</h2>
          {[
            ["sku", "SKU"], ["name", "Nombre"], ["category", "Categoría"], ["purchase_price", "Precio de compra"],
            ["sale_price", "Precio de venta"], ["stock", "Stock actual"], ["min_stock", "Stock mínimo"],
          ].map(([key, label]) => (
            <label key={key} className="mb-3 block text-sm font-medium">
              {label}
              {key === "category" ? (
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3">
                  <option>Laptops</option><option>Periféricos</option><option>Componentes</option><option>Redes</option><option>Accesorios</option>
                </select>
              ) : (
                <input type={["purchase_price", "sale_price", "stock", "min_stock"].includes(key) ? "number" : "text"} required value={String(form[key as keyof typeof form])} onChange={(e) => setForm({ ...form, [key]: ["purchase_price", "sale_price", "stock", "min_stock"].includes(key) ? Number(e.target.value) : e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3" />
              )}
            </label>
          ))}
          {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white">
              {editing ? <Pencil size={16} /> : <Plus size={16} />} {editing ? "Actualizar" : "Agregar"}
            </button>
            {editing && <button type="button" onClick={() => { setEditing(null); setForm(emptyProduct); }} className="h-10 rounded-lg border border-slate-200 px-3"><Minus size={16} /></button>}
          </div>
        </form>
      </div>
    </div>
  );
}
