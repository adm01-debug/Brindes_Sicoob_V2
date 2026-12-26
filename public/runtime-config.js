/*
 * Config de runtime + compatibilidade com bundles antigos (PLC-39).
 *
 * Antes este código era inline no index.html, o que obrigava o CSP a liberar
 * `script-src 'unsafe-inline'` — anulando a proteção contra injeção de script.
 * Como o arquivo é servido da própria origem, o CSP pode usar 'self' e continuar
 * funcionando. Precisa rodar ANTES do módulo de entrada: a tag no HTML é clássica
 * e sem `defer`.
 */
function normalizePortalEnv(value) {
  return value && !value.startsWith('%VITE_') ? value : undefined;
}

var __portalSicoobRuntimeConfig = {
  url: normalizePortalEnv("%VITE_SUPABASE_URL%"),
  publishableKey: normalizePortalEnv("%VITE_SUPABASE_PUBLISHABLE_KEY%")
};

window.__PORTAL_SICOOB_RUNTIME_CONFIG__ = __portalSicoobRuntimeConfig;

// Bundles antigos minificados acessavam SUPABASE_URL como identificador global nu
// dentro de módulos; `var` no escopo global cria um binding real, o que
// `window.SUPABASE_URL = ...` sozinho não garante para módulos.
var SUPABASE_URL = __portalSicoobRuntimeConfig.url || '';
var SUPABASE_PUBLISHABLE_KEY = __portalSicoobRuntimeConfig.publishableKey || '';
var SUPABASE_ANON_KEY = __portalSicoobRuntimeConfig.publishableKey || '';

window.SUPABASE_URL = SUPABASE_URL;
window.SUPABASE_PUBLISHABLE_KEY = SUPABASE_PUBLISHABLE_KEY;
window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
