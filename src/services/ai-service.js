export async function parseNaturalExpense(text) {
  const res = await fetch("/api/parse-expense", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.error || "Failed to parse expense.");
  }
  return payload;
}

export async function askReportAssistant({ question, history = [] }) {
  const res = await fetch("/api/report-assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, history }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.error || "Failed to get assistant response.");
  }
  return payload;
}
