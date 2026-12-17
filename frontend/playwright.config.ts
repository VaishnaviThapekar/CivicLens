import { defineConfig } from "@playwright/test";
import fs from "fs";

const localChromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const useLocalChrome = !process.env.CI && process.platform === "win32" && fs.existsSync(localChromePath);

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000",
    headless: true,
    viewport: { width: 1280, height: 800 },
    ...(useLocalChrome
      ? {
          launchOptions: {
            executablePath: localChromePath,
          },
        }
      : {}),
  },
});
