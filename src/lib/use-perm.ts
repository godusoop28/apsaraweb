"use client";

import { useCallback } from "react";
import { useDemo } from "./store";
import type { PermissionAction } from "./types";

/**
 * Permiso del usuario según la matriz por rol (la API vuelve a validarlo en cada operación).
 * Las escrituras además requieren una empresa activa (no consolidado).
 */
export function usePerm() {
  const { fullState, session, prefs } = useDemo();
  const role = session.user?.role;
  return useCallback(
    (module: string, perm: PermissionAction) => {
      if (!role) return false;
      if (perm !== "consultar" && perm !== "imprimir" && perm !== "exportar" && prefs.company === "consolidado") return false;
      if (role === "Administrador") return true;
      return !!fullState.permissions?.[role]?.[module]?.[perm];
    },
    [role, fullState.permissions, prefs.company],
  );
}
