import { expect, test } from "@playwright/test";

const ROUTE_ASSERTIONS: Array<{ path: string; readyText: RegExp }> = [
  { path: "/", readyText: /Curriculum Mastery Index/i },
  { path: "/tree", readyText: /All Projects|Phase 0/i },
  { path: "/node/node_p1_mosfet_switching", readyText: /^High-Current MOSFET Switching/i },
  { path: "/inventory", readyText: /Hardware Inventory & BOM Matcher/i },
  { path: "/reviews", readyText: /FSRS v6 Revision Hub/i },
  { path: "/log", readyText: /Personal Engineering Log/i },
  { path: "/settings", readyText: /Bench Configuration & Curriculum CMS/i },
];

test.describe("Mechatronics Bench E2E, Persistence & Responsive Flow", () => {
  test("authenticates, audits 0px overflow across all routes, and persists Settings + Inventory + Curriculum CMS edits across reloads", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
    const isDesktop = viewport.width >= 1024;

    // 1. Login flow
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel(/Bench Passcode/i).fill("e2e-bench-password");
    await page
      .getByRole("button", { name: /Unlock Engineering Bench/i })
      .click();

    await expect(page.getByText(/Curriculum Mastery Index/i)).toBeVisible();
    await expect(page.getByText(/Multi-Pillar Competency Radar/i)).toBeVisible();
    await expect(
      page.getByRole("img", { name: /CMI and Pillar Growth Timeline/i })
    ).toBeVisible();
    await expect(page.getByText(/Hardware Badges/i)).toBeVisible();

    if (isDesktop) {
      await expect(
        page.getByRole("navigation", { name: "Primary" })
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Mobile navigation" })
      ).toBeHidden();
    } else {
      await expect(
        page.getByRole("navigation", { name: "Mobile navigation" })
      ).toBeVisible();

      await page.getByRole("button", { name: /Open navigation menu/i }).click();
      const drawer = page.getByRole("dialog", { name: "Navigation drawer" });
      await expect(drawer).toBeVisible();
      await page.getByRole("button", { name: /Close navigation menu/i }).click();
      await expect(drawer).toBeHidden();
    }

    // 2. Zero horizontal overflow audit across ALL 7 routes & PWA icons reachable
    const iconRes = await page.request.get("/pwa-192x192.png");
    expect(iconRes.status()).toBe(200);
    const appleIconRes = await page.request.get("/apple-touch-icon.png");
    expect(appleIconRes.status()).toBe(200);

    for (const route of ROUTE_ASSERTIONS) {
      await page.goto(route.path);
      await expect(page.locator("main").getByText(route.readyText).first()).toBeVisible();
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1
      );
      expect(noOverflow, `Horizontal overflow detected on ${route.path}`).toBe(true);
    }

    // 3. Skill Tree responsive switcher
    await page.goto("/tree");
    if (isDesktop) {
      await expect(page.getByRole("button", { name: /Zoom in/i })).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "P0" })).toBeVisible();
    }

    // 4. Lesson Workspace + Context-Aware AI Copilot
    await page.goto("/node/node_p1_mosfet_switching");
    await expect(
      page.getByRole("heading", { name: /High-Current MOSFET Switching/i })
    ).toBeVisible();

    await page
      .getByRole("button", { name: /Open Context-Aware AI Copilot/i })
      .click();
    const banner = page.getByTestId("copilot-context-banner");
    await expect(banner).toContainText(/High-Current MOSFET/i);
    await expect(banner).toContainText(/schematic tab/i);

    await page
      .getByRole("button", { name: /What safety rules apply before power-on\?/i })
      .click();
    await expect(
      page.getByText(/Pre-Power Safety Checklist/i)
    ).toBeVisible();

    await page.getByRole("button", { name: /Close AI Copilot/i }).click();

    // 5. Inventory BOM quantity increment -> Save BOM -> reload persists from MongoDB
    await page.goto("/inventory");
    await expect(
      page.getByRole("heading", { name: /Hardware Inventory & BOM Matcher/i })
    ).toBeVisible();
    const incBtn = page.getByRole("button", { name: /^Increase /i }).first();
    await expect(incBtn).toBeVisible();
    const qtyCounter = incBtn.locator("xpath=preceding-sibling::span[1]");
    const qtyBefore = Number((await qtyCounter.textContent())?.trim() ?? "0");
    await incBtn.click();
    await expect(qtyCounter).toHaveText(String(qtyBefore + 1));
    await expect(page.getByText(/Unsaved changes/i)).toBeVisible();

    await page.getByRole("button", { name: /Save BOM/i }).click();
    await expect(page.getByText(/Desk BOM saved to MongoDB/i)).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Hardware Inventory & BOM Matcher/i })
    ).toBeVisible();
    const reloadedCounter = page
      .getByRole("button", { name: /^Increase /i })
      .first()
      .locator("xpath=preceding-sibling::span[1]");
    await expect(reloadedCounter).toHaveText(String(qtyBefore + 1));

    // 6. Settings persistence + JSON Backup Export + Curriculum CMS edit -> reload
    await page.goto("/settings");
    const goalInput = page.getByLabel(/Daily Goal \(minutes\)/i);
    await goalInput.fill("75");
    await page.getByRole("button", { name: /Save Settings/i }).click();
    await expect(page.getByText(/Settings saved\./i)).toBeVisible();

    await page.reload();
    await expect(page.getByLabel(/Daily Goal \(minutes\)/i)).toHaveValue("75");

    await page.getByRole("button", { name: /Download JSON Backup/i }).click();
    await expect(
      page.getByText(/Exported 30 progress records/i)
    ).toBeVisible();

    // Edit Study Module & Resource in MongoDB CMS and verify persistence on Lesson route
    await page.getByRole("tab", { name: /Study Modules & Resources/i }).click();
    const titleInput = page.getByLabel(/Module Title/i);
    await expect(titleInput).toBeVisible();
    const originalTitle = await titleInput.inputValue();
    await titleInput.fill("E2E Edited Module Title");
    await page.getByRole("button", { name: /Save Module/i }).click();
    await expect(page.getByText(/Saved "E2E Edited Module Title"/i)).toBeVisible();

    await page.goto("/node/node_p0_soldering");
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "E2E Edited Module Title" })
    ).toBeVisible();

    // Restore original module title cleanly for subsequent runs
    await page.goto("/settings");
    await page.getByRole("tab", { name: /Study Modules & Resources/i }).click();
    await page.getByLabel(/Module Title/i).fill(originalTitle);
    await page.getByRole("button", { name: /Save Module/i }).click();
    await expect(
      page.getByText(
        new RegExp(
          `Saved "${originalTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`
        )
      )
    ).toBeVisible();
  });
});
