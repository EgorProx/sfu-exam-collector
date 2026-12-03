const source = "https://edu.sfu-kras.ru/examschedule_new";

async function collect() {
  const probe = process.argv.includes("--probe");
  const token = process.env.COLLECTOR_TOKEN;
  const destination = process.env.COLLECTOR_URL;
  if (!probe && (!token || !destination)) throw new Error("Missing COLLECTOR_TOKEN or COLLECTOR_URL");

  const page = await fetch(source, {
    headers: { Accept: "text/html", "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!page.ok) {
    await page.body?.cancel();
    throw new Error(`SFU returned HTTP ${page.status}`);
  }
  const html = await page.text();
  if (!/<section\b[^>]*\bid=["']groups["']/i.test(html)) {
    throw new Error("SFU response is missing the schedule groups section");
  }
  if (probe) {
    console.log("The GitHub runner can read the SFU exam schedule page.");
    return;
  }

  const reply = await fetch(destination, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/html; charset=utf-8",
    },
    body: html,
    signal: AbortSignal.timeout(15_000),
  });
  if (!reply.ok) throw new Error(`Worker returned HTTP ${reply.status}`);
  const { checkedAt } = await reply.json();
  console.log(`SFU schedule checked at ${checkedAt}`);
}

collect().catch((error) => {
  const code = error.cause?.code;
  console.error(code ? `${error.message} (${code})` : error.message);
  process.exitCode = 1;
});
