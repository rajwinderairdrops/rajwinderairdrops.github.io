import { FREE_BUILD } from "./lib/kit/license.js";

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
  const label = FREE_BUILD
    ? "Free · everything unlocked"
    : {
        trial: `Trial · ${licence.daysLeft} day${licence.daysLeft === 1 ? "" : "s"} left`,
        active: "Pro · active",
        grace: `Pro · offline, ${licence.daysLeft} days left`,
        expired: "Free plan",
        free: "Free · everything unlocked",
      }[licence.status];
  $("plan").textContent = label;
  $("count").textContent = `${documentCount} document${documentCount === 1 ? "" : "s"} saved on this device.`;
}

$("open").addEventListener("click", async () => {
  await ask("app:open");
  window.close();
});


refresh();
