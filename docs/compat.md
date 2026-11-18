# Matriks Kompatibilitas Harness MCP — VibeKit

Dokumen ini mencatat dukungan transport Streamable HTTP, autentikasi Bearer header, hasil uji `tools/list`, serta fallback jembatan `mcp-remote` untuk tiap agent harness.

## Spesifikasi Endpoint VibeKit
- **URL:** `https://<domain>/api/mcp` (lokal: `http://localhost:3000/api/mcp`)
- **Transport:** MCP Streamable HTTP (`stateless`, `enableJsonResponse: true`)
- **Header Wajib:**
  - `Authorization: Bearer vk_<token>`
  - `Content-Type: application/json`
  - `Accept: application/json, text/event-stream`

## Matriks Kompatibilitas (§19.3)

| Harness | Transport Didukung | Header `Authorization` | Hasil `tools/list` | Catatan / Jembatan |
|---|---|---|---|---|
| `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`) | Streamable HTTP | Ya (`Bearer vk_...`) | Lulus (`tests/integration/mcp-auth.test.ts`) | Terverifikasi lokal secara otomatis |
| Claude Code | HTTP (`--transport http`) | Ya (`--header`) | Menunggu uji deploy staging/produksi | Perintah: `claude mcp add --transport http vibekit https://<domain>/api/mcp --header "Authorization: Bearer <TOKEN>"` |
| Codex CLI | HTTP (`[mcp_servers.vibekit]`) | Ya (bearer token / env var) | Menunggu uji deploy staging/produksi | Cek field versi terpasang di `~/.codex/config.toml` |
| Antigravity (CLI / IDE) | Streamable HTTP / stdio bridge | Ya | Menunggu uji deploy staging/produksi | Tambahkan server MCP tipe HTTP di konfigurasi MCP; gunakan `mcp-remote` jika versi harness hanya mendukung stdio |
| IDE lain (Cursor / VS Code / Windsurf) | HTTP / `mcp-remote` | Bervariasi per versi | Menunggu uji deploy staging/produksi | Gunakan jembatan `mcp-remote` bila HTTP header belum didukung |

## Jembatan `mcp-remote` (Fallback Stdio)
Jika harness belum mendukung Streamable HTTP remote atau custom header `Authorization` secara langsung, gunakan jembatan stdio resmi:

```bash
npx -y mcp-remote https://<domain>/api/mcp --transport http-only --header "Authorization: Bearer <TOKEN>"
```

Contoh konfigurasi JSON (Cursor / Claude Desktop / IDE berbasis stdio):
```json
{
  "mcpServers": {
    "vibekit": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://<domain>/api/mcp",
        "--transport",
        "http-only",
        "--header",
        "Authorization: Bearer vk_..."
      ]
    }
  }
}
```

