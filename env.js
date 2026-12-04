// MIRS Runtime Configuration (Keys are 100% hidden on Vercel Server via /api/sb)
Object.defineProperty(window, 'MIRS_CONFIG', {
  value: Object.freeze({
    PROXY_MODE: true,
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    INSURANCE_API_URL: "/api/check-chi",
    DEFAULT_PHARMACY_CODE: "PH1",
    DEFAULT_PHARMACY_NAME: "MONO Insurance Pharmacy"
  }),
  writable: false,
  configurable: false
});
