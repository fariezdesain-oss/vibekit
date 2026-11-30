# Matriks Kompatibilitas Harness MCP — VibeKit

Dokumen ini mencatat dukungan transport Streamable HTTP, autentikasi Bearer header, hasil uji `tools/list`, serta fallback jembatan `mcp-remote` untuk tiap agent harness.

## Spesifikasi Endpoint VibeKit
- **URL Bearer Token:** `https://<domain>/api/mcp` (`vibekit`) dan `https://<domain>/api/designkit/mcp` (`designkit`) — lokal: `http://localhost:3000/api/mcp`
- **URL OAuth 2.1 (Konektor Cloud / Single-Connector):** `https://<domain>/api/oauth/all/mcp` (gabungan 28 tool VibeKit + DesignKit), `https://<domain>/api/oauth/mcp`, dan `https://<domain>/api/oauth/designkit/mcp`
- **Transport:** MCP Streamable HTTP (`stateless`, `enableJsonResponse: true`, `maxDuration = 300`)
- **Header Wajib:**
  - `Authorization: Bearer vk_<token>` (atau `Bearer vko_<oauth_access_token>` untuk endpoint OAuth)
  - `Content-Type: application/json`
  - `Accept: application/json, text/event-stream`

## Matriks Kompatibilitas (§19.3)

| Harness | Transport Didukung | Header `Authorization` | Hasil `tools/list` | Dua Server Terdaftar Bersamaan (`vibekit` + `designkit`) | Catatan / Jembatan |
|---|---|---|---|---|---|
| `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`) | Streamable HTTP | Ya (`Bearer vk_...`) | Lulus (`tests/integration/mcp-auth.test.ts` & `designkit-mcp-auth.test.ts`) | Lulus otomatis (scope isolation 403/200) | Terverifikasi lokal secara otomatis |
| Claude Code | HTTP (`--transport http`) | Ya (`--header`) | Menunggu uji deploy staging/produksi | Menunggu uji deploy | Tambah `vibekit` (`/api/mcp`) dan `designkit` (`/api/designkit/mcp`) dengan token dual-scope |
| Codex CLI | HTTP (`[mcp_servers.vibekit]`) | Ya (bearer token / env var) | Menunggu uji deploy staging/produksi | Menunggu uji deploy | Tambah `[mcp_servers.designkit]` memakai token yang sama |
| Antigravity (CLI / IDE) | Streamable HTTP / stdio bridge | Ya | Menunggu uji deploy staging/produksi | Menunggu uji deploy | Daftarkan dua server MCP (`vibekit` & `designkit`) |
| IDE lain (Cursor / VS Code / Windsurf) | HTTP / `mcp-remote` | Bervariasi per versi | Menunggu uji deploy staging/produksi | Menunggu uji deploy | Gunakan dua entri `mcp-remote --transport http-only` |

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

