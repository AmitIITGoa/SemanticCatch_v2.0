"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandMark, TopLoadingBar } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import styles from "./page.module.css";

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.74 3.27-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76c-.98.66-2.24 1.06-3.72 1.06-2.87 0-5.3-1.94-6.17-4.54H2.15v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.83 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.34-2.1V7.06H2.15A11 11 0 0 0 1 12c0 1.77.42 3.44 1.15 4.94l3.68-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.17-3.17A10.63 10.63 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.83 9.9C6.7 7.3 9.13 5.36 12 5.36Z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const router = useRouter();
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMethod, setLoadingMethod] = useState<"google" | "password" | null>(
    null
  );

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
  }, [router]);

  async function handleGoogleSignIn() {
    setLoading(true);
    setLoadingMethod("google");
    setMessage("");
    setIsError(false);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });

    if (error) {
      setLoading(false);
      setLoadingMethod(null);
      setMessage(error.message);
      setIsError(true);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setLoadingMethod("password");
    setMessage("");
    setIsError(false);

    const result = isSignup
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      setLoading(false);
      setMessage(result.error.message);
      setIsError(true);
      return;
    }

    if (isSignup && !result.data.session) {
      setLoading(false);
      setMessage("Check your inbox to confirm your email, then sign in.");
      return;
    }

    router.push("/");
  }

  function changeMode(signup: boolean) {
    setIsSignup(signup);
    setMessage("");
    setIsError(false);
  }

  return (
    <main className={styles.page}>
      <TopLoadingBar active={loading} />
      <section className={styles.showcase} aria-label="SemanticCache benefits">
        <div className={styles.showcaseInner}>
          <div className={styles.brand}>
            <BrandMark size="md" />
            <span>SemanticCache</span>
          </div>

          <div className={styles.pitch}>
            <span className={styles.eyebrow}>
              <Sparkles aria-hidden="true" />
              Cost-efficient AI chat, built for scale
            </span>
            <h1>Spend fewer tokens. Keep every answer fast.</h1>
            <p>
              SemanticCache understands meaning—not just exact words. It reuses
              or adapts relevant responses before calling the model, reducing
              token cost and latency without changing the chat experience.
            </p>
            <ul className={styles.features} aria-label="Core capabilities">
              <li>Semantic matching</li>
              <li>Smart model routing</li>
              <li>Real-time savings</li>
            </ul>
          </div>

          <div className={styles.showcaseFooter}>
            <div className={styles.trust}>
              <ShieldCheck aria-hidden="true" />
              <span>Your chat history is protected with user-level access.</span>
            </div>
            <div className={styles.credit}>
              <span>Designed &amp; engineered by</span>
              <strong>Amit Shinde</strong>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.authPanel}>
        <div className={styles.mobileBrand}>
          <BrandMark size="md" />
          <span>SemanticCache</span>
        </div>

        <div className={styles.card}>
          <div className={styles.heading}>
            <h2>{isSignup ? "Create your account" : "Welcome back"}</h2>
            <p>
              {isSignup
                ? "Start saving conversations and tokens."
                : "Sign in to continue to your workspace."}
            </p>
          </div>

          <div className={styles.tabs} role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              className={!isSignup ? styles.activeTab : undefined}
              onClick={() => changeMode(false)}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={isSignup ? styles.activeTab : undefined}
              onClick={() => changeMode(true)}
            >
              Sign up
            </button>
          </div>

          <div className={styles.socialAuth}>
            <button
              className={styles.googleButton}
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={loading}
            >
              <GoogleMark />
              <span>
                {loadingMethod === "google"
                  ? "Connecting to Google..."
                  : "Continue with Google"}
              </span>
            </button>

            <div className={styles.divider} aria-hidden="true">
              <span>or continue with email</span>
            </div>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span>Email address</span>
              <span className={styles.inputWrap}>
                <Mail aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </span>
            </label>

            <label className={styles.field}>
              <span>Password</span>
              <span className={styles.inputWrap}>
                <LockKeyhole aria-hidden="true" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  minLength={6}
                  required
                />
                <button
                  className={styles.reveal}
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>

            {message && (
              <p
                className={isError ? styles.error : styles.success}
                role={isError ? "alert" : "status"}
              >
                {message}
              </p>
            )}

            <button className={styles.submit} type="submit" disabled={loading}>
              <span>
                {loadingMethod === "password"
                  ? "Please wait..."
                  : isSignup
                    ? "Create account"
                    : "Sign in"}
              </span>
              {!loading && <ArrowRight aria-hidden="true" />}
            </button>
          </form>

          <p className={styles.switchPrompt}>
            {isSignup ? "Already have an account?" : "New to SemanticCache?"}
            <button type="button" onClick={() => changeMode(!isSignup)}>
              {isSignup ? "Sign in" : "Create an account"}
            </button>
          </p>

          <p className={styles.terms}>
            By continuing, you agree to keep your account credentials secure.
          </p>
          <p className={styles.mobileCredit}>
            Designed &amp; engineered by <strong>Amit Shinde</strong>
          </p>
        </div>
      </section>
    </main>
  );
}