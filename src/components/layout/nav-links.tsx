"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  FileText,
  LayoutDashboard,
  Layers,
  PlusCircle,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  opportunities: Briefcase,
  applications: FileText,
  work: Layers,
  earnings: Wallet,
  profile: User,
  applicants: Users,
  create: PlusCircle,
  analytics: BarChart3,
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  exact?: boolean;
}

export function NavLinks({ items, orientation }: { items: NavItem[]; orientation: "vertical" | "horizontal" }) {
  const pathname = usePathname();

  return (
    <nav className={cn(orientation === "vertical" ? "flex flex-col gap-1" : "flex gap-2 overflow-x-auto pb-1")}>
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard;
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors",
              orientation === "vertical" ? "px-3.5 py-2.5" : "px-3 py-2",
              active ? "bg-brand/15 text-brand ring-1 ring-brand/25" : "text-muted hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
