import { useEffect, useRef } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  ClerkProvider,
  SignIn,
  SignUp,
  Show,
  useClerk,
  useAuth,
} from "@clerk/react";
import { shadcn } from "@clerk/themes";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import MealsPage from "@/pages/meals";
import MealFormPage from "@/pages/meal-form";
import PlanPage from "@/pages/plan";
import ShoppingPage from "@/pages/shopping";
import SettingsPage from "@/pages/settings";
import SharePage from "@/pages/share";
import LandingPage from "@/pages/landing";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL as string | undefined;
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") || null;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

function getAuthRedirect(): string {
  if (typeof window === "undefined") return basePath || "/";
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get("redirect");
  if (redirect && redirect.startsWith(basePath || "/")) return redirect;
  return basePath || "/";
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(15, 70%, 50%)",
    colorForeground: "hsl(20, 10%, 20%)",
    colorMutedForeground: "hsl(20, 8%, 45%)",
    colorDanger: "hsl(0, 70%, 50%)",
    colorBackground: "hsl(40, 33%, 98%)",
    colorInput: "hsl(40, 33%, 96%)",
    colorInputForeground: "hsl(20, 10%, 20%)",
    colorNeutral: "hsl(20, 8%, 75%)",
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-lg",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "font-serif text-foreground",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    formFieldLabel: "text-foreground",
    footerActionLink: "text-primary hover:text-primary/80",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    identityPreviewEditButton: "text-primary",
    formFieldSuccessText: "text-foreground",
    alertText: "text-foreground",
    logoBox: "h-12 mb-2",
    logoImage: "h-12 w-12",
    socialButtonsBlockButton: "border-input hover:bg-muted",
    formButtonPrimary: "bg-primary hover:bg-primary/90 text-primary-foreground",
    formFieldInput: "border-input bg-input text-foreground",
    footerAction: "text-muted-foreground",
    dividerLine: "bg-border",
    alert: "border-input",
    otpCodeFieldInput: "border-input bg-input text-foreground",
    formFieldRow: "",
    main: "",
  },
};

function SignInPage() {
  const redirect = getAuthRedirect();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up?redirect=${encodeURIComponent(stripBase(redirect))}`}
        forceRedirectUrl={redirect}
      />
    </div>
  );
}

function SignUpPage() {
  const redirect = getAuthRedirect();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in?redirect=${encodeURIComponent(stripBase(redirect))}`}
        forceRedirectUrl={redirect}
      />
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <MealsPage />
        </Layout>
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Show when="signed-in">
        <Layout>{children}</Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ShareRoute({ params }: { params: { code: string } }) {
  const next = `${basePath}/share/${params.code}`;
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <SharePage code={params.code} />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to={`/sign-in?redirect=${encodeURIComponent(next)}`} />
      </Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function ClerkApiSync() {
  const { getToken } = useAuth();

  useEffect(() => {
    if (apiUrl) {
      setBaseUrl(apiUrl);
      setAuthTokenGetter(() => getToken());
    }
    return () => {
      setBaseUrl(null);
      setAuthTokenGetter(null);
    };
  }, [getToken]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey!}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back",
            subtitle: "Sign in to your meal collection",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            subtitle: "Start building your meal plan",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkApiSync />
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/meals/new">
              <ProtectedRoute><MealFormPage /></ProtectedRoute>
            </Route>
            <Route path="/meals/:id/edit">
              <ProtectedRoute><MealFormPage /></ProtectedRoute>
            </Route>
            <Route path="/plan">
              <ProtectedRoute><PlanPage /></ProtectedRoute>
            </Route>
            <Route path="/shopping">
              <ProtectedRoute><ShoppingPage /></ProtectedRoute>
            </Route>
            <Route path="/settings">
              <ProtectedRoute><SettingsPage /></ProtectedRoute>
            </Route>
            <Route path="/share/:code">
              {(params) => <ShareRoute params={params as { code: string }} />}
            </Route>
            <Route component={NotFound} />
          </Switch>
          <Toaster />
          <SonnerToaster position="top-center" richColors />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
