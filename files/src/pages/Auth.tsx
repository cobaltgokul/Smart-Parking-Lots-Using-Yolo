import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Header";
import { useSession } from "@/lib/session";
import { hasBackend, supabase } from "@/lib/supabase";

export default function Auth({ mode }: { mode: "login" | "register" }) {
  const isNew = mode === "register";
  const { startDemo } = useSession();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmEmail, setConfirmEmail] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!hasBackend) return setError("No Supabase details found. Add them to the .env file and restart.");
    setBusy(true);
    const { data, error } = isNew
      ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError(/fetch/i.test(error.message) ? "Can't reach the server. Check your internet connection." : error.message);
    } else if (data.session) {
      navigate("/dashboard");
    } else {
      setConfirmEmail(true);
    }
  };

  const demo = () => {
    startDemo();
    navigate("/dashboard");
  };

  return (
    <div className="auth">
      <div className="landing-bar"><Logo /></div>
      <div className="auth-box">
        {confirmEmail ? (
          <>
            <h1>Check your email</h1>
            <p>We sent a link to {email}. Open it to confirm your account, then sign in.</p>
            <Link className="btn btn-primary" to="/login">Go to sign in</Link>
          </>
        ) : (
          <>
            <h1>{isNew ? "Create your account" : "Sign in"}</h1>
            <form onSubmit={submit}>
              {isNew && (
                <label>
                  Full name
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
                </label>
              )}
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </label>
              <label>
                Password
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isNew ? "new-password" : "current-password"}
                  minLength={isNew ? 6 : undefined}
                  required
                />
              </label>
              <label className="check">
                <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
                Show password
              </label>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "One moment…" : isNew ? "Create account" : "Sign in"}
              </button>
            </form>
            <p className="auth-alt">
              {isNew ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
              <br />
              Just looking? <button className="link" onClick={demo}>Try the demo</button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
