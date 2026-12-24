"use strict";
/* Ehsebly companion webhook server — zero dependencies (node:http).
   Receives WhatsApp Business Platform (Cloud API) webhooks from Meta,
   stores incoming messages + delivery statuses, and serves them to the
   Ehsebly app over a simple API-key-protected JSON API. */
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 3000);
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || "";
const APP_SECRET = process.env.WHATSAPP_APP_SECRET || "";
const API_KEY = process.env.API_KEY || "";
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");
const MAX_BODY = 1024 * 1024;

if (!VERIFY_TOKEN || !APP_SECRET || !API_KEY) {
  console.error("Missing required env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET, API_KEY");
  process.exit(1);
}

/* ---------- storage ---------- */
let store = { messages: [], statuses: [] };
try {
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  if (Array.isArray(raw.messages)) store.messages = raw.messages;
  if (Array.isArray(raw.statuses)) store.statuses = raw.statuses;
} catch (e) { /* first run */ }
let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DATA_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(store));
    fs.renameSync(tmp, DATA_FILE);
  }, 100);
}

/* ---------- helpers ---------- */
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-api-key",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS" });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", c => { size += c.length; if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
function validSignature(rawBody, header) {
  if (!header || !header.startsWith("sha256=")) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(rawBody).digest("hex");
  return timingSafeEqualStr(header, expected);
}
function messageText(m) {
  if (m.type === "text") return (m.text && m.text.body) || "";
  if (m.type === "button") return (m.button && m.button.text) || "";
  if (m.type === "interactive") {
    const i = m.interactive || {};
    return (i.button_reply && i.button_reply.title) ||
           (i.list_reply && i.list_reply.title) || "[interactive]";
  }
  if (m.type === "image") return "[image]" + ((m.image && m.image.caption) ? " " + m.image.caption : "");
  if (m.type === "document") return "[document]" + ((m.document && m.document.filename) ? " " + m.document.filename : "");
  if (m.type === "audio") return "[voice message]";
  if (m.type === "location") return "[location]";
  if (m.type === "order") return "[catalog order]";
  return "[" + (m.type || "message") + "]";
}
function ingest(payload) {
  let added = 0;
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const contacts = {};
      for (const c of v.contacts || []) contacts[c.wa_id] = (c.profile && c.profile.name) || "";
      for (const m of v.messages || []) {
        if (store.messages.some(x => x.id === m.id)) continue; // dedupe
        store.messages.push({
          id: m.id, from: m.from, name: contacts[m.from] || "",
          type: m.type || "text", text: messageText(m),
          timestamp: Number(m.timestamp || 0) * 1000 || Date.now(),
          read: false, converted: false
        });
        added++;
      }
      for (const s of v.statuses || []) {
        if (store.statuses.some(x => x.id === s.id && x.status === s.status)) continue;
        store.statuses.push({
          id: s.id, status: s.status, recipient: s.recipient_id || "",
          timestamp: Number(s.timestamp || 0) * 1000 || Date.now(),
          errors: (s.errors || []).map(e => e.title || e.message || String(e.code || ""))
        });
        added++;
      }
    }
  }
  // keep the store bounded
  if (store.messages.length > 5000) store.messages = store.messages.slice(-5000);
  if (store.statuses.length > 5000) store.statuses = store.statuses.slice(-5000);
  if (added) persist();
  return added;
}

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "OPTIONS") return sendJson(res, 204, {});

    if (url.pathname === "/" && req.method === "GET")
      return sendJson(res, 200, { ok: true, service: "ehsebly-webhook", messages: store.messages.length });

    /* Meta webhook verification handshake */
    if (url.pathname === "/webhook" && req.method === "GET") {
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");
      if (mode === "subscribe" && token && timingSafeEqualStr(token, VERIFY_TOKEN)) {
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end(challenge || "");
      }
      return sendJson(res, 403, { error: "verification failed" });
    }

    /* Meta webhook events */
    if (url.pathname === "/webhook" && req.method === "POST") {
      const raw = await readBody(req);
      if (!validSignature(raw, req.headers["x-hub-signature-256"]))
        return sendJson(res, 403, { error: "bad signature" });
      let payload;
      try { payload = JSON.parse(raw.toString("utf8")); }
      catch (e) { return sendJson(res, 400, { error: "bad json" }); }
      const added = ingest(payload);
      return sendJson(res, 200, { ok: true, added });
    }

    /* App API (x-api-key) */
    if (url.pathname.startsWith("/api/")) {
      if (!timingSafeEqualStr(req.headers["x-api-key"] || "", API_KEY))
        return sendJson(res, 401, { error: "unauthorized" });
      if (url.pathname === "/api/messages" && req.method === "GET") {
        const since = Number(url.searchParams.get("since") || 0);
        return sendJson(res, 200, {
          messages: store.messages.filter(m => m.timestamp > since),
          statuses: store.statuses.filter(s => s.timestamp > since),
          serverTime: Date.now()
        });
      }
      if (url.pathname === "/api/messages/read" && req.method === "POST") {
        const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
        const ids = Array.isArray(body.ids) ? body.ids : [];
        let n = 0;
        for (const m of store.messages) if (ids.includes(m.id) && !m.read) { m.read = true; n++; }
        if (n) persist();
        return sendJson(res, 200, { ok: true, marked: n });
      }
      return sendJson(res, 404, { error: "not found" });
    }

    return sendJson(res, 404, { error: "not found" });
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { error: "server error" });
  }
});
server.listen(PORT, () => console.log("ehsebly-webhook listening on :" + PORT));
