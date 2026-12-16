import { expect, test, type Page } from "@playwright/test";

type SessionMode = "reader" | "editor";
type Rect = { x: number; y: number; width: number; height: number };

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const overlaps = (first: Rect, second: Rect) =>
  first.x < second.x + second.width &&
  first.x + first.width > second.x &&
  first.y < second.y + second.height &&
  first.y + first.height > second.y;

const centerX = (rect: Rect) => rect.x + rect.width / 2;
const centerY = (rect: Rect) => rect.y + rect.height / 2;

async function mockSession(page: Page, mode: SessionMode) {
  const editing = mode === "editor";

  await page.route("**/api/auth/session", route =>
    route.fulfill({
      status: editing ? 200 : 401,
      contentType: "application/json",
      body: JSON.stringify({ authenticated: editing }),
    })
  );
  await page.route("**/api/views/total", route =>
    route.fulfill({
      status: editing ? 200 : 401,
      contentType: "application/json",
      body: JSON.stringify(
        editing ? { total: 1234 } : { error: "unauthorized" }
      ),
    })
  );
}

async function measureFooter(page: Page) {
  return page.evaluate(() => {
    const readRect = (element: Element | null): Rect | null => {
      if (!(element instanceof HTMLElement)) return null;
      const rect = element.getBoundingClientRect();
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      };
    };

    const footer = document.querySelector("footer");
    const copyright = document.querySelector(
      "footer > div > span:first-of-type"
    );
    const totalViews = document.querySelector("#total-views");
    const actions = document.querySelector("#footer-actions");

    const display = (element: Element | null) =>
      element instanceof HTMLElement ? getComputedStyle(element).display : null;

    return {
      footer: readRect(footer),
      copyright: readRect(copyright),
      totalViews: readRect(totalViews),
      actions: readRect(actions),
      totalViewsDisplay: display(totalViews),
      actionsDisplay: display(actions),
      documentWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
}

for (const viewport of viewports) {
  for (const mode of ["reader", "editor"] as const) {
    test(`${mode} footer layout at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await mockSession(page, mode);
      await page.goto("/", { waitUntil: "networkidle" });

      if (mode === "editor") {
        await expect(page.locator("#total-views")).toBeVisible();
        await expect(page.locator("#footer-actions")).toBeVisible();
        await expect(page.locator("#total-views")).toHaveText("1234 次访问");
        await expect(page.locator("#logout")).toBeVisible();
      } else {
        await expect(page.locator("#total-views")).toBeHidden();
        await expect(page.locator("#footer-actions")).toBeHidden();
      }

      const metrics = await measureFooter(page);
      expect(metrics.footer).not.toBeNull();
      expect(metrics.copyright).not.toBeNull();

      const footer = metrics.footer!;
      const copyright = metrics.copyright!;

      expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.clientWidth);
      expect(
        Math.abs(centerX(copyright) - centerX(footer))
      ).toBeLessThanOrEqual(1);

      if (mode === "reader") {
        expect(metrics.totalViewsDisplay).toBe("none");
        expect(metrics.actionsDisplay).toBe("none");
        return;
      }

      expect(metrics.totalViews).not.toBeNull();
      expect(metrics.actions).not.toBeNull();

      const totalViews = metrics.totalViews!;
      const actions = metrics.actions!;

      expect(overlaps(copyright, totalViews)).toBe(false);
      expect(overlaps(copyright, actions)).toBe(false);
      expect(overlaps(totalViews, actions)).toBe(false);

      if (viewport.name === "desktop") {
        expect(centerX(totalViews)).toBeLessThan(copyright.x);
        expect(centerX(actions)).toBeGreaterThan(copyright.x + copyright.width);
        expect(
          Math.abs(centerY(totalViews) - centerY(copyright))
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(centerY(actions) - centerY(copyright))
        ).toBeLessThanOrEqual(1);
      } else {
        const secondRowTop = Math.min(totalViews.y, actions.y);
        const secondRowLeft = Math.min(totalViews.x, actions.x);
        const secondRowRight = Math.max(
          totalViews.x + totalViews.width,
          actions.x + actions.width
        );

        expect(secondRowTop).toBeGreaterThanOrEqual(
          copyright.y + copyright.height
        );
        expect(
          Math.abs((secondRowLeft + secondRowRight) / 2 - centerX(footer))
        ).toBeLessThanOrEqual(1);
      }
    });
  }
}
