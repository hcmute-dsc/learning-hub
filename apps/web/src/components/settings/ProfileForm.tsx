'use client';

import { useRef, useState } from 'react';
import { BIO_MAX, DISPLAY_NAME_MAX, type Me, type ProfileUpdateInput } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { controlClass } from '@/components/ui/form-field';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/** Name and bio → PATCH /me/profile (#260). GitHub sign-in never overwrites them. */
export function ProfileForm({ displayName, bio }: { displayName: string; bio: string | null }) {
  const { run, busy, problem } = useMutation();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(displayName);
  const [about, setAbout] = useState(bio ?? '');
  const [saved, setSaved] = useState(false);

  const trimmedName = name.trim();
  const nameError = trimmedName === '' ? 'Hãy nhập tên hiển thị.' : undefined;
  const changed = trimmedName !== displayName || about.trim() !== (bio ?? '');

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (nameError) {
      nameRef.current?.focus();
      return;
    }
    const body: ProfileUpdateInput = { displayName: trimmedName, bio: about };
    const res = await run(() => sendJson<Me>('/me/profile', 'PATCH', body));
    if (res.ok) setSaved(true);
  }

  return (
    <form onSubmit={save} noValidate className="mt-4 space-y-4">
      <FormField id="display-name" label="Tên hiển thị" error={nameError} required>
        {(a11y) => (
          <input
            {...a11y}
            ref={nameRef}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            maxLength={DISPLAY_NAME_MAX}
            autoComplete="name"
            className={`${controlClass(Boolean(nameError))} bg-[var(--bg)]`}
          />
        )}
      </FormField>

      <FormField id="bio" label="Giới thiệu ngắn" hint={`${about.length}/${BIO_MAX} ký tự`}>
        {(a11y) => (
          <textarea
            {...a11y}
            value={about}
            onChange={(e) => {
              setAbout(e.target.value);
              setSaved(false);
            }}
            maxLength={BIO_MAX}
            rows={3}
            placeholder="Ví dụ: Sinh viên năm 2 ngành CNTT, đang học SQL và thích làm web."
            className={`${controlClass()} bg-[var(--bg)]`}
          />
        )}
      </FormField>

      <ProblemAlert problem={problem} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={busy || !changed} aria-busy={busy}>
          {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
        </Button>
        {!changed && !saved && !nameError && (
          <span className="muted text-xs">Chưa có thay đổi mới.</span>
        )}
        <p role="status" aria-live="polite" className="text-sm font-medium text-success">
          {saved && !busy ? '✓ Đã lưu' : ''}
        </p>
      </div>
    </form>
  );
}
