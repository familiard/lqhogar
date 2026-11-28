/** Activar SOLAMENTE cuando LA QUEÑA CONTROL y su API segura estén operativos.
 * No cargar token de administrador, service_role ni claves secretas en el frontend.
 */
export const conexion = Object.freeze({
  business_id: 'hogar',
  conectada: false,
  public_api_base: null,
  timeout_ms: 8000,
  // API prevista: GET /public/tiendas/hogar, retorna el JSON del contrato público.
});
