import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, BookOpen } from "lucide-react";
import { request, login } from "./api";

export const Brand = () => (
  <strong className="brand">
    <BookOpen />
    StudyDesk
  </strong>
);

export default function Auth({ register, onLogin }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [sent, setSent] = useState(null);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function send(details) {
    setBusy(true);
    setError("");
    try {
      const result = await request("send-code/", "POST", details);
      setSent({ email: details.email, preview: result.preview });
      setSeconds(60);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const { username, email, password, confirm } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    if (register && password !== confirm)
      return setError("Passwords do not match.");
    if (register && !sent) return send({ username, email, password });
    setBusy(true);
    setError("");
    try {
      if (register)
        await request("register/", "POST", {
          username,
          email,
          password,
          code: event.currentTarget.elements.code.value,
        });
      await login({ username, password });
      await onLogin();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <aside>
        <Brand />
        <h1>
          Small steps.
          <br />
          <em>Real progress.</em>
        </h1>
        <p>
          Plan your next study session and keep track of what you’ve learned.
        </p>
        <svg viewBox="0 0 420 235" aria-hidden="true">
          <circle cx="220" cy="117" r="104" fill="#ffcb77" />
          <path d="M25 205H395" stroke="#92cfb5" strokeWidth="3" />
          <g stroke="#103e38" strokeWidth="5" strokeLinejoin="round">
            <path
              fill="#fff8df"
              d="M62 161H311Q293 182 311 202H62Q35 182 62 161"
            />
            <path
              fill="#99ddba"
              d="M74 119H337Q366 138 337 160H74Q91 139 74 119"
            />
            <path fill="#ff916e" d="M97 77H297Q279 97 297 118H97Q67 98 97 77" />
            <path fill="#fff8df" d="M210 77V132L226 119L241 132V77Z" />
            <path
              d="M108 98H174M119 139H187M85 182H218"
              strokeLinecap="round"
            />
          </g>
          <path
            fill="#fff9da"
            d="M62 22l6 22 22 6-22 6-6 22-6-22-22-6 22-6zm286 30 5 17 17 5-17 5-5 17-5-17-17-5 17-5z"
          />
        </svg>
      </aside>
      <section>
        <form onSubmit={submit}>
          <small>YOUR WORKSPACE</small>
          <h2>
            {sent
              ? "Verify your email"
              : register
                ? "Create account"
                : "Welcome back"}
          </h2>
          <p>
            {sent
              ? sent.preview
                ? "Test mode · Find the code in your Django terminal."
                : "Check your inbox and spam folder for the code sent to " +
                  sent.email
              : register
                ? "We’ll send you a six-digit verification code."
                : "Sign in to continue learning."}
          </p>
          <div hidden={!!sent}>
            <label>
              Username
              <input
                name="username"
                required
                maxLength={150}
                autoComplete="username"
              />
            </label>
            {register && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              </label>
            )}
            <label>
              Password
              <span className="pass">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  autoComplete={register ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  className="icon"
                  aria-label="Toggle password"
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {register && (
              <label>
                Confirm password
                <input
                  type="password"
                  name="confirm"
                  required
                  autoComplete="new-password"
                />
                <sub>Use at least 8 characters and avoid common passwords.</sub>
              </label>
            )}
          </div>
          {sent && (
            <>
              <label>
                Verification code
                <input
                  name="code"
                  type="text"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  placeholder="6 digits"
                />
              </label>
              <p>Valid for 5 minutes. Only the latest code works.</p>
              <button
                className="icon"
                type="button"
                disabled={busy || seconds > 0}
                onClick={async (e) => {
                  e.currentTarget.form.elements.code.value = "";
                  const { username, email, password } = Object.fromEntries(
                    new FormData(e.currentTarget.form),
                  );
                  await send({ username, email, password });
                }}
              >
                {seconds ? "Resend in " + seconds + "s" : "Resend code"}
              </button>
              <button
                type="button"
                className="icon"
                disabled={busy}
                onClick={() => {
                  setSent(null);
                  setError("");
                }}
              >
                Edit details
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy
              ? "Please wait…"
              : sent
                ? "Verify & create account"
                : register
                  ? "Send code"
                  : "Sign in"}
            <ArrowRight />
          </button>
          {register ? (
            <>
              Already registered? <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/register">Create account</Link>
            </>
          )}
        </form>
      </section>
    </main>
  );
}
