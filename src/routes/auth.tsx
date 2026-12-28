import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { claimGuestPlans } from "@/lib/stabilization-plan.functions";
import { holdEmailChoice, saveHeldEmailChoice } from "@/lib/email-choice";
import { TEXTING_AVAILABLE } from "@/lib/texting";
import wakeUpMovement from "@/assets/wake-up-movement.png";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Wake Up Hartford" },
      { name: "description", content: "Sign in or create an account on Wake Up Hartford." },
      { property: "og:title", content: "Sign in — Wake Up Hartford" },
      { property: "og:description", content: "Sign in or create an account on Wake Up Hartford." },
      { property: "og:url", content: siteUrl("/auth") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/auth") },
    ],
  }),
  component: AuthPage,
});

function passwordMeetsRules(p: string) {
  return (
    p.length >= 8 &&
    /[a-z]/.test(p) &&
    /[A-Z]/.test(p) &&
    /\d/.test(p) &&
    /[^A-Za-z0-9]/.test(p)
  );
}

// Map raw Supabase auth errors to plain-language messages.
function friendlyAuthError(err: unknown, context: "signin" | "signup" | "reset" | "resend"): string {
  const e = err as { code?: string; message?: string } | null;
  const msg = (e?.message || "").toLowerCase();
  const code = e?.code || "";

  // HIBP / leaked password — Supabase often returns code "weak_password" with a
  // message mentioning "pwned", "compromised", "data breach", or "leaked".
  if (
    msg.includes("pwned") || msg.includes("compromised") ||
    msg.includes("data breach") || msg.includes("leaked")
  ) {
    return "This password has appeared in a known data breach. Please choose a different one.";
  }
  // Only show the strength-rules message when we're confident the rules were the issue.
  if (
    code === "weak_password" ||
    msg.includes("password should contain") ||
    msg.includes("password is too short") ||
    msg.includes("password must")
  ) {
    return "That password doesn't meet the requirements. Use 8+ characters with upper & lowercase, a number, and a symbol. If it already does, the password may have been flagged as compromised — try a different one.";
  }
  if (code === "user_already_exists" || msg.includes("already registered") || msg.includes("user already")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (code === "phone_exists" || (msg.includes("phone") && (msg.includes("already") || msg.includes("exists") || msg.includes("registered")))) {
    return "That phone number is already linked to another account. Leave the phone field blank or use a different number.";
  }
  if (code === "email_exists") {
    return "That email is already registered. Try signing in instead.";
  }
  if (code === "invalid_credentials" || msg.includes("invalid login")) {
    return "Email or password is incorrect.";
  }
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return "Please confirm your email first. Check your inbox for the confirmation link.";
  }
  if (code === "validation_failed" || msg.includes("invalid")) {
    return e?.message || "One of the fields is invalid. Please double-check and try again.";
  }
  if (msg.includes("rate limit") || msg.includes("too many")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "Network issue. Check your connection and try again.";
  }
  // Fallback — surface the raw Supabase message so the user sees the real cause.
  if (context === "signup") return e?.message || "Couldn't create your account. Please try again.";
  if (context === "reset") return e?.message || "Couldn't send the reset link. Please try again.";
  if (context === "resend") return e?.message || "Couldn't resend the email. Please try again.";
  return e?.message || "Something went wrong. Please try again.";
}

type View = "choose" | "signin" | "signup" | "forgot" | "reset-sent" | "pending";

const inputCls =
  "w-full rounded-sm border-[1.5px] border-pop-border bg-step-resource px-4 py-2.5 text-[14px] text-step-resource-foreground placeholder:text-step-resource-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const primaryBtn =
  "pop-btn flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-60";

const secondaryBtn =
  "pop-btn flex w-full items-center justify-center gap-2 rounded-full bg-card px-5 py-3 text-[14px] font-semibold text-card-foreground";

function TermsNote() {
  return (
    <p className="text-[12px] leading-snug text-card-foreground/70">
      You must be 18 or older to make an account. By making one, you agree to our{" "}
      <Link to="/terms" target="_blank" className="underline">
        Terms of Use
        <span className="sr-only"> (opens a new page)</span>
      </Link>
      . See what we save and why in our{" "}
      <Link to="/privacy" target="_blank" className="underline">
        Privacy Policy
        <span className="sr-only"> (opens a new page)</span>
      </Link>
      .
    </p>
  );
}

function AuthPage() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [view, setView] = useState<View>("choose");
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [optOut, setOptOut] = useState(false);
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const claimGuest = useServerFn(claimGuestPlans);

  // If the visitor made a plan as a guest, move it onto the account they
  // just signed into. Right before sign-in, the guest session's access token
  // is stashed in localStorage (it survives the Google OAuth round-trip). The
  // server uses it as proof that this visitor really was that guest.
  const GUEST_CLAIM_KEY = "wuw:guestClaim";
  const GUEST_CLAIM_MAX_AGE_MS = 15 * 60 * 1000;

  const clearGuestClaim = () => {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(GUEST_CLAIM_KEY);
    window.localStorage.removeItem("wuw:guestUserId"); // older format, no longer used
  };

  const claimGuestPlansFor = async () => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(GUEST_CLAIM_KEY);
    clearGuestClaim();
    if (!raw) return;
    let stash: { token?: unknown; savedAt?: unknown };
    try {
      stash = JSON.parse(raw);
    } catch {
      return;
    }
    // Ignore a stale stash, such as one left behind by an abandoned sign-in
    // on a shared computer.
    if (typeof stash.token !== "string" || typeof stash.savedAt !== "number") return;
    if (Date.now() - stash.savedAt > GUEST_CLAIM_MAX_AGE_MS) return;
    try {
      await claimGuest({ data: { guestAccessToken: stash.token } });
    } catch {
      // Non-fatal: worst case the guest plan stays on the guest session.
    }
  };

  const stashGuestClaim = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (session?.user?.is_anonymous && typeof window !== "undefined") {
      window.localStorage.setItem(
        GUEST_CLAIM_KEY,
        JSON.stringify({ token: session.access_token, savedAt: Date.now() }),
      );
    }
  };

  const ALLOWED_POST_AUTH_PATHS = ["/", "/life", "/plans"];

  const isValidPostAuthRedirect = (target: string | null): target is string => {
    if (!target) return false;
    return ALLOWED_POST_AUTH_PATHS.includes(target) || /^\/plan\/[a-f0-9-]+$/i.test(target);
  };


  const consumePostAuthRedirect = (): string => {
    if (typeof window === "undefined") return "/";
    // Saved before the dashboard became the start page (December 2026).
    const saved = window.localStorage.getItem("wuw:postAuthRedirect");
    const target = saved === "/dashboard" ? "/" : saved;
    if (isValidPostAuthRedirect(target)) {
      window.localStorage.removeItem("wuw:postAuthRedirect");
      return target;
    }
    return "/";
  };

  // Moves any guest plan, then sends the person on. One sign-in can be noticed
  // up to three ways (the two checks below and the password form), but this
  // must run once: the first run uses up the saved destination, so a second
  // would send them away from the page they wanted.
  const finishing = useRef<Promise<void> | null>(null);
  const finishSignIn = (signedIn: User): Promise<void> => {
    finishing.current ??= (async () => {
      await claimGuestPlansFor();
      // No address step: nothing used the address it asked for (December 2026).
      const target = consumePostAuthRedirect();
      await nav({ to: target, replace: true });
      await saveHeldEmailChoice(signedIn);
    })();
    return finishing.current;
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session || session.user.is_anonymous) return;
      // Wait until Supabase is done with this event: it can lock up if it's
      // called again from inside its own listener.
      setTimeout(() => void finishSignIn(session.user), 0);
    });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!error && data.user && !data.user.is_anonymous) void finishSignIn(data.user);
    });
    return () => subscription.unsubscribe();
  }, [nav]);


  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Confirmation links return to this page, like Google sign-in does. Its auth
  // listener then sends people to the page they were heading to
  // (wuw:postAuthRedirect), or the start page.
  const confirmRedirectUrl = (): string => window.location.origin + "/auth";

  // These pages send people without a session straight back here.
  const needsSignIn = (path: string) => !user && /^\/(plans|profile|survey|admin)/.test(path);

  const handleGoogle = async () => {
    setError(null);
    holdEmailChoice(optIn ? true : optOut ? false : null);
    await stashGuestClaim();
    // Supabase's own Google sign-in. Google returns to this page, whose
    // auth listener moves any guest plan and then sends the visitor to the
    // destination saved in localStorage (wuw:postAuthRedirect).
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth" },
    });
    if (error) {
      clearGuestClaim();
      holdEmailChoice(null);
      setError(error.message);
    }
  };


  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    holdEmailChoice(null);
    setBusy(true);
    setError(null);
    try {
      if (view === "signup") {
        if (email.trim().toLowerCase() !== emailConfirm.trim().toLowerCase()) {
          setError("The two email addresses don't match. Please re-enter.");
          setBusy(false);
          return;
        }

        // If the visitor has an anonymous session (from the survey), upgrade
        // it in place so their plan stays attached to the same account.
        const { data: sessionData } = await supabase.auth.getSession();
        const anonSession = sessionData.session;
        const isAnon = !!anonSession?.user?.is_anonymous;

        if (isAnon) {
          const { error: updErr } = await supabase.auth.updateUser(
            {
              email,
              password,
              data: {
                first_name: firstName || null,
                last_name: lastName || null,
                phone: phone || null,
                opt_in_updates: optIn,
                sms_alerts: smsOptIn && !!phone.trim(),
              },
            },
            { emailRedirectTo: confirmRedirectUrl() },
          );
          if (updErr) throw updErr;
          setPendingEmail(email);
          setView("pending");
          setPassword("");
        } else {
          const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                first_name: firstName || null,
                last_name: lastName || null,
                phone: phone || null,
                opt_in_updates: optIn,
                sms_alerts: smsOptIn && !!phone.trim(),
              },
              emailRedirectTo: confirmRedirectUrl(),
            },
          });
          if (error) throw error;
          setPendingEmail(email);
          setView("pending");
          setPassword("");
        }
      } else {
        await stashGuestClaim();
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          clearGuestClaim();
          throw error;
        }
        await finishSignIn(data.user);
      }
    } catch (err) {
      setError(friendlyAuthError(err, view === "signup" ? "signup" : "signin"));
    } finally {
      setBusy(false);
    }
  };

  const sendResetLink = async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    if (error) throw error;
    // Supabase allows one reset email a minute for each address.
    setResendCooldown(60);
  };

  const handleResendReset = async () => {
    if (resendCooldown > 0) return;
    setBusy(true);
    try {
      await sendResetLink();
      toast.success("We sent another link.");
    } catch (err) {
      toast.error(friendlyAuthError(err, "reset"));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sendResetLink();
      setView("reset-sent");
    } catch (err) {
      setError(friendlyAuthError(err, "reset"));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: confirmRedirectUrl() },
      });
      if (error) throw error;
      toast.success("Confirmation email resent.");
      setResendCooldown(30);
    } catch (err) {
      toast.error(friendlyAuthError(err, "resend"));
    } finally {
      setBusy(false);
    }
  };

  const showPwHelp =
    view === "signup" && password.length > 0 && !passwordMeetsRules(password);

  // ===== Pending (check your email) =====
  if (view === "pending") {
    return (
      <AppShell footer={false}>
        <BackLink skip={needsSignIn} />
        <div className="pop-card pop-cyan mt-8 flex flex-col items-center rounded-2xl bg-card p-5 text-center text-card-foreground">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-accent">
            <MailCheck className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight">Check your email</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-card-foreground/80">
            We sent a confirmation link to
          </p>
          <p className="mt-1 text-[15px] font-semibold">{pendingEmail}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-card-foreground/70">
            Click the link in that email to activate your account, then come back here to sign in.
          </p>

          <button
            onClick={handleResend}
            disabled={busy || resendCooldown > 0}
            className={`${secondaryBtn} mt-6`}
          >
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend confirmation email"}
          </button>

          <button
            onClick={() => { setView("signup"); setError(null); }}
            className="mt-3 text-[13px] text-card-foreground/70 hover:text-card-foreground"
          >
            Use a different email
          </button>
          <button
            onClick={() => { setView("signin"); setError(null); }}
            className="mt-2 text-[13px] text-card-foreground/70 hover:text-card-foreground"
          >
            I already confirmed — sign in
          </button>
        </div>
      </AppShell>
    );
  }

  // ===== Reset link sent (check your email) =====
  if (view === "reset-sent") {
    return (
      <AppShell footer={false}>
        <button
          onClick={() => { setView("signin"); setError(null); }}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Back to sign in
        </button>
        <div className="pop-card pop-cyan mt-4 flex flex-col items-center rounded-2xl bg-card p-5 text-center text-card-foreground">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-accent">
            <MailCheck className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight">Check your email</h1>
          {/* "If": Supabase doesn't say whether an account exists, so strangers
              can't use this page to find out who has one. */}
          <p className="mt-3 text-[14px] leading-relaxed text-card-foreground/80">
            If there's an account for this email, we sent a link to reset the password:
          </p>
          <p className="mt-1 max-w-full break-words text-[15px] font-semibold">{email}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-card-foreground/70">
            Open the email and click the link to set a new password. It can take a few minutes. If you don't see it, check your spam folder.
          </p>

          <button
            onClick={handleResendReset}
            disabled={busy || resendCooldown > 0}
            className={`${secondaryBtn} mt-6`}
          >
            {resendCooldown > 0 ? `Send again in ${resendCooldown}s` : "Send the link again"}
          </button>

          <button
            onClick={() => { setView("forgot"); setError(null); }}
            className="mt-3 text-[13px] text-card-foreground/70 hover:text-card-foreground"
          >
            Use a different email
          </button>
        </div>
      </AppShell>
    );
  }

  // ===== Forgot password =====
  if (view === "forgot") {
    return (
      <AppShell footer={false}>
        <button
          onClick={() => { setView("signin"); setError(null); }}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Back to sign in
        </button>
        <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground">Reset your password</h1>
        <p className="mt-3 text-[13px] leading-snug text-foreground/80">
          Enter the email for your account and we'll send you a link to set a new password.
        </p>
        <form onSubmit={handleForgot} className="pop-card pop-purple mt-5 space-y-3 rounded-2xl bg-card p-4 text-card-foreground">
          <label htmlFor="forgot-email" className="sr-only">Email</label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className={inputCls}
          />
          {error && <p className="text-[13px] text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className={primaryBtn}
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      </AppShell>
    );
  }

  // ===== Choose: Create Account vs Sign In =====
  if (view === "choose") {
    return (
      <AppShell footer={false}>
        <BackLink skip={needsSignIn} />
        <div className="mt-6 space-y-3">
          <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground">Sign In...</h1>
          <p className="text-[13px] leading-snug text-foreground/80">
            ...to get free resources, save your Life Plan and be part of a movement that's changing Hartford.
          </p>
          <div className="pop-card pop-pink space-y-2 rounded-2xl bg-card p-4 text-card-foreground">
            <label className="flex items-start gap-2 text-[13px] leading-snug">
              <input
                type="checkbox"
                checked={optIn}
                onChange={(e) => {
                  setOptIn(e.target.checked);
                  if (e.target.checked) setOptOut(false);
                }}
                className="mt-0.5 h-4 w-4 rounded border-pop-border accent-pink"
              />
              <span>Yes, NAACP can send me resources and updates.</span>
            </label>
            <label className="flex items-start gap-2 text-[13px] leading-snug">
              <input
                type="checkbox"
                checked={optOut}
                onChange={(e) => {
                  setOptOut(e.target.checked);
                  if (e.target.checked) setOptIn(false);
                }}
                className="mt-0.5 h-4 w-4 rounded border-pop-border accent-pink"
              />
              <span>No, I do not want to receive resources and updates.</span>
            </label>
            <p className="text-[12px] leading-snug text-card-foreground/70">
              You can change this anytime in Your Profile.
            </p>
            <TermsNote />
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {/* Google works the same for new and returning people, so it's offered
              here, one screen sooner. The email choice above goes with it. */}
          <button onClick={handleGoogle} className={primaryBtn}>
            Continue with Google
          </button>
          {error && <p className="text-[13px] text-destructive">{error}</p>}
          <div className="my-2 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or use email <span className="h-px flex-1 bg-border" />
          </div>
          <button
            onClick={() => { setView("signup"); setError(null); }}
            className={secondaryBtn}
          >
            Sign up with email
          </button>
          <button
            onClick={() => { setView("signin"); setError(null); }}
            className={secondaryBtn}
          >
            Already Registered? Sign In
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <p className="text-[13px] font-semibold text-foreground">Be a part of the</p>
          <img
            src={wakeUpMovement}
            alt="Wake Up Movement"
            className="mt-2 w-48 max-w-full"
          />
        </div>
      </AppShell>
    );
  }

  // ===== Sign in =====
  if (view === "signin") {
    return (
      <AppShell footer={false}>
        <button
          onClick={() => { setView("choose"); setError(null); }}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground">Sign in</h1>
        <p className="mt-3 text-[13px] leading-snug text-foreground/80">
          Welcome back. Use Google or the email and password you signed up with.
        </p>

        <button
          onClick={handleGoogle}
          className={`${secondaryBtn} mt-5`}
        >
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleEmail} className="pop-card pop-orange space-y-3 rounded-2xl bg-card p-4 text-card-foreground">
          <label htmlFor="signin-email" className="sr-only">Email</label>
          <input
            id="signin-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className={inputCls}
          />
          <label htmlFor="signin-password" className="sr-only">Password</label>
          <input
            id="signin-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className={inputCls}
          />
          {error && <p className="text-[13px] text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className={primaryBtn}
          >
            {busy ? "Working…" : "Sign in"}
          </button>
        </form>

        <div className="mt-4 flex flex-col items-center gap-2">
          <button
            onClick={() => { setView("forgot"); setError(null); }}
            className="text-[13px] text-muted-foreground hover:text-foreground"
          >
            Forgot password?
          </button>
          <button
            onClick={() => { setView("signup"); setError(null); }}
            className="text-[13px] text-muted-foreground hover:text-foreground"
          >
            New here? Create an account
          </button>
        </div>
      </AppShell>
    );
  }

  // ===== Sign up =====
  return (
    <AppShell footer={false}>
      <button
        onClick={() => { setView("choose"); setError(null); }}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back
      </button>
      <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground">Create your account</h1>
      <p className="mt-3 text-[13px] leading-snug text-foreground/80">
        Sign up with Google for one-tap access, or create an account with your email and a password.
      </p>

      <button
        onClick={handleGoogle}
        className={`${secondaryBtn} mt-5`}
      >
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or sign up with email <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleEmail} className="pop-card pop-orange space-y-3 rounded-2xl bg-card p-4 text-card-foreground">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-first" className="sr-only">First name</label>
            <input
              id="signup-first"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name (optional)"
              autoComplete="given-name"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="signup-last" className="sr-only">Last name</label>
            <input
              id="signup-last"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name (optional)"
              autoComplete="family-name"
              className={inputCls}
            />
          </div>
        </div>
        <label htmlFor="signup-phone" className="sr-only">Cell phone</label>
        <input
          id="signup-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Cell phone (optional)"
          autoComplete="tel"
          className={inputCls}
        />
        <label htmlFor="signup-email" className="sr-only">Email</label>
        <input
          id="signup-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className={inputCls}
        />
        <label htmlFor="signup-email-confirm" className="sr-only">Confirm email</label>
        <input
          id="signup-email-confirm"
          type="email"
          required
          value={emailConfirm}
          onChange={(e) => setEmailConfirm(e.target.value)}
          onPaste={(e) => { e.preventDefault(); setError("Please retype your email to confirm it."); }}
          placeholder="Confirm email"
          className={inputCls}
        />
        <label htmlFor="signup-password" className="sr-only">Password</label>
        <input
          id="signup-password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className={inputCls}
        />
        {showPwHelp && (
          <div className="rounded-xl border-[1.5px] border-pop-border bg-step-surface p-3 text-[12px] text-step-surface-muted">
            <p className="mb-1 font-semibold text-step-surface-foreground">Password must:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>Be at least 8 characters long</li>
              <li>Include upper &amp; lowercase letters, a number, and a symbol</li>
              <li>Not be a common or previously leaked password (e.g. "password123")</li>
            </ul>
          </div>
        )}
        <label className="flex items-start gap-2 text-[13px] leading-snug text-card-foreground">
          <input
            type="checkbox"
            checked={optIn}
            onChange={(e) => {
              setOptIn(e.target.checked);
              if (e.target.checked) setOptOut(false);
            }}
            className="mt-0.5 h-4 w-4 rounded border-border accent-pink"
          />
          <span>Yes, NAACP can send me resources and updates.</span>
        </label>
        <label className="flex items-start gap-2 text-[13px] leading-snug text-card-foreground">
          <input
            type="checkbox"
            checked={optOut}
            onChange={(e) => {
              setOptOut(e.target.checked);
              if (e.target.checked) setOptIn(false);
            }}
            className="mt-0.5 h-4 w-4 rounded border-border accent-pink"
          />
          <span>No, I do not want to receive resources and updates.</span>
        </label>
        <p className="text-[12px] leading-snug text-card-foreground/70">
          You can change this anytime in Your Profile.
        </p>
        {TEXTING_AVAILABLE && (
          <label className={`flex items-start gap-2 text-[13px] leading-snug ${phone.trim() ? "text-card-foreground" : "text-card-foreground/60"}`}>
            <input
              type="checkbox"
              checked={smsOptIn && !!phone.trim()}
              onChange={(e) => setSmsOptIn(e.target.checked)}
              disabled={!phone.trim()}
              className="mt-0.5 h-4 w-4 rounded border-border accent-pink disabled:opacity-50"
            />
            <span>
              It's OK to text me follow-ups about my plan and Hartford updates. Msg/data rates may apply.
              {!phone.trim() && <span className="block text-[11px] italic">Add a cell phone above to enable.</span>}
            </span>
          </label>
        )}
        <TermsNote />
        {error && <p className="text-[13px] text-destructive">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className={primaryBtn}
        >
          {busy ? "Working…" : "Create account"}
        </button>
      </form>

      <button
        onClick={() => { setView("signin"); setError(null); }}
        className="mt-4 w-full text-center text-[13px] text-muted-foreground hover:text-foreground"
      >
        Already have an account? Sign in
      </button>

      <div className="mt-6 flex flex-col items-center text-center">
        <p className="text-[13px] font-semibold text-foreground">Join the</p>
        <img
          src={wakeUpMovement}
          alt="Wake Up Movement"
          className="mt-2 w-48 max-w-full"
        />
      </div>
    </AppShell>
  );
}
