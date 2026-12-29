import { env } from "@/lib/env";

/** Sends a plain text email. In development without a Resend key it goes to the console. */
export async function sendEmail(message: { to: string; subject: string; text: string }): Promise<void> {
  if (!env.resendApiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is required in production.");
    console.log(`[email] To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.resendApiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.emailFrom, to: [message.to], subject: message.subject, text: message.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Resend refused an email (${response.status}): ${await response.text()}`);
}
