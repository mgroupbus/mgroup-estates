// Sabai Retreat booking API: booking -> payment (Omise) -> confirmation email (Resend) -> members.
//
// One function, deployed with verify_jwt = false, because the Omise webhook carries no JWT.
// It does its own auth per action:
//   public  : config, packages, create, get, pay, status   (a booking is reached only by its secret pay_token)
//   member  : mine                                          (Supabase Auth access token, magic-link login)
//   admin   : admin_*                                       (admin passcode, same check as admin-api)
//   webhook : POST ?omise_webhook=1                         (never trusted: the charge is re-read from Omise)
//
// Secrets (Supabase -> Edge Functions -> Secrets):
//   OMISE_SECRET_KEY, OMISE_PUBLIC_KEY, RESEND_API_KEY
//   SABAI_FROM_EMAIL   e.g. "Sabai Retreat <bookings@sabairetreat.com>"  (domain verified in Resend)
//   SABAI_ADMIN_EMAIL  where new-booking and paid notices go
//   SABAI_SITE_URL     e.g. https://mgroupestates.com
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const SITE = () => env("SABAI_SITE_URL", "https://mgroupestates.com").replace(/\/+$/, "");

// Fields a guest may see about their own booking.
const PUBLIC_COLS =
  "ref,email,name,phone,dest,goal,package_title,guests,check_in,check_out,notes,kind,custom,status,amount_thb,payment_method,paid_at,created_at,pay_token";

// ---------- helpers ----------
async function sha256hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randHex(n: number) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function newRef() {
  const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return "SR-" + [...a].map((b) => ABC[b % ABC.length]).join("");
}
const str = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);
const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const thb = (n: number | null) => (n == null ? "—" : "฿" + n.toLocaleString("en-US"));

/** The private-retreat brief: a fixed set of keys, short strings only. */
const LIST_KEYS = ["goals", "regions", "experiences"] as const;
const TEXT_KEYS = ["stay", "nights", "flexible", "budget", "children", "pace", "diet"] as const;
function cleanCustom(c: any) {
  if (!c || typeof c !== "object") return null;
  const out: Record<string, unknown> = {};
  for (const k of LIST_KEYS) if (Array.isArray(c[k])) out[k] = c[k].slice(0, 20).map((x: unknown) => str(x, 80)).filter(Boolean);
  for (const k of TEXT_KEYS) if (c[k] != null && c[k] !== "") out[k] = str(c[k], 120);
  return Object.keys(out).length ? out : null;
}
const LABEL: Record<string, string> = { goals: "Wellness goals", regions: "Where", stay: "Stay", nights: "Nights",
  flexible: "Dates", children: "Children", experiences: "Private experiences", pace: "Pace", diet: "Dietary needs", budget: "Budget" };

// ---------- Omise ----------
async function omise(path: string, method = "GET", form?: Record<string, string>) {
  const key = env("OMISE_SECRET_KEY");
  if (!key) throw new Error("omise_not_configured");
  const r = await fetch(`https://api.omise.co${path}`, {
    method,
    headers: {
      Authorization: "Basic " + btoa(key + ":"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const d = await r.json();
  if (!r.ok || d.object === "error") throw new Error(d.message || d.code || "omise_error");
  return d;
}

// ---------- Resend ----------
async function sendMail(to: string, subject: string, html: string) {
  const key = env("RESEND_API_KEY");
  if (!key || !to) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("SABAI_FROM_EMAIL", "Sabai Retreat <onboarding@resend.dev>"), to, subject, html }),
  });
  if (!r.ok) console.error("resend", r.status, await r.text());
  return r.ok;
}

function mailShell(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f7f7f5;font-family:Montserrat,Helvetica,Arial,sans-serif;color:#2b2b2b">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
  <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e2e2e0">
  <tr><td style="padding:36px 40px 10px;text-align:center;letter-spacing:6px;font-size:13px;text-transform:uppercase">Sabai Retreat</td></tr>
  <tr><td style="padding:0 40px 8px;text-align:center;letter-spacing:4px;font-size:18px;font-weight:300;text-transform:uppercase">${esc(title)}</td></tr>
  <tr><td style="padding:24px 40px 36px;font-size:14px;line-height:1.8;font-weight:300;letter-spacing:.3px">${body}</td></tr>
  <tr><td style="padding:18px 40px;border-top:1px solid #e2e2e0;font-size:11px;color:#6e6e6e;letter-spacing:1px;text-align:center">
  Sabai Retreat · M GROUP BUSINESS CO.,LTD · Phuket, Thailand</td></tr></table></td></tr></table></body></html>`;
}
function summaryTable(b: any) {
  const row = (k: string, v: unknown) =>
    `<tr><td style="padding:6px 0;color:#6e6e6e;width:40%;font-size:12px;letter-spacing:1px;text-transform:uppercase">${k}</td><td style="padding:6px 0">${esc(v)}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e2e2e0;border-bottom:1px solid #e2e2e0;margin:18px 0">
    ${row("Reference", b.ref)}${row("Destination", b.dest || "—")}${row("Package", b.package_title || (b.kind === "private" ? "Private bespoke retreat" : "Custom request"))}
    ${row("Wellness goal", b.goal || "—")}${row("Guests", b.guests)}
    ${row("Dates", `${b.check_in || "?"} → ${b.check_out || "?"}`)}
    ${Object.entries(b.custom ?? {}).map(([k, v]) => row(LABEL[k] ?? k, Array.isArray(v) ? v.join(", ") : v)).join("")}
    ${row("Amount", thb(b.amount_thb))}</table>`;
}
const btn = (href: string, label: string) =>
  `<p style="text-align:center;margin:26px 0"><a href="${href}" style="background:#1c1c1c;color:#fff;text-decoration:none;padding:14px 28px;font-size:12px;letter-spacing:3px;text-transform:uppercase">${label}</a></p>`;
const payUrl = (b: any) => `${SITE()}/sabai-pay?t=${b.pay_token}`;

async function mailReceived(b: any) {
  const pay = b.status === "awaiting_payment";
  await sendMail(b.email, `We received your request — ${b.ref}`, mailShell(pay ? "Complete your booking" : "Request received", `
    <p>Dear ${esc(b.name)},</p>
    <p>${pay ? "Thank you for choosing Sabai Retreat. Your booking is held — complete payment to confirm it."
             : "Thank you for your request. A wellness host will review it and send you a personal quote within 24 hours."}</p>
    ${summaryTable(b)}${pay ? btn(payUrl(b), "Pay now") : ""}
    <p style="font-size:12px;color:#6e6e6e">You can follow this booking at any time in <a href="${SITE()}/sabai-account" style="color:#a88a52">My bookings</a>.</p>`));
  await sendMail(env("SABAI_ADMIN_EMAIL"), `[Sabai] New ${b.kind} ${b.ref} — ${b.name}`,
    mailShell("New booking", summaryTable(b) + `<p>${esc(b.email)} · ${esc(b.phone)}</p><p>${esc(b.notes)}</p>`));
}
async function mailQuote(b: any) {
  await sendMail(b.email, `Your Sabai Retreat quote — ${b.ref}`, mailShell("Your quote is ready", `
    <p>Dear ${esc(b.name)},</p><p>Your personal wellness itinerary is ready.</p>
    ${b.admin_note ? `<p style="font-style:italic">${esc(b.admin_note)}</p>` : ""}
    ${summaryTable(b)}${btn(payUrl(b), "Confirm & pay")}`));
}
async function mailConfirmed(b: any) {
  await sendMail(b.email, `Booking confirmed — ${b.ref}`, mailShell("Booking confirmed", `
    <p>Dear ${esc(b.name)},</p>
    <p>Your payment has been received and your retreat is confirmed. Your wellness host will contact you on WhatsApp to finalise transfers, dietary needs and treatment times.</p>
    ${summaryTable(b)}
    <p>Paid ${thb(b.amount_thb)} by ${esc(b.payment_method || "card")} on ${new Date(b.paid_at).toUTCString()}.</p>
    ${btn(`${SITE()}/sabai-account`, "View my bookings")}`));
  await sendMail(env("SABAI_ADMIN_EMAIL"), `[Sabai] PAID ${b.ref} — ${thb(b.amount_thb)}`,
    mailShell("Payment received", summaryTable(b) + `<p>${esc(b.name)} · ${esc(b.email)} · ${esc(b.phone)}</p>`));
}

/** Re-read a charge from Omise and, if it succeeded, mark the booking paid and send the confirmation once. */
async function settle(db: SupabaseClient, chargeId: string) {
  const ch = await omise(`/charges/${encodeURIComponent(chargeId)}`);
  if (ch.status !== "successful" || !ch.paid) return { status: ch.status, failure: ch.failure_message ?? null };
  const { data: rows } = await db.from("sabai_bookings")
    .update({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("omise_charge_id", ch.id).eq("status", "awaiting_payment").eq("amount_thb", ch.amount / 100)
    .select("*");
  const b = rows?.[0];
  if (b && !b.confirm_sent_at) {
    await mailConfirmed(b);
    await db.from("sabai_bookings").update({ confirm_sent_at: new Date().toISOString() }).eq("id", b.id);
  }
  return { status: "successful" };
}

async function memberFrom(req: Request, db: SupabaseClient) {
  const tok = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data } = await db.auth.getUser(tok);
  return data?.user?.email ? data.user : null;
}

// ---------- handler ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const url = new URL(req.url);

  // Omise webhook: only the charge id is taken from the body.
  if (url.searchParams.get("omise_webhook") === "1") {
    try {
      const ev = await req.json();
      const id = ev?.data?.object === "charge" ? String(ev.data.id) : "";
      if (id) await settle(db, id);
    } catch (e) { console.error("webhook", e); }
    return json({ ok: true });
  }

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const action = String(b.action ?? "");

  try {
    // ----- public -----
    if (action === "config") return json({ omise_public_key: env("OMISE_PUBLIC_KEY") });

    if (action === "packages") {
      const { data } = await db.from("sabai_packages").select("id,dest,title,nights,price_thb,includes")
        .eq("active", true).order("sort").order("price_thb");
      return json({ packages: data ?? [] });
    }

    if (action === "create") {
      const email = str(b.email, 200).toLowerCase();
      const name = str(b.name, 120);
      if (!name || !isEmail(email)) return json({ error: "name_and_email_required" }, 400);
      const guests = Math.min(20, Math.max(1, parseInt(b.guests) || 1));
      const check_in = isDate(str(b.check_in)) ? str(b.check_in) : null;
      const check_out = isDate(str(b.check_out)) ? str(b.check_out) : null;
      if (check_in && check_out && check_out < check_in) return json({ error: "bad_dates" }, 400);

      let pkg: any = null;
      if (b.package_id) {
        const { data } = await db.from("sabai_packages").select("*").eq("id", str(b.package_id, 64)).eq("active", true).maybeSingle();
        if (!data) return json({ error: "package_not_found" }, 400);
        pkg = data;
      }
      const custom = pkg ? null : cleanCustom(b.custom);
      const member = await memberFrom(req, db);
      const row = {
        ref: newRef(), pay_token: randHex(24),
        user_id: member && member.email?.toLowerCase() === email ? member.id : null,
        email, name, phone: str(b.phone, 60) || null,
        dest: pkg?.dest ?? (str(b.dest, 120) || null), goal: str(b.goal, 300) || null,
        package_id: pkg?.id ?? null, package_title: pkg?.title ?? null,
        guests, check_in, check_out, notes: str(b.notes, 2000) || null,
        kind: pkg ? "package" : custom ? "private" : "request", custom,
        status: pkg ? "awaiting_payment" : "requested",
        amount_thb: pkg ? pkg.price_thb * guests : null,
      };
      const { data, error } = await db.from("sabai_bookings").insert(row).select(PUBLIC_COLS).single();
      if (error) throw error;
      await mailReceived(data);
      return json({ booking: data });
    }

    if (action === "get" || action === "status" || action === "pay") {
      const token = str(b.token, 64);
      if (!/^[0-9a-f]{48}$/.test(token)) return json({ error: "not_found" }, 404);
      const { data: bk } = await db.from("sabai_bookings").select("*").eq("pay_token", token).maybeSingle();
      if (!bk) return json({ error: "not_found" }, 404);

      if (action === "status" && bk.omise_charge_id && bk.status === "awaiting_payment") {
        const r = await settle(db, bk.omise_charge_id);
        const { data: fresh } = await db.from("sabai_bookings").select(PUBLIC_COLS).eq("id", bk.id).single();
        return json({ booking: fresh, charge: r });
      }

      if (action === "pay") {
        if (bk.status !== "awaiting_payment" || !bk.amount_thb) return json({ error: "not_payable", status: bk.status }, 409);
        const method = b.method === "promptpay" ? "promptpay" : "card";
        const base = {
          amount: String(bk.amount_thb * 100), currency: "thb",
          description: `Sabai Retreat ${bk.ref}`,
          "metadata[ref]": bk.ref,
          return_uri: `${SITE()}/sabai-pay?t=${bk.pay_token}&back=1`,
        };
        let ch: any;
        if (method === "card") {
          const card = str(b.card_token, 80);
          if (!/^tokn_/.test(card)) return json({ error: "card_token_required" }, 400);
          ch = await omise("/charges", "POST", { ...base, card });
        } else {
          const src = await omise("/sources", "POST", { type: "promptpay", amount: base.amount, currency: "thb" });
          ch = await omise("/charges", "POST", { ...base, source: src.id });
        }
        await db.from("sabai_bookings").update({
          omise_charge_id: ch.id, payment_method: method === "card" ? "card" : "PromptPay",
          updated_at: new Date().toISOString(),
        }).eq("id", bk.id);
        if (ch.status === "successful") await settle(db, ch.id);
        if (ch.status === "failed") return json({ error: "payment_failed", message: ch.failure_message }, 402);
        return json({
          status: ch.status,
          authorize_uri: method === "card" ? ch.authorize_uri ?? null : null,
          qr: method === "promptpay" ? ch.source?.scannable_code?.image?.download_uri ?? null : null,
          expires_at: ch.expires_at ?? null,
        });
      }

      const out: any = {};
      for (const k of PUBLIC_COLS.split(",")) out[k] = bk[k];
      return json({ booking: out });
    }

    // ----- member -----
    if (action === "mine") {
      const user = await memberFrom(req, db);
      if (!user) return json({ error: "unauthorized" }, 401);
      const email = user.email!.toLowerCase();
      // Magic link proves the email, so bookings made before signing in are attached now.
      await db.from("sabai_bookings").update({ user_id: user.id }).is("user_id", null).eq("email", email);
      const { data } = await db.from("sabai_bookings").select(PUBLIC_COLS)
        .eq("user_id", user.id).order("created_at", { ascending: false });
      return json({ email, bookings: data ?? [] });
    }

    // ----- admin -----
    if (action.startsWith("admin_")) {
      const { data: setting } = await db.from("app_settings").select("value").eq("key", "admin_passcode_sha256").maybeSingle();
      if (!setting?.value) return json({ error: "not_configured" }, 500);
      if (await sha256hex(String(b.passcode ?? "")) !== setting.value) return json({ error: "unauthorized" }, 401);

      if (action === "admin_list") {
        const { data } = await db.from("sabai_bookings").select("*").order("created_at", { ascending: false }).limit(500);
        const { data: pk } = await db.from("sabai_packages").select("*").order("sort").order("price_thb");
        return json({ bookings: data ?? [], packages: pk ?? [] });
      }
      if (action === "admin_quote") {
        const amount = parseInt(b.amount_thb);
        if (!(amount > 0)) return json({ error: "bad_amount" }, 400);
        const { data, error } = await db.from("sabai_bookings")
          .update({ amount_thb: amount, admin_note: str(b.admin_note, 1000) || null, status: "awaiting_payment",
                    omise_charge_id: null, updated_at: new Date().toISOString() })
          .eq("id", str(b.id, 64)).in("status", ["requested", "awaiting_payment"]).select("*").single();
        if (error || !data) return json({ error: "not_quotable" }, 409);
        await mailQuote(data);
        return json({ booking: data });
      }
      if (action === "admin_cancel") {
        const { data } = await db.from("sabai_bookings").update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("id", str(b.id, 64)).neq("status", "paid").select("*").maybeSingle();
        return data ? json({ booking: data }) : json({ error: "not_cancellable" }, 409);
      }
      if (action === "admin_resend") {
        const { data: bk } = await db.from("sabai_bookings").select("*").eq("id", str(b.id, 64)).maybeSingle();
        if (!bk) return json({ error: "not_found" }, 404);
        if (bk.status === "paid") await mailConfirmed(bk);
        else if (bk.status === "awaiting_payment" && bk.kind === "request") await mailQuote(bk);
        else await mailReceived(bk);
        return json({ ok: true });
      }
      if (action === "admin_pkg_save") {
        const p = b.pkg ?? {};
        const row: any = {
          dest: str(p.dest, 120), title: str(p.title, 160),
          nights: p.nights ? parseInt(p.nights) : null, price_thb: parseInt(p.price_thb),
          includes: Array.isArray(p.includes) ? p.includes.map((x: unknown) => str(x, 160)).filter(Boolean).slice(0, 12) : [],
          active: p.active !== false, sort: parseInt(p.sort) || 0,
        };
        if (!row.dest || !row.title || !(row.price_thb > 0)) return json({ error: "dest_title_price_required" }, 400);
        const q = p.id ? db.from("sabai_packages").update(row).eq("id", str(p.id, 64)) : db.from("sabai_packages").insert(row);
        const { data, error } = await q.select("*").single();
        if (error) throw error;
        return json({ pkg: data });
      }
      return json({ error: "unknown_action" }, 400);
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    console.error(action, e);
    const msg = e instanceof Error ? e.message : String(e);
    return json({ error: msg === "omise_not_configured" ? msg : "server_error", message: msg }, 500);
  }
});
