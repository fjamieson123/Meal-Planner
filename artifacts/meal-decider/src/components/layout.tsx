import React from "react";
import { Link, useLocation } from "wouter";
import { Utensils, CalendarDays, ShoppingBag, Settings, LogOut } from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();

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
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
      isActive: location === "/settings",
    },
  ];

  const initials = (user?.firstName?.[0] || user?.username?.[0] || user?.emailAddresses?.[0]?.emailAddress?.[0] || "U").toUpperCase();

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <main className="flex-1 w-full max-w-md mx-auto pb-20 sm:pt-4 sm:px-4 relative">
        <div className="bg-background sm:bg-card sm:border sm:rounded-2xl sm:shadow-sm sm:overflow-hidden min-h-[100dvh] sm:min-h-[85vh] relative pb-24 sm:pb-0">
          {children}
        </div>

        {/* Account button — top right floater on mobile, inline on sm+ */}
        <div className="fixed top-3 right-3 sm:absolute sm:top-6 sm:right-6 z-30">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-full bg-card/80 backdrop-blur-md shadow-sm"
              >
                <span className="text-sm font-semibold text-primary">{initials}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="text-sm font-medium text-foreground truncate">
                  {user?.firstName || user?.username || "Signed in"}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {user?.emailAddresses?.[0]?.emailAddress}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive cursor-pointer"
                onClick={() => signOut({ redirectUrl: import.meta.env.BASE_URL })}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-xl border-t pb-safe">
        <div className="flex items-center justify-around h-16 px-2">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                  item.isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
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

      <div
        className="h-safe bg-card/80 backdrop-blur-xl fixed bottom-0 left-0 right-0 z-40 w-full"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      ></div>
    </div>
  );
}
