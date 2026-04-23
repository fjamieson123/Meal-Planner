import React from "react";
import { Link, useLocation } from "wouter";
import { Utensils, CalendarDays, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    {
      href: "/",
      label: "Meals",
      icon: Utensils,
      isActive: location === "/" || location.startsWith("/meals"),
    },
    {
      href: "/plan",
      label: "Plan",
      icon: CalendarDays,
      isActive: location === "/plan",
    },
    {
      href: "/shopping",
      label: "Shopping",
      icon: ShoppingBag,
      isActive: location === "/shopping",
    },
  ];

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <main className="flex-1 w-full max-w-md mx-auto pb-20 sm:pb-0 sm:pt-4 sm:px-4 relative">
        {/* Mobile content wrapper with max-width for better display on large screens while retaining mobile-first feel */}
        <div className="bg-background sm:bg-card sm:border sm:rounded-2xl sm:shadow-sm sm:overflow-hidden min-h-[100dvh] sm:min-h-[85vh] relative pb-24 sm:pb-0">
          {children}
        </div>
      </main>

      {/* Bottom Navigation for Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-xl border-t sm:hidden pb-safe">
        <div className="flex items-center justify-around h-16 px-4">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                  item.isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center w-10 h-8 rounded-full transition-colors",
                    item.isActive ? "bg-primary/10" : "bg-transparent"
                  )}
                >
                  <item.icon
                    className={cn(
                      "w-5 h-5 transition-transform",
                      item.isActive ? "scale-110" : "scale-100"
                    )}
                  />
                </div>
                <span className="text-[10px] font-medium">{item.label}</span>
              </div>
            </Link>
          ))}
        </div>
      </nav>
      
      {/* Safe area spacing for iOS bottom bar */}
      <div className="h-safe sm:hidden bg-card/80 backdrop-blur-xl fixed bottom-0 left-0 right-0 z-40 w-full" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}></div>
    </div>
  );
}