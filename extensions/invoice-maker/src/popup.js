const $ = (id) => document.getElementById(id);

function ask(type, payload = {}) {
  return new Promise((resolve) => chrome.runtime.sendMessage({ type, ...payload }, resolve));
}

async function refresh() {
  const state = await ask("state:get");
  if (!state || state.error) {
    $("plan").textContent = "Could not read state.";
    return;
  }
  const { licence, documentCount } = state;
  const label = {
    trial: `Trial · ${licence.daysLeft} day${licence.daysLeft === 1 ? "" : "s"} left`,
    active: "Pro · active",
    grace: `Pro · offline, ${licence.daysLeft} days left`,
    expired: "Free plan",
  }[licence.status];
  $("plan").textContent = label;
  $("count").textContent = `${documentCount} document${documentCount === 1 ? "" : "s"} saved on this device.`;
}

$("open").addEventListener("click", async () => {
  await ask("app:open");
  window.close();
});

$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) {
    $("licence-msg").textContent = "Paste the key from your Gumroad receipt.";
    return;
  }
  $("licence-msg").textContent = "Checking…";
  const res = await ask("license:activate", { key });
  if (res && res.ok) {
    $("licence-msg").textContent = "Pro activated on this device.";
    await refresh();
  } else {
    $("licence-msg").textContent = `Not accepted: ${(res && res.message) || "unknown error"}`;
  }
});

refresh();
