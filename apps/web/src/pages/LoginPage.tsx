import { useId, useState, type FormEvent } from "react";
import { Cpu, Lock } from "lucide-react";
import { ApiError } from "../api/client";

interface LoginPageProps {
  onLogin: (password: string) => Promise<void>;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordId = useId();
  const hintId = useId();
  const errorId = useId();

  const clientInvalid = touched && password.trim().length === 0;
  const showError = Boolean(errorMsg) || clientInvalid;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setErrorMsg(null);

    if (password.trim().length === 0) {
      return;
    }

    setSubmitting(true);
    try {
      await onLogin(password);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrorMsg("Invalid bench passcode. Check .env APP_PASSWORD / APP_PASSWORD_HASH.");
      } else {
        setErrorMsg("Unable to reach API server. Verify the backend is running.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-400/30">
            <Cpu className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              ESP32-S3 Mechatronics Mastery
            </h1>
            <p className="text-xs text-slate-400">
              Single-User Engineering Bench &amp; Curriculum Sync
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label
              htmlFor={passwordId}
              className="mb-1 block text-sm font-medium text-slate-200"
            >
              Bench Passcode
            </label>
            <span id={hintId} className="mb-2 block text-xs text-slate-400">
              Enter your configured solo-profile passcode to unlock sync.
            </span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id={passwordId}
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={showError ? "true" : "false"}
                aria-describedby={showError ? `${hintId} ${errorId}` : hintId}
                placeholder="Enter passcode"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            {showError && (
              <p
                id={errorId}
                role="alert"
                className="mt-2 text-xs font-medium text-rose-400"
              >
                {errorMsg ?? "Please enter your bench passcode."}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Unlocking Bench..." : "Unlock Engineering Bench"}
          </button>
        </form>
      </div>
    </div>
  );
}
