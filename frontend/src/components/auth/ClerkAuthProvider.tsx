import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { dark } from "@clerk/ui/themes";

interface ClerkConfig {
  enabled: boolean;
  publishable_key: string;
  proxy_url: string;
}

// Brand Clerk once: it styles sign-in, sign-up and the user menu (dark app → dark theme).
const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#10B981",
    colorPrimaryForeground: "#022C22",
    colorBackground: "#131C27",
    colorForeground: "#F1F5F9",
    colorInput: "#0B1118",
    colorInputForeground: "#F1F5F9",
    colorBorder: "#1E293B",
    borderRadius: "0.75rem",
    fontFamily: "'Plus Jakarta Sans Variable', sans-serif",
  },
  captcha: { theme: "dark" as const },
};

// Starts Clerk from the backend's runtime config, so deploy's live keys need no rebuild.
// Must render inside <BrowserRouter> so Clerk navigates without reloading.
export default function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  // Retries while the backend restarts: Clerk components crash without <ClerkProvider>.
  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await (await fetch("/api/clerk/config")).json();
        if (cfg.enabled) return cancelled || setConfig(cfg);
      } catch {
        // backend not up yet — retry below
      }
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable)
    return (
      <p style={{ padding: 24 }}>Sign-in is unavailable right now. Refresh the page to try again.</p>
    );
  if (!config) return null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/onboarding"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
