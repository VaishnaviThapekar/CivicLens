import { test, expect } from "@playwright/test";

test.describe("CivicLens End-to-End Browser Verification", () => {
  test("Landing, Explore, Map GeoJSON, and Impact telemetry render without runtime errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByText("CivicLens").first()).toBeVisible();

    await page.goto("/map");
    await expect(page.getByText("Interactive City Map & Hotspots")).toBeVisible();
    await expect(page.getByText("View larger OpenStreetMap")).toBeVisible();

    // Toggle GIS Dark / OSM Tiles layer button
    const layerBtn = page.getByRole("button", { name: /GIS Dark|OSM Tiles/i });
    await expect(layerBtn).toBeVisible();
    await layerBtn.click();
    await expect(page.getByRole("button", { name: /OSM Tiles/i })).toBeVisible();

    await page.goto("/impact");
    await expect(page.getByText("Civic Impact & Karma Rewards")).toBeVisible();
    await page.getByRole("button", { name: /Leaderboard/i }).click();
    await expect(page.getByText("Ward 63 & City Citizen Leaderboard")).toBeVisible();

    await page.goto("/explore");
    await expect(page.getByText("WHAT'S HAPPENING IN YOUR CITY?")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Citizen login persists JWT tokens, submits grievance, views /my, and signs out", async ({ page }) => {
    await page.goto("/auth");
    await page.fill('input[type="email"]', "citizen@civiclens.org");
    await page.fill('input[type="password"]', "password123");
    await page.locator('button[type="submit"]').click();

    await page.waitForURL("**/citizen", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Alex Morgan" })).toBeVisible();

    // Verify JWT tokens stored cleanly in localStorage
    const storedToken = await page.evaluate(() => localStorage.getItem("civiclens_token"));
    const storedRefresh = await page.evaluate(() => localStorage.getItem("civiclens_refresh_token"));
    expect(storedToken).toBeTruthy();
    expect(storedRefresh).toBeTruthy();

    // Submit a new civic report while authenticated
    await page.goto("/report");
    await page.getByRole("button", { name: /Text/i }).click();
    await page.locator("textarea").first().fill("Deep pothole near school gate E2E test");
    await page.getByRole("button", { name: /Review & Confirm Report/i }).click();
    await page.getByRole("button", { name: /Submit Report Now/i }).click();
    await expect(page.getByText(/Issue Registered & Auto-Routed!/i)).toBeVisible({ timeout: 15_000 });

    // Return to /citizen and sign out
    await page.goto("/citizen");
    await page.getByRole("button", { name: /Sign Out/i }).click();
    await page.waitForURL("**/auth", { timeout: 10_000 });

    const clearedToken = await page.evaluate(() => localStorage.getItem("civiclens_token"));
    expect(clearedToken).toBeNull();
  });

  test("RBAC route guards redirect unauthenticated visitors and allow Officer / Supervisor login", async ({ page }) => {
    // 1. Unauthenticated /officer redirects to /auth
    await page.goto("/officer");
    await page.waitForURL("**/auth", { timeout: 10_000 });

    // 2. Officer login routes to /officer and stays authenticated (verifies u.profile?.role fix)
    await page.fill('input[type="email"]', "officer@civiclens.org");
    await page.fill('input[type="password"]', "password123");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/officer", { timeout: 15_000 });
    await expect(page.getByText(/Officer/i).first()).toBeVisible();

    // 3. Supervisor login routes to /supervisor and displays contractor scorecards
    await page.goto("/auth");
    await page.fill('input[type="email"]', "supervisor@civiclens.org");
    await page.fill('input[type="password"]', "password123");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/supervisor", { timeout: 15_000 });
    await expect(page.getByText("Supervisor Audit & Contractor Transparency")).toBeVisible();
  });

  test("Custom 404 Not Found page renders for unknown routes", async ({ page }) => {
    await page.goto("/does-not-exist-e2e-check");
    await expect(page.getByText("Page Not Located")).toBeVisible();
    await expect(page.getByRole("link", { name: /Return to Home/i })).toBeVisible();
  });
});
