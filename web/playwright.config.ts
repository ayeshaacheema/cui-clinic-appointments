import { defineConfig } from "@playwright/test";

// Own ports, so the test never touches a server you already have open.
// The API keeps data in memory, so every run starts clean.
const WEB = "http://localhost:3100";
const API = "http://localhost:4100";

export default defineConfig({
  testDir: "./e2e",
  reporter: "list",
  use: { baseURL: WEB, channel: "chrome", trace: "retain-on-failure" },
  webServer: [
    {
      command: "node server.js",
      cwd: "../api",
      url: `${API}/api/v1/health`,
      env: { PORT: "4100", LOG_LEVEL: "silent" },
    },
    {
      command: "npm run build && npm run start -- -p 3100",
      url: WEB,
      timeout: 240_000,
      env: {
        API_BASE_URL: API,
        NEXTAUTH_URL: WEB,
        NEXTAUTH_SECRET: "only-for-the-e2e-test",
        LOG_LEVEL: "silent",
      },
    },
  ],
});
