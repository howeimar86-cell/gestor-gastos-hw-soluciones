"use client";

import { useEffect, useState } from "react";
import { Minus, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product = { id: string; sku: string; name: string; sale_price: number; stock: number };
type CartItem = Product & { quantity: number };

export default function POSPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState<"cash" | "transfer" | "card">("cash");
  const [registerId, setRegisterId] = useState("");
  const [message, setMessage] = useState("");
  const [opening, setOpening] = useState("0");
  const [closing, setClosing] = useState("0");

  async function load() {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase.from("products").select("id, sku, name, sale_price, stock").gt("stock", 0).order("name");
    setProducts(data || []);
  }

  useEffect(() => { load(); }, []);

  function add(product: Product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return existing.quantity >= product.stock ? current : current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...current, { ...product, quantity: 1 }];
    });
  }

  function changeQuantity(id: string, change: number) {
    setCart((current) => current.flatMap((item) => {
      if (item.id !== id) return [item];
      const quantity = item.quantity + change;
      if (quantity <= 0) return [];
      if (quantity > item.stock) return [item];
      return [{ ...item, quantity }];
    }));
  }

  async function openRegister() {
    const supabase = createClient();
    if (!supabase) return;
    const user = await supabase.auth.getUser();
    if (!user.data.user) return;
    const { data, error } = await supabase.from("cash_registers").insert({
      opened_by: user.data.user.id,
      opening_balance: Number(opening),
      status: "open",
    }).select("id").single();
    if (error) setMessage(error.message);
    else setRegisterId(data.id);
  }

  async function checkout() {
    if (!cart.length) return;
    const supabase = createClient();
    if (!supabase) return;
    if (!registerId) {
      setMessage("Abre una caja antes de registrar la venta.");
      return;
    }

    const items = cart.map((item) => ({ product_id: item.id, quantity: item.quantity }));
    const { error } = await supabase.rpc("process_sale", {
      p_items: items,
      p_payment_method: payment,
      p_cash_register_id: registerId,
    });
    if (error) setMessage(error.message);
    else {
      setMessage("Venta registrada correctamente.");
      setCart([]);
      load();
    }
  }

  async function closeRegister() {
    if (!registerId) {
      setMessage("No hay una caja abierta.");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("cash_registers").update({
      status: "closed",
      closing_balance: Number(closing),
      closed_at: new Date().toISOString(),
    }).eq("id", registerId);
    if (error) setMessage(error.message);
    else {
      setMessage("Caja cerrada correctamente.");
      setRegisterId("");
    }
  }

  const total = cart.reduce((sum, item) => sum + Number(item.sale_price) * item.quantity, 0);
  const visible = products.filter((product) => `${product.sku} ${product.name}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-slate-500">Ventas rápidas</p><h1 className="mt-1 text-3xl font-semibold">Caja / POS</h1></div>
        <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-2">
          <label className="text-xs text-slate-500">Saldo inicial<input type="number" value={opening} onChange={(e) => setOpening(e.target.value)} className="block h-9 w-28 rounded-lg border border-slate-200 px-2 text-slate-900" /></label>
          <button onClick={openRegister} className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white">{registerId ? "Caja abierta" : "Abrir caja"}</button>
          {registerId && <><label className="text-xs text-slate-500">Saldo contado<input type="number" value={closing} onChange={(e) => setClosing(e.target.value)} className="block h-9 w-28 rounded-lg border border-slate-200 px-2 text-slate-900" /></label><button onClick={closeRegister} className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold">Cerrar caja</button></>}
        </div>
      </div>
      {message && <p className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-700">{message}</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section>
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4">
            <Search size={18} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar producto o SKU" className="h-12 w-full outline-none" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {visible.map((product) => (
              <button key={product.id} onClick={() => add(product)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-300 hover:shadow-md">
                <div className="mb-8 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100"><ShoppingBag size={18} /></div>
                <p className="truncate font-semibold">{product.name}</p>
                <div className="mt-2 flex items-center justify-between"><span className="text-sm text-slate-500">{product.sku}</span><span className="font-semibold text-emerald-700">${Number(product.sale_price).toFixed(2)}</span></div>
              </button>
            ))}
          </div>
        </section>
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-5 font-semibold">Orden actual</h2>
          <div className="min-h-40 space-y-3">
            {cart.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.name}</p><p className="text-xs text-slate-400">${Number(item.sale_price).toFixed(2)}</p></div>
                <div className="flex items-center gap-1">
                  <button onClick={() => changeQuantity(item.id, -1)} className="rounded-lg border border-slate-200 p-1"><Minus size={14} /></button>
                  <span className="w-7 text-center text-sm">{item.quantity}</span>
                  <button onClick={() => changeQuantity(item.id, 1)} className="rounded-lg border border-slate-200 p-1"><Plus size={14} /></button>
                </div>
                <button onClick={() => setCart((current) => current.filter((row) => row.id !== item.id))} className="text-red-500"><Trash2 size={15} /></button>
              </div>
            ))}
            {!cart.length && <p className="py-12 text-center text-sm text-slate-400">El carrito está vacío</p>}
          </div>
          <label className="mt-4 block text-sm font-medium">Método de pago
            <select value={payment} onChange={(e) => setPayment(e.target.value as "cash" | "transfer" | "card")} className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3">
              <option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="card">Tarjeta</option>
            </select>
          </label>
          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-5">
            <span className="text-sm text-slate-500">Total</span><span className="text-2xl font-semibold">${total.toFixed(2)}</span>
          </div>
          <button onClick={checkout} disabled={!cart.length} className="mt-5 h-12 w-full rounded-xl bg-emerald-600 font-semibold text-white disabled:opacity-50">Cobrar venta</button>
        </aside>
      </div>
    </div>
  );
}
