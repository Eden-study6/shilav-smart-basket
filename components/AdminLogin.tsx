'use client';

import { useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';

export function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsChecking(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        onSuccess();
        return;
      }
      setError('הסיסמה לא נכונה. נסו שוב.');
      setPassword('');
    } catch {
      setError('הבדיקה נכשלה. בדקו את החיבור ונסו שוב.');
    }
    setIsChecking(false);
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-10 w-full max-w-sm rounded-panel bg-white ring-1 ring-line p-8 text-center"
    >
      <span className="size-ball mx-auto grid size-16 place-items-center rounded-full bg-brand text-white">
        <LockKeyhole className="size-7" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold">כניסה לניהול</h1>
      <label htmlFor="admin-password" className="mt-4 block text-start text-sm font-bold">
        סיסמה
      </label>
      <input
        id="admin-password"
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        aria-invalid={error !== null}
        aria-describedby={error ? 'admin-error' : undefined}
        className="mt-1.5 min-h-12 w-full rounded-full border border-control bg-white px-5 text-center text-lg"
      />
      {error && (
        <p id="admin-error" role="alert" className="mt-2 text-sm font-bold text-brand">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isChecking}
        className="mt-4 min-h-12 w-full rounded-full bg-brand text-base font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-70"
      >
        {isChecking ? 'בודקים…' : 'כניסה'}
      </button>
    </form>
  );
}
