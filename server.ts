/// <reference types="node" />

import { env } from "node:process";
import cors from "cors";
import express from "express";
import { Resend } from "resend";

type ContactRequest = {
  name?: unknown;
  email?: unknown;
  message?: unknown;
};

const {
  RESEND_API_KEY,
  CONTACT_FROM,
  CONTACT_TO,
  CONTACT_ORIGIN,
  PORT,
} = env;

if (!RESEND_API_KEY || !CONTACT_FROM || !CONTACT_TO || !CONTACT_ORIGIN) {
  throw new Error("Set RESEND_API_KEY, CONTACT_FROM, CONTACT_TO, and CONTACT_ORIGIN.");
}

const port = Number(PORT || 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer from 1 to 65535.");
}

const app = express();
const resend = new Resend(RESEND_API_KEY);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

app.use(cors({ origin: CONTACT_ORIGIN, methods: ["POST"] }));
app.use(express.json({ limit: "32kb" }));

function trimField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

app.post("/api/contact", async (req, res) => {
  const body: ContactRequest = req.body ?? {};
  const name = trimField(body.name);
  const email = trimField(body.email);
  const message = trimField(body.message);

  if (
    !name || name.length > 120 ||
    !emailPattern.test(email) || email.length > 254 ||
    !message || message.length > 5000
  ) {
    res.status(400).json({ error: "Enter a valid name, email, and message." });
    return;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: CONTACT_FROM,
      to: CONTACT_TO,
      replyTo: email,
      subject: "New website contact message",
      text: ["Name: " + name, "Email: " + email, "", message].join("\n"),
    });

    if (error || !data?.id) {
      console.error("Resend rejected contact email:", error?.name ?? "missing_message_id");
      res.status(502).json({ error: "Could not send the message." });
      return;
    }

    res.status(200).json({ ok: true });
  } catch {
    console.error("The contact email request failed.");
    res.status(502).json({ error: "Could not send the message." });
  }
});

app.listen(port, () => console.log("Contact API listening on port " + port));
