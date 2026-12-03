"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Boxes,
  ChevronLeft,
  LogOut,
  ReceiptText,
  ShoppingCart,
  Users,
  WalletCards,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  { href: "/dashboard", label: "Resumen", icon: BarChart3 },
  { href: "/pos", label: "Caja / POS", icon: ShoppingCart },
  { href: "/inventory", label: "Inventario", icon: Boxes },
  { href: "/movements", label: "Movimientos", icon: ReceiptText },
  { href: "/reports", label: "Reportes", icon: WalletCards },
  { href: "/users", label: "Usuarios", icon: Users, adminOnly: true },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<"admin" | "vendedor">("vendedor");
  const [name, setName] = useState("Usuario");

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      setName("Modo sin configurar");
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      supabase.from("profiles").select("full_name, role").eq("id", data.user.id).single().then(({ data: profile }) => {
        if (profile) {
          setName(profile.full_name || data.user.email || "Usuario");
          setRole(profile.role);
        }
      });
    });
  }, [router]);

  async function logout() {
    const supabase = createClient();
    await supabase?.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-slate-100 lg:flex">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-slate-950 px-4 py-6 text-slate-300 lg:flex">
        <Link href="/dashboard" className="mb-8 px-3 text-lg font-bold text-white">
          HW <span className="text-emerald-400">Soluciones</span>
        </Link>
        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            if (item.adminOnly && role !== "admin") return null;
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active ? "bg-emerald-500 text-slate-950" : "hover:bg-slate-900 hover:text-white"}`}>
                <Icon size={19} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 pt-4">
          <div className="mb-3 px-3">
            <p className="truncate text-sm font-semibold text-white">{name}</p>
            <p className="text-xs capitalize text-slate-500">{role}</p>
          </div>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-slate-900 hover:text-white">
            <LogOut size={19} /> Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:ml-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <ChevronLeft size={16} />
            <span className="font-medium text-slate-900">{navigation.find((item) => item.href === pathname)?.label || "Sistema"}</span>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-slate-500 lg:hidden"><LogOut size={19} /></button>
        </header>
        <div className="p-4 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
