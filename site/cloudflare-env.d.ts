declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ARCHIVE_OWNER_EMAIL?: string;
    ARCHIVE_GITHUB_DISPATCH_TOKEN?: string;
  }
}
