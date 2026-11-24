import type { ServicioComprado } from "../api/compras";

/**
 * Cómo se llama una línea en la tabla de la ficha. En depilación cada línea es
 * una SESIÓN del pack (no una zona): "Sesión 2 de 6". El resto, como siempre.
 */
export function nombreDeLaLinea(
  s: ServicioComprado,
  compra: { depilationComboId: string | null; sessionsTotal: number | null },
): string {
  // Se decide por la COMPRA: en un paquete las líneas llevan su propio
  // depilationComboId pero la compra no, y ahí se conserva el nombre del pack.
  if (compra.depilationComboId) {
    const n = s.repeticion ?? 1;
    const sesionesTotales = compra.sessionsTotal;
    return sesionesTotales ? `Sesión ${n} de ${sesionesTotales}` : `Sesión ${n}`;
  }
  // #36 — la última sesión de un pack con "retoque" lo dice en vez de repetir el nombre pelado.
  const nombre = s.serviceName ?? "—";
  return s.esRetoque ? `${nombre} · Retoque` : nombre;
}

/** "Pierna entera, Axilas, 1 a elección". */
export function textoDeZonasDelPack(zonas: { nombre: string; cantidad: number }[]): string {
  return zonas
    .map((z) => (z.nombre === "Zona a elección" ? `${z.cantidad} a elección` : z.nombre))
    .join(", ");
}
