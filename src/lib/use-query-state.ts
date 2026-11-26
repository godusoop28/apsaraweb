"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** Estado de filtros sincronizado con la URL para conservarlo al volver del detalle. */
export function useQueryState<T extends Record<string, string>>(defaults: T): [T, (patch: Partial<T>) => void, () => void, string] {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const values = { ...defaults } as T;
  for (const k of Object.keys(defaults)) {
    const v = sp.get(k);
    if (v !== null) (values as Record<string, string>)[k] = v;
  }
  const set = useCallback(
    (patch: Partial<T>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "" || v === defaults[k]) next.delete(k);
        else next.set(k, v as string);
      }
      const q = next.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sp, pathname, router],
  );
  const clear = useCallback(() => {
    const next = new URLSearchParams(sp.toString());
    for (const k of Object.keys(defaults)) if (k !== "tab") next.delete(k);
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp, pathname, router]);
  return [values, set, clear, sp.toString()];
}
