import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { UtensilsCrossed, CalendarDays, ShoppingBag } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="px-6 py-4 flex items-center justify-between max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center">
            <UtensilsCrossed className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-serif text-xl font-bold text-primary">MealDecider</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="ghost" className="text-foreground">Sign in</Button>
          </Link>
          <Link href="/sign-up">
            <Button className="rounded-full">Get started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-2xl text-center space-y-8">
          <h1 className="font-serif text-5xl sm:text-6xl font-bold text-foreground leading-tight">
            Stop wondering<br />
            <span className="text-primary">"what's for dinner?"</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-lg mx-auto">
            Build your personal recipe collection, generate weekly meal plans that smartly
            use leftovers, and turn the plan into a shopping list — all on your phone.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl mx-auto pt-4">
            <Feature icon={<UtensilsCrossed className="h-5 w-5" />} title="Your meals" desc="Save recipes by hand or paste a URL." />
            <Feature icon={<CalendarDays className="h-5 w-5" />} title="Smart plan" desc="Leftover dinners fill lunch slots." />
            <Feature icon={<ShoppingBag className="h-5 w-5" />} title="Shop list" desc="Auto-built and persistent checks." />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <Link href="/sign-up">
              <Button size="lg" className="rounded-full px-8 py-6 text-base shadow-md">
                Create your account
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button size="lg" variant="outline" className="rounded-full px-8 py-6 text-base">
                I already have one
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <footer className="text-center py-6 text-sm text-muted-foreground">
        Your recipes are private to your account.
      </footer>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="bg-card border rounded-2xl p-4 text-left space-y-1">
      <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
        {icon}
      </div>
      <div className="font-semibold text-foreground pt-1">{title}</div>
      <div className="text-xs text-muted-foreground leading-snug">{desc}</div>
    </div>
  );
}
