import { expect, test } from "@playwright/test";

test.describe("Mechatronics Bench E2E & Responsive Flow", () => {
  test("authenticates, audits responsive navigation, tests Skill Tree + AI Copilot, and persists Settings + JSON Export", async ({
    page,
  }) => {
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

    // Zero horizontal overflow check on Dashboard
    const dashNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1
    );
    expect(dashNoOverflow).toBe(true);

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

    // 2. Skill Tree responsive switcher
    await page.goto("/tree");
    if (isDesktop) {
      await expect(page.getByRole("button", { name: /Zoom in/i })).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "P0" })).toBeVisible();
    }
    const treeNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1
    );
    expect(treeNoOverflow).toBe(true);

    // 3. Lesson Workspace + Context-Aware AI Copilot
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

    // 4. Settings persistence + JSON Backup Export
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
  });
});
