import { expect, test, type Page } from "@playwright/test";

async function scrollCorridorToProgress(page: Page, ratio: number) {
  await page.evaluate((r) => {
    const first = document.querySelector<HTMLElement>(
      '[data-stop-chapter="ankara"]'
    );
    const last = document.querySelector<HTMLElement>(
      '[data-stop-chapter="kars"]'
    );
    if (!first || !last) return;

    const firstCenter =
      first.getBoundingClientRect().top + window.scrollY + first.offsetHeight / 2;
    const lastCenter =
      last.getBoundingClientRect().top + window.scrollY + last.offsetHeight / 2;

    const targetCenter = firstCenter + (lastCenter - firstCenter) * r;
    const targetScrollY = Math.max(0, targetCenter - window.innerHeight / 2);
    window.scrollTo({ top: targetScrollY, behavior: "instant" });
  }, ratio);

  // Give GSAP ScrollTrigger + ticker a couple of animation frames to flush
  await page.waitForTimeout(350);
}

test.describe("Eastern Express Scrollytelling Suite", () => {
  test("initial English default load, metadata, and 6 stop image assets", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const imageResponses: { url: string; status: number }[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.url().includes("/images/stops/")) {
        imageResponses.push({ url: res.url(), status: res.status() });
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Default English language & document title
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Eastern Express/i);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "The Eastern Express"
    );

    // Welcome screen navigation guide (Up/Down arrow icons & J/K shortcuts)
    const heroShortcuts = page.locator("[data-hero-shortcuts]");
    await expect(heroShortcuts).toBeVisible();
    await expect(heroShortcuts).toContainText("How to Navigate");
    await expect(heroShortcuts).toContainText(
      "Up / Down arrows to glide smoothly along the route"
    );
    await expect(heroShortcuts).toContainText(
      "J / K shortcuts to jump to the next or previous station"
    );
    await expect(heroShortcuts.locator("kbd")).toHaveCount(4);
    await expect(heroShortcuts.locator("svg")).toHaveCount(2);

    // SEO & Open Graph metadata
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "/images/og-eastern-express.jpg"
    );
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/site.webmanifest"
    );

    // Skip link & screen-reader live region
    await expect(page.locator('a[href="#journey-corridor"]')).toHaveText(
      "Skip to route"
    );
    await expect(page.locator('[role="status"][aria-live="polite"]')).toBeAttached();

    // SnowCanvas present and non-blocking
    const snowCanvas = page.locator("[data-snow-canvas]");
    await expect(snowCanvas).toBeVisible();
    await expect(snowCanvas).toHaveCSS("pointer-events", "none");

    // Scroll through all 6 stops so lazy images load and verify naturalWidth > 0
    for (const stopId of [
      "ankara",
      "kayseri",
      "sivas",
      "erzincan",
      "erzurum",
      "kars",
    ]) {
      const card = page.locator(`[data-stop-chapter="${stopId}"]`);
      await card.scrollIntoViewIfNeeded();
      const img = card.locator("img");
      await expect
        .poll(async () => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    }

    // All loaded stop image HTTP requests succeeded with 200
    expect(imageResponses.length).toBeGreaterThanOrEqual(6);
    for (const res of imageResponses) {
      expect(res.status, `Image failed: ${res.url}`).toBe(200);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("per-card Türkçeye Çevir / Show Original isolation & stamp preservation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await scrollCorridorToProgress(page, 0);

    const ankaraCard = page.locator('[data-stop-chapter="ankara"]');
    const kayseriCard = page.locator('[data-stop-chapter="kayseri"]');
    const ankaraStamp = page.locator('[data-stamp="ankara"]');

    // Wait for Ankara rubber-stamp inking animation to finish
    await expect
      .poll(async () =>
        ankaraStamp.evaluate((el) => Number(getComputedStyle(el).opacity))
      )
      .toBeGreaterThan(0.95);

    const pinnedBefore = await page
      .locator("[data-pinned-map-panel]")
      .boundingBox();

    // Translate ONLY Ankara card to Turkish
    const ankaraBtn = page.locator('[data-translate-btn="ankara"]');
    await expect(ankaraBtn).toContainText("Türkçeye Çevir");
    await ankaraBtn.click();

    await expect(ankaraBtn).toContainText("Show Original");
    await expect(ankaraCard).toContainText("Gar Saatinin Altında Hareket");
    await expect(ankaraStamp).toContainText("HAREKET 17:55");

    // Stamp remains fully inked (no opacity reset conflict with useLanguageFade)
    const stampOpacityAfter = await ankaraStamp.evaluate((el) =>
      Number(getComputedStyle(el).opacity)
    );
    expect(stampOpacityAfter).toBeGreaterThan(0.95);

    // Kayseri card remains strictly in English
    await expect(kayseriCard).toContainText("Volcanic Shadow Under Moonlight");
    await expect(page.locator('[data-translate-btn="kayseri"]')).toContainText(
      "Türkçeye Çevir"
    );

    // Pinned map stays aligned without jumping
    const pinnedAfter = await page
      .locator("[data-pinned-map-panel]")
      .boundingBox();
    expect(pinnedBefore).not.toBeNull();
    expect(pinnedAfter).not.toBeNull();
    expect(Math.abs(pinnedAfter!.y - pinnedBefore!.y)).toBeLessThan(8);

    // Toggle Ankara back to English
    await ankaraBtn.click();
    await expect(ankaraBtn).toContainText("Türkçeye Çevir");
    await expect(ankaraCard).toContainText("Departure Beneath the Station Clock");
  });

  test("global EN | TR switcher syncs entire UI and resets per-card overrides", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Override Kayseri card locally first
    await page.locator('[data-translate-btn="kayseri"]').click();
    await expect(page.locator('[data-stop-chapter="kayseri"]')).toContainText(
      "Ay Işığında Volkan Gölgesi"
    );

    // Switch globally to Turkish
    await page.locator('[data-lang-btn="tr"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Doğu Ekspresi"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "Nasıl Gezinilir"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "Yukarı / Aşağı ok tuşları"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "J / K kısayolları"
    );
    await expect(page.locator("[data-pinned-map-panel]")).toContainText(
      "Anadolu Demiryolu Hattı"
    );
    await expect(page.locator("[data-elevation-bar]")).toContainText("Mesafe");
    await expect(page.locator("[data-terminus-passport]")).toContainText(
      "Doğu Ekspresi Kış Pasaportu"
    );
    await expect(page.locator('[data-stop-chapter="erzurum"]')).toContainText(
      "İki Bin Metreye Yaklaşan Yayla"
    );

    // Switch globally back to English -> resets all overrides
    await page.locator('[data-lang-btn="en"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "The Eastern Express"
    );
    await expect(page.locator('[data-stop-chapter="kayseri"]')).toContainText(
      "Volcanic Shadow Under Moonlight"
    );
    await expect(page.locator('[data-translate-btn="kayseri"]')).toContainText(
      "Türkçeye Çevir"
    );
  });

  test("scroll progression at 0%, 40%, 60%, 100% updates map, train, telemetry, palette, and passport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    const checkpoints = [0, 0.4, 0.6, 1];
    const dashOffsets: number[] = [];
    const kms: number[] = [];
    const trainXs: number[] = [];
    const pinnedTops: number[] = [];

    for (const ratio of checkpoints) {
      await scrollCorridorToProgress(page, ratio);

      const snapshot = await page.evaluate(() => {
        const pinned = document
          .querySelector("[data-pinned-map-panel]")
          ?.getBoundingClientRect();
        const path = document.querySelector<SVGPathElement>(
          "[data-pinned-map-panel] [data-route-active-path]"
        );
        const train = document.querySelector<SVGGElement>(
          "[data-pinned-map-panel] [data-train-marker]"
        );
        const kmText =
          document.querySelector("[data-pinned-map-panel] [data-telemetry-km]")
            ?.textContent ?? "0";
        const clockText =
          document.querySelector(
            "[data-pinned-map-panel] [data-telemetry-clock]"
          )?.textContent ?? "";
        const sceneBg = getComputedStyle(document.documentElement)
          .getPropertyValue("--scene-bg")
          .trim();

        const transform = train?.getAttribute("transform") ?? "";
        const match = transform.match(/translate\(([-\d.]+),\s*([-\d.]+)\)/);

        return {
          pinnedTop: pinned?.top ?? -999,
          dashOffset: parseFloat(path?.style.strokeDashoffset || "99999"),
          km: parseInt(kmText.replace(/[^\d]/g, ""), 10) || 0,
          trainX: match ? parseFloat(match[1]) : 0,
          clockText,
          sceneBg,
        };
      });

      pinnedTops.push(snapshot.pinnedTop);
      dashOffsets.push(snapshot.dashOffset);
      kms.push(snapshot.km);
      trainXs.push(snapshot.trainX);
    }

    // Pinned left map remains stably pinned near viewport top
    for (const top of pinnedTops) {
      expect(top).toBeGreaterThanOrEqual(-8);
      expect(top).toBeLessThanOrEqual(8);
    }

    // Route strokeDashoffset decreases monotonically as path draws Ankara -> Kars
    expect(dashOffsets[0]).toBeGreaterThan(dashOffsets[1]);
    expect(dashOffsets[1]).toBeGreaterThan(dashOffsets[2]);
    expect(dashOffsets[2]).toBeGreaterThan(dashOffsets[3]);
    expect(dashOffsets[3]).toBeLessThan(20);

    // Locomotive moves steadily eastward (increasing X coordinate)
    expect(trainXs[0]).toBeLessThan(trainXs[1]);
    expect(trainXs[1]).toBeLessThan(trainXs[2]);
    expect(trainXs[2]).toBeLessThan(trainXs[3]);

    // Distance telemetry increases monotonically from ~0 to ~1310 km
    expect(kms[0]).toBeLessThanOrEqual(40);
    expect(kms[1]).toBeGreaterThan(kms[0]);
    expect(kms[2]).toBeGreaterThan(kms[1]);
    expect(kms[3]).toBeGreaterThanOrEqual(1280);

    // Dynamic palette transitioned to Kars dark burgundy-dusk tone
    await page.waitForTimeout(950);
    const karsSceneBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--scene-bg")
        .trim()
    );
    expect(karsSceneBg.toLowerCase()).not.toBe("#0e131b");

    // Terminus passport marks Kars seal stamped and supports PNG ticket download
    const passport = page.locator("[data-terminus-passport]");
    await passport.scrollIntoViewIfNeeded();
    await expect(
      page.locator('[data-passport-seal="kars"]')
    ).toHaveAttribute("data-stamped", "true");

    const downloadPromise = page.waitForEvent("download");
    await page.locator("[data-export-ticket-btn]").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("eastern-express-ticket-en.png");
  });

  test("responsive layout across 1440x900, 1024x768, 768x1024, and 390x844", async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900, expectMobileHud: false },
      { width: 1024, height: 768, expectMobileHud: false },
      { width: 768, height: 1024, expectMobileHud: true },
      { width: 390, height: 844, expectMobileHud: true },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/", { waitUntil: "networkidle" });

      // Prevent horizontal scrollbar at every breakpoint
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);

      const mobileHud = page.locator("[data-mobile-hud]");
      if (vp.expectMobileHud) {
        await expect(mobileHud).toBeVisible();

        // Scroll into corridor so sticky HUD sits at top and verify no collision with switcher
        await page.locator('[data-stop-chapter="ankara"]').scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);

        const switcherBox = await page
          .locator("[data-language-switcher]")
          .boundingBox();
        const mapBtnBox = await page
          .locator("[data-mobile-map-toggle]")
          .boundingBox();

        expect(switcherBox).not.toBeNull();
        expect(mapBtnBox).not.toBeNull();
        // Switcher sits in Row 1; Map toggle sits cleanly below in Row 2
        expect(mapBtnBox!.y).toBeGreaterThanOrEqual(
          switcherBox!.y + switcherBox!.height - 2
        );

        // Expand mobile map slide-down sheet and verify SVG route initialized cleanly
        await page.locator("[data-mobile-map-toggle]").click();
        const sheet = page.locator("[data-mobile-map-sheet]");
        await expect(sheet).toBeVisible();

        const sheetDashArray = await sheet
          .locator("[data-route-active-path]")
          .evaluate((el: SVGPathElement) => parseFloat(el.style.strokeDasharray || "0"));
        expect(sheetDashArray).toBeGreaterThan(100);

        await page.locator("[data-mobile-map-toggle]").click();
        await expect(sheet).toBeHidden();
      } else {
        await expect(mobileHud).toBeHidden();
        await expect(page.locator("[data-pinned-map-panel]")).toBeVisible();
      }
    }
  });

  test("keyboard navigation (J/K), deep-link hash, atmosphere toggles, and reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#stop-erzincan", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);

    // Deep-linked hash lands near Erzincan
    const erzincanBox = await page
      .locator('[data-stop-chapter="erzincan"]')
      .boundingBox();
    expect(erzincanBox).not.toBeNull();
    expect(Math.abs(erzincanBox!.y)).toBeLessThan(650);

    // Press J to glide to Erzurum and update URL hash
    await page.keyboard.press("j");
    await expect
      .poll(() => new URL(page.url()).hash)
      .toBe("#stop-erzurum");

    // Press K to glide back to Erzincan
    await page.keyboard.press("k");
    await expect
      .poll(() => new URL(page.url()).hash)
      .toBe("#stop-erzincan");

    // Toggle Snow Off & back On
    const snowToggle = page.locator("[data-snow-toggle]");
    await expect(page.locator("[data-snow-canvas]")).toBeVisible();
    await snowToggle.click();
    await expect(page.locator("[data-snow-canvas]")).toHaveCount(0);
    await snowToggle.click();
    await expect(page.locator("[data-snow-canvas]")).toBeVisible();

    // Reduced motion disables snow by default and keeps stamps visible immediately
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("[data-snow-canvas]")).toHaveCount(0);

    const karsStampOpacity = await page
      .locator('[data-stamp="kars"]')
      .evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(karsStampOpacity).toBe(1);
  });

  test("language toggles never leave faded text stuck at opacity 0 (repeated, rapid, per-card, and mobile)", async ({
    page,
  }) => {
    const assertAllFadeElementsOpaque = async () => {
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const fadeEls = Array.from(
                document.querySelectorAll<HTMLElement | SVGElement>(
                  '[class*="duration-[175ms]"]'
                )
              );
              const stuck = fadeEls.filter((el) => {
                const style = getComputedStyle(el);
                return (
                  el.classList.contains("opacity-0") ||
                  Number(style.opacity) < 0.99
                );
              });
              return { total: fadeEls.length, stuckCount: stuck.length };
            }),
          { timeout: 2_000 }
        )
        .toEqual(expect.objectContaining({ stuckCount: 0 }));

      const total = await page.evaluate(
        () =>
          document.querySelectorAll('[class*="duration-[175ms]"]').length
      );
      expect(total).toBeGreaterThan(20);
    };

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-lang-btn="tr"]');

    // 0. Toggle mid-hero entrance animation and verify Hero depart button keeps transition-all
    await page.locator('[data-lang-btn="tr"]').click();
    await page.waitForTimeout(40);
    await page.locator('[data-lang-btn="en"]').click();
    await page.waitForTimeout(1_100);
    await assertAllFadeElementsOpaque();

    const heroDepartTransition = await page
      .locator("section button")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionProperty);
    expect(heroDepartTransition).toBe("all");

    // 1. Six consecutive normal global EN <-> TR toggles
    for (let i = 0; i < 6; i++) {
      const target = i % 2 === 0 ? "tr" : "en";
      await page.locator(`[data-lang-btn="${target}"]`).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        target === "tr" ? "Doğu Ekspresi" : "The Eastern Express"
      );
      await assertAllFadeElementsOpaque();
    }

    // 2. Rapid toggle away and back within FADE_OUT_MS (85ms)
    await page.locator('[data-lang-btn="tr"]').click();
    await page.waitForTimeout(30);
    await page.locator('[data-lang-btn="en"]').click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "The Eastern Express"
    );
    await assertAllFadeElementsOpaque();

    // 3. Rapid burst toggling across varied intervals (25ms, 85ms, 95ms, 40ms)
    const burstSequence: Array<{ lang: "tr" | "en"; waitMs: number }> = [
      { lang: "tr", waitMs: 25 },
      { lang: "en", waitMs: 85 },
      { lang: "tr", waitMs: 95 },
      { lang: "en", waitMs: 40 },
      { lang: "tr", waitMs: 0 },
    ];
    for (const step of burstSequence) {
      await page.locator(`[data-lang-btn="${step.lang}"]`).click();
      if (step.waitMs > 0) {
        await page.waitForTimeout(step.waitMs);
      }
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Doğu Ekspresi"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "Nasıl Gezinilir"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "Yukarı / Aşağı ok tuşları"
    );
    await expect(page.locator("[data-hero-shortcuts]")).toContainText(
      "J / K kısayolları"
    );
    await assertAllFadeElementsOpaque();

    // 4. Per-card rapid toggle & interruption by global switcher
    await page.locator('[data-lang-btn="en"]').click();
    await assertAllFadeElementsOpaque();

    const ankaraBtn = page.locator('[data-translate-btn="ankara"]');
    await ankaraBtn.click();
    await page.waitForTimeout(30);
    await ankaraBtn.click();
    await expect(page.locator('[data-stop-chapter="ankara"]')).toContainText(
      "Departure Beneath the Station Clock"
    );
    await assertAllFadeElementsOpaque();

    // Per-card translate interrupted by global EN reset
    await ankaraBtn.click();
    await page.waitForTimeout(30);
    await page.locator('[data-lang-btn="en"]').click();
    await expect(page.locator('[data-stop-chapter="ankara"]')).toContainText(
      "Departure Beneath the Station Clock"
    );
    await assertAllFadeElementsOpaque();

    // 5. Mobile HUD & opened map sheet language toggle + mid-fade sheet unmount/reopen
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.locator('[data-stop-chapter="ankara"]').scrollIntoViewIfNeeded();
    await page.locator("[data-mobile-map-toggle]").click();
    await expect(page.locator("[data-mobile-map-sheet]")).toBeVisible();

    const mobileMapTransition = await page
      .locator("[data-mobile-map-toggle]")
      .evaluate((el) => getComputedStyle(el).transitionProperty);
    expect(mobileMapTransition).toContain("border-color");

    await page.locator('[data-lang-btn="tr"]').click();
    await expect(page.locator("[data-mobile-map-toggle]")).toContainText("Kapat");
    await assertAllFadeElementsOpaque();

    // Close & reopen mobile map sheet mid-fade (< 85ms) while switching back to EN
    await page.locator('[data-lang-btn="en"]').click();
    await page.waitForTimeout(30);
    await page.locator("[data-mobile-map-toggle]").click();
    await expect(page.locator("[data-mobile-map-sheet]")).toBeHidden();
    await page.waitForTimeout(70);
    await page.locator("[data-mobile-map-toggle]").click();
    await expect(page.locator("[data-mobile-map-sheet]")).toBeVisible();
    await expect(page.locator("[data-mobile-map-toggle]")).toContainText("Close");
    await assertAllFadeElementsOpaque();
  });

  test("soundscape toggle, per-city ambience, and unique sound effect for all 6 destinations", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Verify both European Thrace and Asian Anatolia Turkey silhouettes render cleanly
    await expect(
      page.locator("[data-pinned-map-panel] [data-turkey-thrace]")
    ).toBeVisible();
    await expect(
      page.locator("[data-pinned-map-panel] [data-turkey-anatolia]")
    ).toBeVisible();

    const root = page.locator("[data-audio-city]");
    const soundToggle = page.locator("[data-sound-toggle]");

    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");
    await expect(root).toHaveAttribute("data-audio-city", "ankara");
    await expect(root).toHaveAttribute("data-last-audio-cue", "none");

    // Opt-in to ambient rail soundscape -> triggers Ankara departure whistle
    await soundToggle.click();
    await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
    await expect(root).toHaveAttribute("data-last-audio-cue", "ankara-whistle");

    // Visit every remaining destination stop and verify its bespoke audio cue
    const expectedStopCues: Array<{ stopId: string; cue: string }> = [
      { stopId: "kayseri", cue: "kayseri-crossing" },
      { stopId: "sivas", cue: "sivas-viaduct" },
      { stopId: "erzincan", cue: "erzincan-canyon" },
      { stopId: "erzurum", cue: "erzurum-summit" },
      { stopId: "kars", cue: "kars-bell" },
    ];

    for (const { stopId, cue } of expectedStopCues) {
      await page.locator(`[data-stop-chapter="${stopId}"]`).scrollIntoViewIfNeeded();
      await expect(root).toHaveAttribute("data-audio-city", stopId);
      await expect(root).toHaveAttribute("data-last-audio-cue", cue);
    }

    // Returning to Ankara replays Ankara's departure whistle
    await page.locator('[data-stop-chapter="ankara"]').scrollIntoViewIfNeeded();
    await expect(root).toHaveAttribute("data-audio-city", "ankara");
    await expect(root).toHaveAttribute("data-last-audio-cue", "ankara-whistle");

    // Toggle soundscape off
    await soundToggle.click();
    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("animated stop scene overlays stay parallax-locked, respect reduced motion, and run error-free across desktop & mobile", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const stopIds = [
      "ankara",
      "kayseri",
      "sivas",
      "erzincan",
      "erzurum",
      "kars",
    ] as const;

    // 1. Desktop (1440x900) — default motion
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Hero backdrop overlay is parallax-locked inside [data-hero-bg] and non-blocking
    const heroOverlay = page.locator(
      '[data-hero-bg] [data-scene-overlay="ankara"][data-scene-variant="hero"]'
    );
    await expect(heroOverlay).toBeVisible();
    await expect(heroOverlay).toHaveCSS("pointer-events", "none");
    await expect(
      heroOverlay.locator('[data-scene-overlay-canvas="ankara"]')
    ).toHaveCount(1);

    // Every stop chapter has its overlay inside the shared [data-stop-parallax] container
    for (const stopId of stopIds) {
      const chapter = page.locator(`[data-stop-chapter="${stopId}"]`);
      await chapter.scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);

      const parallaxContainer = chapter.locator("[data-stop-parallax]");
      await expect(parallaxContainer).toHaveCount(1);

      const overlay = parallaxContainer.locator(
        `[data-scene-overlay="${stopId}"]`
      );
      await expect(overlay).toBeVisible();
      await expect(overlay).toHaveCSS("pointer-events", "none");

      const canvas = overlay.locator(`[data-scene-overlay-canvas="${stopId}"]`);
      await expect(canvas).toHaveCount(1);
      await expect(canvas).toHaveCSS("pointer-events", "none");

      // Verify canvas is sized cleanly and respects DPR <= 2
      const canvasMetrics = await canvas.evaluate((el: HTMLCanvasElement) => {
        const rect = el.getBoundingClientRect();
        return {
          width: el.width,
          height: el.height,
          rectW: rect.width,
          rectH: rect.height,
        };
      });
      expect(canvasMetrics.width).toBeGreaterThan(0);
      expect(canvasMetrics.height).toBeGreaterThan(0);
      expect(canvasMetrics.width).toBeLessThanOrEqual(
        Math.ceil(canvasMetrics.rectW * 2) + 2
      );

      // Verify diorama feature flags on every stop
      const featureAttr = (await overlay.getAttribute("data-diorama-features")) ?? "";
      const features = featureAttr.split(",").filter(Boolean);
      expect(features, `${stopId} should expose windows`).toContain("windows");
      if (stopId === "ankara" || stopId === "kars") {
        expect(features, `${stopId} should expose walkers`).toContain("walkers");
      }
      if (stopId === "sivas" || stopId === "erzincan" || stopId === "kars") {
        expect(features, `${stopId} should expose birds`).toContain("birds");
      }
      if (stopId === "kayseri" || stopId === "erzurum") {
        expect(features, `${stopId} should expose spindrift`).toContain("spindrift");
      }
      if (stopId === "sivas" || stopId === "erzincan") {
        expect(features, `${stopId} should expose river`).toContain("river");
      }

      // Verify calm light warmth animations are active under default motion (no rapid blinking)
      const lightMetrics = await overlay
        .locator("[data-scene-light]")
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el);
            const parentStyle = el.parentElement ? getComputedStyle(el.parentElement) : null;
            return {
              animationName: style.animationName,
              durationSec: parseFloat(style.animationDuration) || 0,
              parentOpacity: parentStyle ? parseFloat(parentStyle.opacity) : 0,
            };
          })
        );
      expect(lightMetrics.length).toBeGreaterThan(0);
      for (const metric of lightMetrics) {
        expect(metric.animationName).toBe("scene-light-calm");
        expect(metric.durationSec).toBeGreaterThanOrEqual(5.4);
        expect(metric.parentOpacity).toBeLessThanOrEqual(0.46);
      }
    }

    // Verify calm atmospheric headlight cones exist on Kayseri and Sivas
    await expect(
      page.locator('[data-stop-chapter="kayseri"] [data-scene-beam]')
    ).toHaveCount(1);
    await expect(
      page.locator('[data-stop-chapter="sivas"] [data-scene-beam]')
    ).toHaveCount(1);

    // Confirm legacy aggressive sparking/blinking classes are completely removed
    await expect(
      page.locator(
        ".scene-lantern-flicker, .scene-signal-blink, .scene-window-shimmer, .scene-beam-sweep"
      )
    ).toHaveCount(0);

    // 2. Reduced motion disables all overlay canvases and CSS light/beam animations
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.locator("[data-scene-overlay-canvas]")).toHaveCount(0);

    const reducedMotionAnims = await page.evaluate(() => {
      const animatedNodes = Array.from(
        document.querySelectorAll<HTMLElement | SVGElement>(
          "[data-scene-light], [data-scene-beam]"
        )
      );
      return animatedNodes.map((el) => getComputedStyle(el).animationName);
    });
    expect(reducedMotionAnims.length).toBeGreaterThan(0);
    for (const animName of reducedMotionAnims) {
      expect(animName).toBe("none");
    }

    // 3. Mobile (390x844) — default motion renders cleanly without errors or overflow
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });

    for (const stopId of ["ankara", "erzincan", "kars"] as const) {
      const chapter = page.locator(`[data-stop-chapter="${stopId}"]`);
      await chapter.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);

      const overlay = chapter.locator(
        `[data-stop-parallax] [data-scene-overlay="${stopId}"]`
      );
      await expect(overlay).toBeVisible();
      await expect(overlay).toHaveCSS("pointer-events", "none");
      await expect(
        overlay.locator(`[data-scene-overlay-canvas="${stopId}"]`)
      ).toHaveCount(1);
    }

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("live StopSceneOverlay canvas frame-diff across all 6 stops and calm ambient light/beam animations", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Live canvas frame-diff proof over 700ms across all 6 stops
    const stopsToSample = [
      "ankara",
      "kayseri",
      "sivas",
      "erzincan",
      "erzurum",
      "kars",
    ] as const;

    for (const stopId of stopsToSample) {
      const chapter = page.locator(`[data-stop-chapter="${stopId}"]`);
      await chapter.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);

      const overlay = chapter.locator(`[data-scene-overlay="${stopId}"]`);
      await expect(overlay).toHaveAttribute("data-window-mask-ready", "true", {
        timeout: 5_000,
      });

      const canvasSelector = `[data-stop-chapter="${stopId}"] [data-scene-overlay-canvas="${stopId}"]`;
      await expect(page.locator(canvasSelector)).toBeVisible();

      const sampleCanvas = async () =>
        page.evaluate((sel) => {
          const canvas = document.querySelector<HTMLCanvasElement>(sel);
          if (!canvas || canvas.width === 0 || canvas.height === 0) {
            return { nonZeroAlphaPixels: 0, dataUrl: "", width: 0, height: 0 };
          }
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            return { nonZeroAlphaPixels: 0, dataUrl: "", width: 0, height: 0 };
          }
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let nonZeroAlphaPixels = 0;
          // Stride by 16 pixels (64 bytes) for fast, accurate full-canvas coverage
          for (let i = 3; i < imgData.length; i += 64) {
            if (imgData[i] > 4) {
              nonZeroAlphaPixels++;
            }
          }
          return {
            nonZeroAlphaPixels,
            dataUrl: canvas.toDataURL(),
            width: canvas.width,
            height: canvas.height,
          };
        }, canvasSelector);

      const t0 = await sampleCanvas();
      await page.waitForTimeout(700);
      const t1 = await sampleCanvas();

      expect(
        t0.nonZeroAlphaPixels,
        `${stopId} overlay canvas drew no visible pixels at t0`
      ).toBeGreaterThan(20);
      expect(
        t1.nonZeroAlphaPixels,
        `${stopId} overlay canvas drew no visible pixels at t1`
      ).toBeGreaterThan(20);
      expect(
        t1.dataUrl,
        `${stopId} overlay canvas frame buffer did not animate over 700ms`
      ).not.toBe(t0.dataUrl);
    }

    // 2. Calm CSS ambient light & headlight beam Web Animations running check (slow >= 5.5s, non-sparking)
    const animationSelectors = [
      { label: "calm ambient light", selector: ".scene-light-calm" },
      { label: "calm headlight beam", selector: ".scene-beam-calm" },
    ] as const;

    for (const { label, selector } of animationSelectors) {
      const result = await page.evaluate((sel) => {
        const els = Array.from(document.querySelectorAll(sel));
        let runningCount = 0;
        let minDurationMs = Number.POSITIVE_INFINITY;
        for (const el of els) {
          const anims = el.getAnimations();
          const running = anims.find((a) => a.playState === "running");
          if (running) {
            runningCount++;
            const timing = running.effect?.getComputedTiming();
            const dur = typeof timing?.duration === "number" ? timing.duration : 0;
            if (dur < minDurationMs) minDurationMs = dur;
          }
        }
        return { total: els.length, runningCount, minDurationMs };
      }, selector);

      expect(result.total, `Expected ${label} elements (${selector})`).toBeGreaterThan(0);
      expect(
        result.runningCount,
        `Expected all ${label} elements (${selector}) to have running animations`
      ).toBe(result.total);
      expect(
        result.minDurationMs,
        `Expected ${label} (${selector}) to breathe slowly (>= 5500ms), not blink rapidly`
      ).toBeGreaterThanOrEqual(5500);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("dynamic SnowCanvas live frame-diff and scroll-driven weather regime transitions", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Live SnowCanvas frame-diff proof
    const sampleSnowCanvas = async () =>
      page.evaluate(() => {
        const canvas =
          document.querySelector<HTMLCanvasElement>("[data-snow-canvas]");
        if (!canvas || canvas.width === 0 || canvas.height === 0) {
          return { nonZeroAlphaPixels: 0, dataUrl: "" };
        }
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return { nonZeroAlphaPixels: 0, dataUrl: "" };
        }
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let nonZeroAlphaPixels = 0;
        for (let i = 3; i < imgData.length; i += 64) {
          if (imgData[i] > 4) {
            nonZeroAlphaPixels++;
          }
        }
        return {
          nonZeroAlphaPixels,
          dataUrl: canvas.toDataURL(),
        };
      });

    await page.waitForTimeout(200);
    const snowT0 = await sampleSnowCanvas();
    await page.waitForTimeout(500);
    const snowT1 = await sampleSnowCanvas();

    expect(
      snowT0.nonZeroAlphaPixels,
      "SnowCanvas drew no visible pixels at t0"
    ).toBeGreaterThan(5);
    expect(
      snowT1.nonZeroAlphaPixels,
      "SnowCanvas drew no visible pixels at t1"
    ).toBeGreaterThan(5);
    expect(
      snowT1.dataUrl,
      "SnowCanvas frame buffer did not animate over 500ms"
    ).not.toBe(snowT0.dataUrl);

    // 2. Scroll-driven weather curve across Ankara -> Sivas -> Erzincan -> Erzurum -> Kars
    const readWeather = async () =>
      page.evaluate(() => {
        const canvas =
          document.querySelector<HTMLCanvasElement>("[data-snow-canvas]");
        return {
          regime: canvas?.getAttribute("data-weather-regime") ?? "",
          density: parseFloat(canvas?.getAttribute("data-snow-density") ?? "0"),
          wind: parseFloat(canvas?.getAttribute("data-snow-wind") ?? "0"),
          speed: parseFloat(canvas?.getAttribute("data-snow-speed") ?? "0"),
        };
      });

    const weatherCheckpoints = [
      { name: "ankara", ratio: 0.0, expectedRegime: "calm" },
      { name: "sivas", ratio: 0.4, expectedRegime: "squall" },
      { name: "erzincan", ratio: 0.6, expectedRegime: "sheltered" },
      { name: "erzurum", ratio: 0.8, expectedRegime: "blizzard" },
      { name: "kars", ratio: 1.0, expectedRegime: "heavy-dusk" },
    ] as const;

    const readings: Record<
      string,
      { regime: string; density: number; wind: number; speed: number }
    > = {};

    for (const cp of weatherCheckpoints) {
      await scrollCorridorToProgress(page, cp.ratio);
      await expect
        .poll(async () => (await readWeather()).regime, { timeout: 2_500 })
        .toBe(cp.expectedRegime);
      // Let exponential weather lerp settle near target values
      await page.waitForTimeout(650);
      readings[cp.name] = await readWeather();
    }

    // Wind & speed surge strongly at Sivas (squall) compared to Ankara (calm)
    expect(readings.sivas.wind).toBeGreaterThan(readings.ankara.wind * 4);
    expect(readings.sivas.speed).toBeGreaterThan(readings.ankara.speed * 2);

    // Weather eases dramatically inside sheltered Karasu Canyon (Erzincan)
    expect(readings.erzincan.wind).toBeLessThan(readings.sivas.wind * 0.25);
    expect(readings.erzincan.speed).toBeLessThan(readings.sivas.speed * 0.45);
    expect(readings.erzincan.density).toBeLessThan(readings.sivas.density * 0.45);

    // Blizzard peaks at Erzurum (Palandöken summit)
    expect(readings.erzurum.wind).toBeGreaterThan(readings.sivas.wind);
    expect(readings.erzurum.speed).toBeGreaterThan(readings.sivas.speed);
    expect(readings.erzurum.density).toBeGreaterThanOrEqual(0.92);

    // Kars eases from blizzard into heavy atmospheric dusk snow
    expect(readings.kars.wind).toBeLessThan(readings.erzurum.wind * 0.45);
    expect(readings.kars.speed).toBeLessThan(readings.erzurum.speed * 0.65);
    expect(readings.kars.density).toBeGreaterThan(readings.erzincan.density * 2);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("slow, butter-smooth ArrowDown and ArrowUp continuous damped-velocity glide", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Confirm starting at top of document
    const startY = await page.evaluate(() => window.scrollY);
    expect(startY).toBe(0);

    // 1. Single tap of ArrowDown: wait 900ms and assert gentle controlled movement (30..130px)
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(900);
    const afterSingleTap = await page.evaluate(() => window.scrollY);
    expect(afterSingleTap).toBeGreaterThanOrEqual(30);
    expect(afterSingleTap).toBeLessThanOrEqual(130);

    // Helper to sample { ts, y } on every animation frame while a key is held & during coast-down
    type ScrollSample = { ts: number; y: number };
    const startRafSampler = async () => {
      await page.evaluate(() => {
        const w = window as unknown as {
          __scrollSamples?: Array<{ ts: number; y: number }>;
          __scrollSamplerActive?: boolean;
        };
        w.__scrollSamples = [{ ts: performance.now(), y: window.scrollY }];
        w.__scrollSamplerActive = true;
        const step = (ts: number) => {
          if (!w.__scrollSamplerActive) return;
          w.__scrollSamples!.push({ ts, y: window.scrollY });
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };

    const stopRafSampler = async (): Promise<ScrollSample[]> =>
      page.evaluate(() => {
        const w = window as unknown as {
          __scrollSamples?: Array<{ ts: number; y: number }>;
          __scrollSamplerActive?: boolean;
        };
        w.__scrollSamplerActive = false;
        const samples = w.__scrollSamples ?? [];
        w.__scrollSamples = [];
        return samples;
      });

    // Computes effective simulated time accounting for gsap.ticker's dt <= 0.05s safety clamp
    const computeSimulatedSec = (samples: ScrollSample[]): number => {
      let sim = 0;
      for (let i = 1; i < samples.length; i++) {
        const dtSec = Math.max(0, (samples[i].ts - samples[i - 1].ts) / 1000);
        sim += Math.min(0.05, dtSec);
      }
      return Math.max(0.1, sim);
    };

    // 2. Sustained 800ms ArrowDown hold: slow cruise speed & butter-smooth monotonicity
    await startRafSampler();
    await page.keyboard.down("ArrowDown");
    await page.waitForTimeout(800);
    const downHoldSamples = await stopRafSampler();
    await page.keyboard.up("ArrowDown");

    // Sample gentle coast-down after keyup
    await startRafSampler();
    await page.waitForTimeout(700);
    const downCoastSamples = await stopRafSampler();

    expect(downHoldSamples.length).toBeGreaterThanOrEqual(8);
    const downHoldDelta =
      downHoldSamples[downHoldSamples.length - 1].y - downHoldSamples[0].y;
    const downNormalized800ms =
      (downHoldDelta / computeSimulatedSec(downHoldSamples)) * 0.8;
    expect(downHoldDelta).toBeGreaterThanOrEqual(35);
    expect(downHoldDelta).toBeLessThanOrEqual(175);
    expect(downNormalized800ms).toBeGreaterThanOrEqual(55);
    expect(downNormalized800ms).toBeLessThanOrEqual(175);

    let downMaxFrameDelta = 0;
    let downMovingFrames = 0;
    for (let i = 1; i < downHoldSamples.length; i++) {
      const dy = downHoldSamples[i].y - downHoldSamples[i - 1].y;
      expect(dy, `Backward jerk during ArrowDown hold at frame ${i}`).toBeGreaterThanOrEqual(-0.5);
      if (dy > downMaxFrameDelta) downMaxFrameDelta = dy;
      if (dy > 0.05) downMovingFrames++;
    }
    expect(downMaxFrameDelta).toBeLessThanOrEqual(18);
    expect(downMovingFrames).toBeGreaterThanOrEqual(8);

    // Gentle coast-down after keyup (continues gliding smoothly without snapping or reversing)
    const downCoastDelta =
      downCoastSamples[downCoastSamples.length - 1].y - downCoastSamples[0].y;
    expect(downCoastDelta).toBeGreaterThan(5);
    expect(downCoastDelta).toBeLessThanOrEqual(80);
    let downCoastMovingFrames = 0;
    for (let i = 1; i < downCoastSamples.length; i++) {
      const dy = downCoastSamples[i].y - downCoastSamples[i - 1].y;
      expect(dy, `Backward jerk during ArrowDown coast at frame ${i}`).toBeGreaterThanOrEqual(-0.5);
      if (dy > 0.05) downCoastMovingFrames++;
    }
    expect(downMovingFrames + downCoastMovingFrames).toBeGreaterThanOrEqual(15);

    // 3. Sustained 800ms ArrowUp hold: smooth monotonic upward return
    await startRafSampler();
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(800);
    const upHoldSamples = await stopRafSampler();
    await page.keyboard.up("ArrowUp");

    await startRafSampler();
    await page.waitForTimeout(700);
    const upCoastSamples = await stopRafSampler();

    expect(upHoldSamples.length).toBeGreaterThanOrEqual(8);
    const upHoldDelta =
      upHoldSamples[0].y - upHoldSamples[upHoldSamples.length - 1].y;
    const upNormalized800ms =
      (upHoldDelta / computeSimulatedSec(upHoldSamples)) * 0.8;
    expect(upHoldDelta).toBeGreaterThanOrEqual(35);
    expect(upHoldDelta).toBeLessThanOrEqual(175);
    expect(upNormalized800ms).toBeGreaterThanOrEqual(55);
    expect(upNormalized800ms).toBeLessThanOrEqual(175);

    let upMaxFrameDelta = 0;
    let upMovingFrames = 0;
    for (let i = 1; i < upHoldSamples.length; i++) {
      const dy = upHoldSamples[i].y - upHoldSamples[i - 1].y;
      expect(dy, `Forward jerk during ArrowUp hold at frame ${i}`).toBeLessThanOrEqual(0.5);
      const stepUp = -dy;
      if (stepUp > upMaxFrameDelta) upMaxFrameDelta = stepUp;
      if (stepUp > 0.05) upMovingFrames++;
    }
    expect(upMaxFrameDelta).toBeLessThanOrEqual(18);
    expect(upMovingFrames).toBeGreaterThanOrEqual(8);

    // Gentle upward coast-down after keyup
    const upCoastDelta =
      upCoastSamples[0].y - upCoastSamples[upCoastSamples.length - 1].y;
    expect(upCoastDelta).toBeGreaterThan(5);
    expect(upCoastDelta).toBeLessThanOrEqual(80);
    let upCoastMovingFrames = 0;
    for (let i = 1; i < upCoastSamples.length; i++) {
      const dy = upCoastSamples[i].y - upCoastSamples[i - 1].y;
      expect(dy, `Forward jerk during ArrowUp coast at frame ${i}`).toBeLessThanOrEqual(0.5);
      if (-dy > 0.05) upCoastMovingFrames++;
    }
    expect(upMovingFrames + upCoastMovingFrames).toBeGreaterThanOrEqual(15);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("3D sleeper compartment modal: window-POV assets, near-fullscreen 3D scene, frost, lamp, camera drag/reset, and focus restore", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Verify all 6 window-POV panorama assets exist, return HTTP 200, and decode with naturalWidth > 0
    const stopIds = [
      "ankara",
      "kayseri",
      "sivas",
      "erzincan",
      "erzurum",
      "kars",
    ] as const;

    const assetUrls = stopIds.flatMap((stopId) => [
      `/images/windows/${stopId}.jpg`,
      `/images/windows/${stopId}.webp`,
    ]);
    const assetChecks = await page.evaluate(async (urls) => {
      return Promise.all(
        urls.map(async (url) => {
          const res = await fetch(url);
          const status = res.status;
          const naturalWidth = await new Promise<number>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img.naturalWidth);
            img.onerror = () => resolve(0);
            img.src = url;
          });
          return { url, status, naturalWidth };
        })
      );
    }, assetUrls);

    for (const assetCheck of assetChecks) {
      expect(assetCheck.status, `HTTP error for ${assetCheck.url}`).toBe(200);
      expect(
        assetCheck.naturalWidth,
        `Zero naturalWidth for ${assetCheck.url}`
      ).toBeGreaterThan(0);
    }

    // 2. Open Ankara compartment modal via "Look out window" button
    const ankaraChapter = page.locator('[data-stop-chapter="ankara"]');
    await ankaraChapter.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);

    const expandAnkaraBtn = page.locator('[data-expand-window="ankara"]');
    await expandAnkaraBtn.focus();
    await expandAnkaraBtn.click();

    const lightbox = page.locator('[data-compartment-lightbox="ankara"]');
    await expect(lightbox).toBeVisible();

    // Near-fullscreen viewport dimensions on desktop 1440x900
    const frameBox = await lightbox.locator("[data-scene-ready]").boundingBox();
    expect(frameBox).not.toBeNull();
    expect(frameBox!.width).toBeGreaterThan(1440 * 0.85);
    expect(frameBox!.height).toBeGreaterThan(900 * 0.85);

    // Wait for 3D WebGL scene (or clean fallback) to finish initializing
    const scene3d = lightbox.locator('[data-compartment-3d="ankara"]');
    const fallback2d = lightbox.locator('[data-webgl-fallback="true"]');
    await expect
      .poll(
        async () => {
          const ready3d =
            (await scene3d.count()) > 0 &&
            (await scene3d.getAttribute("data-webgl-ready")) === "true";
          const readyFallback = (await fallback2d.count()) > 0;
          return ready3d || readyFallback;
        },
        { timeout: 15_000 }
      )
      .toBe(true);

    const is3DActive = (await scene3d.count()) > 0;
    if (is3DActive) {
      const canvas = scene3d.locator("canvas");
      await expect(canvas).toBeVisible();
      const canvasSize = await canvas.evaluate((el: HTMLCanvasElement) => {
        const rect = el.getBoundingClientRect();
        return {
          width: el.width,
          height: el.height,
          rectW: rect.width,
          rectH: rect.height,
        };
      });
      expect(canvasSize.width).toBeGreaterThan(0);
      expect(canvasSize.height).toBeGreaterThan(0);
      expect(canvasSize.rectW).toBeGreaterThan(800);
      expect(canvasSize.rectH).toBeGreaterThan(500);
    }

    // 3. Frost Clear / Re-frost toggle updates state & wiped fraction
    const frostToggle = lightbox.locator("[data-frost-toggle]");
    await expect(frostToggle).toHaveAttribute("data-frost-state", "frosted");
    await expect(frostToggle).toHaveAttribute("aria-pressed", "false");
    await expect(frostToggle).toContainText("Clear glass");

    await frostToggle.click();
    await expect(frostToggle).toHaveAttribute("data-frost-state", "cleared");
    await expect(frostToggle).toHaveAttribute("aria-pressed", "true");
    await expect(frostToggle).toContainText("Re-frost");

    if (is3DActive) {
      await expect
        .poll(async () =>
          parseFloat((await scene3d.getAttribute("data-wiped-fraction")) ?? "0")
        )
        .toBeGreaterThanOrEqual(0.9);
    }

    await frostToggle.click();
    await expect(frostToggle).toHaveAttribute("data-frost-state", "frosted");
    await expect(frostToggle).toHaveAttribute("aria-pressed", "false");

    if (is3DActive) {
      await expect
        .poll(async () =>
          parseFloat((await scene3d.getAttribute("data-wiped-fraction")) ?? "1")
        )
        .toBeLessThanOrEqual(0.15);
    }

    // 4. Reading lamp toggle & 3D canvas camera drag / Reset View
    if (is3DActive) {
      const lampToggle = lightbox.locator("[data-lamp-toggle]");
      await expect(lampToggle).toHaveAttribute("aria-pressed", "true");
      await expect(scene3d).toHaveAttribute("data-lamp-on", "true");

      await lampToggle.click();
      await expect(lampToggle).toHaveAttribute("aria-pressed", "false");
      await expect(scene3d).toHaveAttribute("data-lamp-on", "false");
      await expect(lampToggle).toContainText("Lamp Off");

      await lampToggle.click();
      await expect(lampToggle).toHaveAttribute("aria-pressed", "true");
      await expect(scene3d).toHaveAttribute("data-lamp-on", "true");
      await expect(lampToggle).toContainText("Lamp On");

      // Drag across the 3D canvas to rotate camera yaw
      const canvasBox = await scene3d.locator("canvas").boundingBox();
      expect(canvasBox).not.toBeNull();
      const cx = canvasBox!.x + canvasBox!.width * 0.5;
      const cy = canvasBox!.y + canvasBox!.height * 0.5;

      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 220, cy - 25, { steps: 10 });
      await page.mouse.up();

      await expect
        .poll(async () =>
          Math.abs(
            parseFloat((await scene3d.getAttribute("data-camera-yaw")) ?? "0")
          )
        )
        .toBeGreaterThan(10);

      // Click Reset view to smoothly return yaw to ~0°
      await lightbox.locator("[data-reset-view]").click();
      await expect
        .poll(
          async () =>
            Math.abs(
              parseFloat((await scene3d.getAttribute("data-camera-yaw")) ?? "99")
            ),
          { timeout: 12_000 }
        )
        .toBeLessThan(2);
    }

    // 5. Close button closes cleanly and restores focus to trigger button
    await lightbox.locator("[data-lightbox-close]").click();
    await expect(lightbox).toHaveCount(0);
    await expect(expandAnkaraBtn).toBeFocused();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("3D sleeper compartment modal: postcard click, Escape close, and Turkish global localization", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Clicking postcard image opens modal; Escape closes it cleanly
    const kayseriChapter = page.locator('[data-stop-chapter="kayseri"]');
    await kayseriChapter.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const kayseriWindow = page.locator('[data-window-source="kayseri"]');
    await kayseriWindow.click();

    const kayseriLightbox = page.locator('[data-compartment-lightbox="kayseri"]');
    await expect(kayseriLightbox).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(kayseriLightbox).toHaveCount(0);

    // 2. Global TR switcher renders Turkish modal labels with zero English leftovers
    await page.locator('[data-lang-btn="tr"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");

    const erzurumChapter = page.locator('[data-stop-chapter="erzurum"]');
    await erzurumChapter.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.locator('[data-expand-window="erzurum"]').click();

    const erzurumLightbox = page.locator('[data-compartment-lightbox="erzurum"]');
    await expect(erzurumLightbox).toBeVisible();

    const erzurumScene = erzurumLightbox.locator('[data-compartment-3d="erzurum"]');
    const erzurumFallback = erzurumLightbox.locator('[data-webgl-fallback="true"]');
    await expect
      .poll(
        async () => {
          const ready3d =
            (await erzurumScene.count()) > 0 &&
            (await erzurumScene.getAttribute("data-webgl-ready")) === "true";
          const readyFallback = (await erzurumFallback.count()) > 0;
          return ready3d || readyFallback;
        },
        { timeout: 15_000 }
      )
      .toBe(true);

    await expect(erzurumLightbox).toContainText("Kompartıman Penceresi");
    await expect(erzurumLightbox).toContainText("Durak 05");
    await expect(erzurumLightbox.locator("[data-frost-toggle]")).toContainText(
      "Camı temizle"
    );
    await expect(
      erzurumLightbox.locator("[data-lightbox-close]")
    ).toContainText("Pencereyi kapat");

    if ((await erzurumScene.count()) > 0) {
      await expect(erzurumLightbox.locator("[data-lamp-toggle]")).toContainText(
        "Lamba Açık"
      );
      await expect(erzurumLightbox.locator("[data-reset-view]")).toContainText(
        "Bakışı sıfırla"
      );

      // Verify zero hardcoded English HUD leftovers in Turkish mode
      const modalText = await erzurumLightbox.innerText();
      for (const englishLeftover of [
        "Compartment View",
        "Lamp On",
        "Lamp Off",
        "Clear glass",
        "Re-frost",
        "Reset view",
        "Close window",
      ]) {
        expect(modalText).not.toContain(englishLeftover);
      }

      // Toggle lamp & frost labels in Turkish
      await erzurumLightbox.locator("[data-lamp-toggle]").click();
      await expect(erzurumLightbox.locator("[data-lamp-toggle]")).toContainText(
        "Lamba Kapalı"
      );
      await erzurumLightbox.locator("[data-frost-toggle]").click();
      await expect(erzurumLightbox.locator("[data-frost-toggle]")).toContainText(
        "Buğulandır"
      );
    }

    await page.keyboard.press("Escape");
    await expect(erzurumLightbox).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("3D sleeper compartment modal: mobile 390x844 zero-overflow Look/Wipe mode and prefers-reduced-motion", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });

    await page.locator('[data-stop-chapter="ankara"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.locator('[data-expand-window="ankara"]').click();

    const mobileLightbox = page.locator('[data-compartment-lightbox="ankara"]');
    await expect(mobileLightbox).toBeVisible();

    const mobileScene = mobileLightbox.locator('[data-compartment-3d="ankara"]');
    const mobileFallback = mobileLightbox.locator('[data-webgl-fallback="true"]');
    await expect
      .poll(
        async () => {
          const ready3d =
            (await mobileScene.count()) > 0 &&
            (await mobileScene.getAttribute("data-webgl-ready")) === "true";
          const readyFallback = (await mobileFallback.count()) > 0;
          return ready3d || readyFallback;
        },
        { timeout: 15_000 }
      )
      .toBe(true);

    // Zero horizontal overflow while modal is open
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);

    // Look / Wipe segmented mode toggle works on mobile viewport
    if ((await mobileScene.count()) > 0) {
      const modeToggle = mobileLightbox.locator("[data-interaction-mode-toggle]");
      await expect(modeToggle).toBeVisible();
      await expect(modeToggle).toHaveAttribute("data-interaction-mode", "look");
      await expect(modeToggle).toHaveAttribute("aria-pressed", "false");
      await expect(mobileScene).toHaveAttribute("data-interaction-mode", "look");

      await modeToggle.click();
      await expect(modeToggle).toHaveAttribute("data-interaction-mode", "wipe");
      await expect(modeToggle).toHaveAttribute("aria-pressed", "true");
      await expect(mobileScene).toHaveAttribute("data-interaction-mode", "wipe");

      await modeToggle.click();
      await expect(modeToggle).toHaveAttribute("data-interaction-mode", "look");
      await expect(mobileScene).toHaveAttribute("data-interaction-mode", "look");
    }

    await mobileLightbox.locator("[data-lightbox-close]").click();
    await expect(mobileLightbox).toHaveCount(0);

    // 2. prefers-reduced-motion: reduce opens modal cleanly without errors
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await page.locator('[data-stop-chapter="kars"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await page.locator('[data-expand-window="kars"]').click();

    const reducedLightbox = page.locator('[data-compartment-lightbox="kars"]');
    await expect(reducedLightbox).toBeVisible();

    const reducedScene = reducedLightbox.locator('[data-compartment-3d="kars"]');
    const reducedFallback = reducedLightbox.locator('[data-webgl-fallback="true"]');
    await expect
      .poll(
        async () => {
          const ready3d =
            (await reducedScene.count()) > 0 &&
            (await reducedScene.getAttribute("data-webgl-ready")) === "true";
          const readyFallback = (await reducedFallback.count()) > 0;
          return ready3d || readyFallback;
        },
        { timeout: 15_000 }
      )
      .toBe(true);

    // Close immediately under reduced motion
    await page.keyboard.press("Escape");
    await expect(reducedLightbox).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
