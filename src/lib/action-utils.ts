import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

/** Refresh the page data and go to `path`. Never call inside try/catch. */
export function done(path: string): never {
  revalidatePath(path);
  redirect(path);
}

/** Go back to `path` showing a translated error (key from the dictionary). */
export function fail(path: string, errorKey: string): never {
  redirect(`${path}?error=${encodeURIComponent(errorKey)}`);
}

export const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim();
export const num = (fd: FormData, key: string) => Number(String(fd.get(key) ?? '').replace(',', '.'));
export const optStr = (fd: FormData, key: string) => str(fd, key) || null;
export const optDate = (fd: FormData, key: string) => str(fd, key) || null;
