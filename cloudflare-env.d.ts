declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    PULSEGAY_MODERATOR_EMAIL?: string;
    PULSEGAY_OWNER_EMAIL?: string;
    /** "true" = aperçu concepteur sans compte (local uniquement). */
    PULSEGAY_DESIGNER_PREVIEW?: string;
    PULSEGAY_SESSION_SECRET?: string;
    BREVO_API_KEY?: string;
    PULSEGAY_MAIL_FROM?: string;
    PULSEGAY_PUBLIC_URL?: string;
    PULSEGAY_REQUIRE_VERIFIED_EMAIL?: string;
    /** "true" uniquement derrière l’edge Sites qui injecte les headers OAI. */
    PULSEGAY_TRUST_OAI_HEADERS?: string;
    TENOR_API_KEY?: string;
    /** Clé secrète Stripe (sk_test_… ou sk_live_…). */
    STRIPE_SECRET_KEY?: string;
    /** Secret du webhook Stripe (whsec_…). */
    STRIPE_WEBHOOK_SECRET?: string;
  }
}
