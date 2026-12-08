declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TA_ACCESS_CODE_C?: string;
    TA_ACCESS_CODE_D?: string;
    TA_ACCESS_CODE_E?: string;
    SESSION_SECRET?: string;
  }
}
