import { chromium } from "playwright";

const NO_APPOINTMENTS_PATTERNS = [
  /keine freien termine/i,
  /keine zeiten verfuegbar/i,
];

const AVAILABLE_APPOINTMENTS_PATTERNS = [
  /schritt 4(?:\s+von\s+6)?\s*:?\s*terminvorschlaege/i,
  /auswahl der zeit/i,
  /vorschlaege filtern/i,
];

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeForMatching(value) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/\u00e4/g, "ae")
    .replace(/\u00f6/g, "oe")
    .replace(/\u00fc/g, "ue")
    .replace(/\u00df/g, "ss");
}

async function clickByText(page, text, timeoutMs) {
  const locator = page.getByText(text, { exact: true }).first();
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  await locator.click();
}

async function clickFirstMatching(page, candidates, timeoutMs) {
  for (const candidate of candidates) {
    const locator = page.locator(candidate).first();
    const count = await locator.count();
    if (count === 0) {
      continue;
    }

    try {
      await locator.waitFor({ state: "visible", timeout: timeoutMs });
      await locator.click();
      return;
    } catch {
      // Try the next selector.
    }
  }

  throw new Error(`No clickable element matched any candidate selector: ${candidates.join(", ")}`);
}

async function expandSection(page, sectionTitle, timeoutMs) {
  try {
    await clickByText(page, sectionTitle, timeoutMs);
  } catch {
    // The section may already be expanded.
  }
}

async function dismissCookieBanner(page) {
  try {
    const acceptButton = page.locator("#cookie_msg_btn_yes").first();
    if ((await acceptButton.count()) > 0) {
      await acceptButton.click({ timeout: 2_000 });
    }
  } catch {
    // The cookie banner is optional and should not break the flow.
  }
}

async function increaseAppointmentCount(page, appointmentLabel) {
  const clicked = await page.evaluate((label) => {
    const normalize = (value) => value.replace(/\s+/g, " ").trim();
    const isVisible = (element) =>
      element instanceof HTMLElement &&
      element.offsetParent !== null &&
      window.getComputedStyle(element).visibility !== "hidden";

    const exactTextMatch = Array.from(document.querySelectorAll("body *")).find(
      (element) => normalize(element.textContent || "") === label,
    );

    if (!exactTextMatch) {
      return false;
    }

    let current = exactTextMatch;
    while (current && current !== document.body) {
      const buttons = Array.from(
        current.querySelectorAll("button, a, input[type='button'], input[type='submit']"),
      );

      const plusButton = buttons.find((button) => {
        const buttonText = normalize(button.textContent || button.getAttribute("value") || "");
        const ariaLabel = normalize(button.getAttribute("aria-label") || "");
        return (
          isVisible(button) &&
          (buttonText === "+" ||
            /plus|hinzuf|erh(?:\u00f6|oe)hen|increase/i.test(ariaLabel))
        );
      });

      if (plusButton instanceof HTMLElement) {
        plusButton.click();
        return true;
      }

      current = current.parentElement;
    }

    return false;
  }, appointmentLabel);

  if (!clicked) {
    throw new Error(`Could not increment the counter for "${appointmentLabel}".`);
  }
}

async function waitForPageText(page, patterns, timeoutMs) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const rawText = await page.locator("body").innerText();
    const normalizedText = normalizeForMatching(rawText);
    if (patterns.some((pattern) => pattern.test(normalizedText))) {
      return {
        rawText,
        normalizedText,
      };
    }

    await page.waitForTimeout(500);
  }

  throw new Error(`Timed out while waiting for one of: ${patterns.map(String).join(", ")}`);
}

async function saveDebugArtifacts(page, error) {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");

  const directory = path.join(process.cwd(), "debug");
  await fs.mkdir(directory, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const screenshotPath = path.join(directory, `${stamp}.png`);
  const htmlPath = path.join(directory, `${stamp}.html`);

  await Promise.allSettled([
    page.screenshot({ path: screenshotPath, fullPage: true }),
    page.content().then((content) => fs.writeFile(htmlPath, content, "utf8")),
  ]);

  console.error(`[debug] Saved failure artifacts for "${error.message}" in ${directory}`);
}

async function navigateAppointmentFlow(page, config) {
  await page.goto(config.url, {
    waitUntil: "domcontentloaded",
    timeout: config.navigationTimeoutMs,
  });
  await dismissCookieBanner(page);

  await expandSection(
    page,
    "Abholung F\u00fchrerschein / R\u00fcckfragen",
    config.navigationTimeoutMs,
  );
  await increaseAppointmentCount(page, "Abholung F\u00fchrerschein");
  await clickFirstMatching(
    page,
    [
      "button:has-text('Weiter')",
      "input[type='submit'][value='Weiter']",
      "text=Weiter",
    ],
    config.navigationTimeoutMs,
  );
  await dismissCookieBanner(page);

  await clickFirstMatching(
    page,
    [
      "button:has-text('OK')",
      "input[type='submit'][value='OK']",
      "text=OK",
    ],
    config.navigationTimeoutMs,
  );
  await dismissCookieBanner(page);

  await clickFirstMatching(
    page,
    [
      "button:has-text('Weiter mit 1')",
      "input[type='submit'][value='Weiter mit 1']",
      "text=Weiter mit 1",
    ],
    config.navigationTimeoutMs,
  );
}

export async function checkAppointmentAvailability(config) {
  const browser = await chromium.launch({ headless: config.headless });
  const context = await browser.newContext({
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
  });
  const page = await context.newPage();

  try {
    await navigateAppointmentFlow(page, config);

    const pageText = await waitForPageText(
      page,
      [
        ...NO_APPOINTMENTS_PATTERNS,
        ...AVAILABLE_APPOINTMENTS_PATTERNS,
      ],
      config.navigationTimeoutMs,
    );

    const available =
      AVAILABLE_APPOINTMENTS_PATTERNS.some((pattern) => pattern.test(pageText.normalizedText)) &&
      !NO_APPOINTMENTS_PATTERNS.some((pattern) => pattern.test(pageText.normalizedText));
    return {
      available,
      pageText: pageText.rawText,
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (config.debug) {
      await saveDebugArtifacts(page, error);
    }

    throw error;
  } finally {
    await context.close();
    await browser.close();
  }
}
