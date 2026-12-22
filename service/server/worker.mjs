import api from "./api.mjs";
import files from "inline-assets";
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path.startsWith("/api/"))
      return api(req, {
        DB: env.DB,
        ADMIN_EMAIL: env.ADMIN_EMAIL,
        RELAY_KEY: env.RELAY_KEY,
        MAIL_CONFIG_KEY: env.MAIL_CONFIG_KEY,
        BREVO_API_KEY: env.BREVO_API_KEY,
        RESEND_API_KEY: env.RESEND_API_KEY,
        MAIL_FROM: env.MAIL_FROM,
        APP_URL: env.APP_URL,
        mail: env.mail,
      });
    const key = Object.hasOwn(files, path) ? path : "/index.html";
    const [type, data] = files[key];
    return new Response(
      Uint8Array.from(atob(data), (x) => x.charCodeAt(0)),
      {
        headers: {
          "Content-Type": type,
          "Cache-Control":
            key === "/index.html" ? "no-cache" : "public,max-age=1800",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy":
            "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
        },
      },
    );
  },
};
