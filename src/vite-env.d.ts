/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Cloudflare R2 등 미디어 공개 주소 (선택). 예: https://media.example.com */
  readonly VITE_MEDIA_BASE?: string;
}
