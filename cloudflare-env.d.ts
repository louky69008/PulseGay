declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    PULSEGAY_MODERATOR_EMAIL?: string;
    PULSEGAY_OWNER_EMAIL?: string;
    PULSEGAY_SESSION_SECRET?: string;
    BREVO_API_KEY?: string;
    PULSEGAY_MAIL_FROM?: string;
    PULSEGAY_PUBLIC_URL?: string;
    PULSEGAY_REQUIRE_VERIFIED_EMAIL?: string;
    PULSEGAY_DESIGNER_PREVIEW?: string;
  }
}
