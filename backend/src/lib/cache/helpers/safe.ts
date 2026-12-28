// Cache writes must never break a chat reply
export async function safe(label: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (err) {
    console.error(`${label} failed:`, err);
  }
}
