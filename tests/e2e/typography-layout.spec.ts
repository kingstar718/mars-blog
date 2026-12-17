import { expect, test, type Locator, type Page } from "@playwright/test";

type Rect = { x: number; y: number; width: number; height: number };

const overlaps = (first: Rect, second: Rect) =>
  first.x < second.x + second.width &&
  first.x + first.width > second.x &&
  first.y < second.y + second.height &&
  first.y + first.height > second.y;

async function mockSession(page: Page) {
  await page.route("**/api/auth/session", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authenticated: true }),
    })
  );
  await page.route("**/api/views/total", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ total: 1234 }),
    })
  );
  await page.route("**/api/comments**", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ comments: [] }),
    })
  );
}

async function postPaths(page: Page) {
  await page.goto("/posts/", { waitUntil: "networkidle" });
  return page
    .locator('main a[href^="/posts/"]')
    .evaluateAll(links => [
      ...new Set(
        links
          .map(link => link.getAttribute("href"))
          .filter((href): href is string => Boolean(href))
      ),
    ]);
}

async function openPostWith(page: Page, selector: string) {
  for (const path of await postPaths(page)) {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    if (response?.ok() && (await page.locator(selector).count()) > 0) {
      return path;
    }
  }
  return null;
}

async function typography(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate(element => {
      const style = getComputedStyle(element);
      return {
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing,
      };
    });
}

async function hitsExpandedArea(locator: Locator) {
  return locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top - 3
    );
    return hit === element || element.contains(hit);
  });
}

test("reading and inline editor use the same typography metrics", async ({
  page,
}) => {
  await mockSession(page);
  await page.route("**/api/content/**", route =>
    route.fulfill({
      status: 200,
      contentType: "text/markdown",
      body: "---\ntitle: 测试\npubDatetime: 2026-12-16T10:00:00Z\n---\n正文段落。",
    })
  );

  const path = await openPostWith(page, "[data-post-body] p");
  test.skip(!path, "需要本地同步文章内容");
  if (!path) return;

  const reading = await typography(page, "[data-post-body] p");
  await expect(page.locator("html")).toHaveAttribute("data-session", "1");
  await page.locator("#edit-post").click();
  await expect(page.locator("[data-post-editor-slot] textarea")).toBeVisible();

  const editing = await typography(page, "[data-post-editor-slot] textarea");
  expect(editing).toEqual(reading);
});

test("blockquote keeps heti margins and stays within the reading column", async ({
  page,
}) => {
  const path = await openPostWith(page, "[data-post-body] blockquote");
  test.skip(!path, "需要带引用块的本地文章");
  if (!path) return;

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path, { waitUntil: "networkidle" });

    const metrics = await page.evaluate(() => {
      const body = document.querySelector("[data-post-body]");
      const quote = document.querySelector("[data-post-body] blockquote");
      if (!(body instanceof HTMLElement) || !(quote instanceof HTMLElement)) {
        return null;
      }
      const bodyRect = body.getBoundingClientRect();
      const quoteRect = quote.getBoundingClientRect();
      const style = getComputedStyle(quote);
      return {
        bodyLeft: bodyRect.left,
        bodyWidth: bodyRect.width,
        quoteLeft: quoteRect.left,
        quoteWidth: quoteRect.width,
        marginTop: style.marginTop,
        marginRight: style.marginRight,
        marginBottom: style.marginBottom,
        marginLeft: style.marginLeft,
        documentWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });

    expect(metrics).not.toBeNull();
    expect(metrics!.marginTop).toBe("12px");
    expect(metrics!.marginRight).toBe("32px");
    expect(metrics!.marginBottom).toBe("24px");
    expect(metrics!.marginLeft).toBe("32px");
    expect(metrics!.quoteLeft - metrics!.bodyLeft).toBeCloseTo(32, 0);
    expect(metrics!.quoteWidth).toBeCloseTo(metrics!.bodyWidth - 64, 0);
    expect(metrics!.documentWidth).toBeLessThanOrEqual(metrics!.clientWidth);
  }
});

test("desktop TOC stays collapsed by default and expands without overlap", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  const path = await openPostWith(page, "#toc-sidebar:not([data-toc-empty])");
  test.skip(!path, "需要带目录的本地文章");
  if (!path) return;

  await page.evaluate(() => localStorage.removeItem("toc-pinned"));
  await page.reload({ waitUntil: "networkidle" });

  const readToc = () =>
    page.evaluate(() => {
      const sidebar = document.querySelector("#toc-sidebar");
      const label = sidebar?.querySelector(".toc-label");
      const collapsed = sidebar?.querySelector(".toc-collapsed-label");
      const pin = sidebar?.querySelector("#toc-pin");
      const firstLink = sidebar?.querySelector("[data-toc-link]");
      if (
        !(sidebar instanceof HTMLElement) ||
        !(label instanceof HTMLElement) ||
        !(collapsed instanceof HTMLElement) ||
        !(pin instanceof HTMLElement) ||
        !(firstLink instanceof HTMLElement)
      ) {
        return null;
      }
      const rect = (element: HTMLElement): Rect => {
        const value = element.getBoundingClientRect();
        return {
          x: value.x,
          y: value.y,
          width: value.width,
          height: value.height,
        };
      };
      return {
        pinned: sidebar.dataset.pinned,
        labelWidth: rect(label).width,
        labelOpacity: getComputedStyle(label).opacity,
        collapsedHeight: rect(collapsed).height,
        pin: rect(pin),
        firstLink: rect(firstLink),
      };
    });

  const collapsed = await readToc();
  expect(collapsed).not.toBeNull();
  expect(collapsed!.pinned).toBe("false");
  expect(collapsed!.labelWidth).toBe(0);
  expect(collapsed!.labelOpacity).toBe("0");
  expect(collapsed!.collapsedHeight).toBeGreaterThan(0);

  await page.locator("#toc-sidebar").hover();
  await expect
    .poll(async () => (await readToc())?.labelWidth ?? 0)
    .toBeGreaterThan(0);

  const expanded = await readToc();
  expect(expanded).not.toBeNull();
  expect(expanded!.labelOpacity).toBe("1");
  expect(expanded!.pin.width).toBeGreaterThanOrEqual(24);
  expect(expanded!.pin.height).toBeGreaterThanOrEqual(24);
  expect(expanded!.firstLink.height).toBeGreaterThanOrEqual(24);
  expect(overlaps(expanded!.pin, expanded!.firstLink)).toBe(false);

  await page.locator("#toc-pin").click();
  await page.mouse.move(0, 0);
  expect((await readToc())!.pinned).toBe("true");
  expect((await readToc())!.labelWidth).toBeGreaterThan(0);
  await expect(page.locator("#toc-pin")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("mobile TOC disclosure opens and closes, with an expanded hit area", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const path = await openPostWith(page, "#toc-sidebar:not([data-toc-empty])");
  test.skip(!path, "需要带目录的本地文章");
  if (!path) return;

  const button = page.locator("button[data-disclosure]");
  const panel = page.locator("#post-toc-panel");
  await expect(button).toBeVisible();
  await expect(panel).toBeHidden();

  expect(await hitsExpandedArea(button)).toBe(true);
  expect(await hitsExpandedArea(page.locator('header a[href="/"]'))).toBe(true);

  await button.click();
  await expect(panel).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await panel.locator("a").first().click();
  await expect(panel).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("comment form aligns to the reading column", async ({ page }) => {
  const path = await openPostWith(page, "#comment-form .field-frame");
  test.skip(!path, "需要本地文章");
  if (!path) return;

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path, { waitUntil: "networkidle" });

    const metrics = await page.evaluate(() => {
      const body = document.querySelector("[data-post-body]");
      const frame = document.querySelector("#comment-form .field-frame");
      if (!(body instanceof HTMLElement) || !(frame instanceof HTMLElement)) {
        return null;
      }
      const bodyRect = body.getBoundingClientRect();
      const frameRect = frame.getBoundingClientRect();
      return {
        bodyLeft: bodyRect.left,
        bodyWidth: bodyRect.width,
        frameLeft: frameRect.left,
        frameWidth: frameRect.width,
        documentWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });

    expect(metrics).not.toBeNull();
    expect(metrics!.frameLeft).toBeCloseTo(metrics!.bodyLeft, 0);
    expect(metrics!.frameWidth).toBeCloseTo(metrics!.bodyWidth, 0);
    expect(metrics!.documentWidth).toBeLessThanOrEqual(metrics!.clientWidth);

    if (width === 390) {
      const submit = page.locator('#comment-form button[type="submit"]');
      await submit.scrollIntoViewIfNeeded();
      expect(await hitsExpandedArea(submit)).toBe(true);
    }
  }
});

test("supported widths do not overflow the page", async ({ page }) => {
  const postPath = await openPostWith(page, "[data-post-body]");
  const paths = [
    "/",
    "/posts/",
    "/notes/",
    "/search/",
    "/login/",
    ...(postPath ? [postPath] : []),
  ];

  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path, { waitUntil: "networkidle" });
      const sizes = await page.evaluate(() => ({
        documentWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        bodyWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth,
      }));
      expect(sizes.documentWidth, `${path} @ ${width}px`).toBeLessThanOrEqual(
        sizes.clientWidth
      );
      expect(sizes.bodyWidth, `${path} @ ${width}px`).toBeLessThanOrEqual(
        sizes.bodyClientWidth
      );
    }
  }
});

test("wide content scrolls locally without pushing the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });

  const tablePath = await openPostWith(page, ".table-scroll table");
  if (tablePath) {
    const table = await page.evaluate(() => {
      const wrapper = document.querySelector(".table-scroll");
      if (!(wrapper instanceof HTMLElement)) return null;
      const rect = wrapper.getBoundingClientRect();
      return {
        right: rect.right,
        overflowX: getComputedStyle(wrapper).overflowX,
        scrollWidth: wrapper.scrollWidth,
        clientWidth: wrapper.clientWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    expect(table).not.toBeNull();
    expect(table!.overflowX).toBe("auto");
    expect(table!.right).toBeLessThanOrEqual(table!.viewportWidth + 1);
    expect(table!.scrollWidth).toBeGreaterThan(table!.clientWidth);
  }

  const codePath = await openPostWith(page, ".astro-code");
  if (codePath) {
    const code = await page.evaluate(() => {
      const block = document.querySelector(".astro-code");
      if (!(block instanceof HTMLElement)) return null;
      const rect = block.getBoundingClientRect();
      return {
        right: rect.right,
        overflowX: getComputedStyle(block).overflowX,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    expect(code).not.toBeNull();
    expect(code!.overflowX).toBe("auto");
    expect(code!.right).toBeLessThanOrEqual(code!.viewportWidth + 1);
  }
});
