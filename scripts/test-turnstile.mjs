import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const testSiteKey = "1x00000000000000000000AA";
const testSecret = "1x0000000000000000000000000000000AA";
const token = "XXXX.DUMMY.TOKEN.XXXX";
const hostname = "www.estateresolve.co.uk";

const contact = {
  name: "Anne O'Neill",
  email: "anne@example.com",
  message: "I am administering an estate and would like to know which documents you need.",
  website: "",
  turnstileToken: token,
};
const solicitor = {
  name: "Alex Morris",
  company: "Morris & Co",
  role: "Solicitor",
  email: "alex@example.com",
  phone: "020 1234 5678",
  enquiryType: "Standard Estate Search",
  estateDetails: "Please search for assets belonging to our client's deceased relative.",
  preferredContactMethod: "Email",
  turnstileToken: token,
};

function loadRoute(kind, siteverify) {
  const emails = [];
  const modules = new Map();
  const fakeEmail = {
    getAdminAddress: () => "admin@example.test",
    sendEmail: async (email) => { emails.push(email); },
  };
  let verifyCalls = 0;

  function load(relativePath) {
    const filename = path.join(root, relativePath);
    if (modules.has(filename)) return modules.get(filename).exports;
    const loadedModule = { exports: {} };
    modules.set(filename, loadedModule);
    const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filename,
    });
    vm.runInNewContext(outputText, {
      module: loadedModule,
      exports: loadedModule.exports,
      process,
      URL,
      URLSearchParams,
      AbortSignal,
      fetch: async (url, options) => {
        verifyCalls++;
        assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
        assert.equal(options.method, "POST");
        assert.equal(options.body.get("secret"), process.env.TURNSTILE_SECRET_KEY);
        assert.equal(options.body.get("response"), token);
        return siteverify(url, options);
      },
      require(specifier) {
        if (specifier === "server-only") return {};
        if (specifier === "@/app/lib/email") return fakeEmail;
        if (specifier.startsWith("@/")) return load(specifier.slice(2) + ".ts");
        return require(specifier);
      },
    }, { filename });
    return loadedModule.exports;
  }

  const POST = load(`app/api/send-${kind}/route.ts`).POST;
  return { POST, emails, getVerifyCalls: () => verifyCalls };
}

async function submit(kind, payload, options = {}) {
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = options.siteKey ?? testSiteKey;
  process.env.TURNSTILE_SECRET_KEY = options.secret ?? testSecret;
  process.env.TURNSTILE_EXPECTED_HOSTNAME = options.expectedHostname ?? hostname;
  process.env.VERCEL_ENV = options.vercelEnv ?? "development";
  if (options.missing === "siteKey") delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (options.missing === "secret") delete process.env.TURNSTILE_SECRET_KEY;

  const siteverify = options.siteverify ?? (async () => ({
    ok: true,
    json: async () => ({ success: true, hostname, action: kind === "contact-form" ? "contact" : "solicitor_enquiry" }),
  }));
  const route = loadRoute(kind, siteverify);
  const response = await route.POST(new Request(`http://localhost/api/send-${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }));
  return { status: response.status, body: await response.json(), ...route };
}

for (const [kind, payload] of [["contact-form", contact], ["solicitor-enquiry", solicitor]]) {
  test(`${kind}: valid token sends both emails`, async () => {
    const result = await submit(kind, payload);
    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    assert.equal(result.emails.length, 2);
    assert.equal(result.getVerifyCalls(), 1);
  });

  for (const [label, changed] of [["missing", { turnstileToken: undefined }], ["empty", { turnstileToken: "" }], ["oversized", { turnstileToken: "x".repeat(2049) }]]) {
    test(`${kind}: ${label} token rejected without Siteverify or email`, async () => {
      const result = await submit(kind, { ...payload, ...changed });
      assert.equal(result.status, 400);
      assert.equal(result.body.success, false);
      assert.equal(result.emails.length, 0);
      assert.equal(result.getVerifyCalls(), 0);
    });
  }

  for (const [label, response] of [
    ["invalid", { success: false, "error-codes": ["invalid-input-response"] }],
    ["expired or reused", { success: false, "error-codes": ["timeout-or-duplicate"] }],
    ["wrong hostname", { success: true, hostname: "attacker.example", action: kind === "contact-form" ? "contact" : "solicitor_enquiry" }],
    ["wrong action", { success: true, hostname, action: "other" }],
  ]) {
    test(`${kind}: ${label} response rejected without email`, async () => {
      const result = await submit(kind, payload, { siteverify: async () => ({ ok: true, json: async () => response }) });
      assert.equal(result.status, 400);
      assert.equal(result.body.success, false);
      assert.equal(result.emails.length, 0);
      assert.equal(result.getVerifyCalls(), 1);
    });
  }

  for (const missing of ["siteKey", "secret"]) {
    test(`${kind}: missing ${missing} fails closed`, async () => {
      const result = await submit(kind, payload, { missing });
      assert.equal(result.status, 503);
      assert.equal(result.emails.length, 0);
      assert.equal(result.getVerifyCalls(), 0);
    });
  }

  test(`${kind}: Siteverify network failure fails closed`, async () => {
    const result = await submit(kind, payload, { siteverify: async () => { throw new Error("network down"); } });
    assert.equal(result.status, 503);
    assert.equal(result.emails.length, 0);
  });

  test(`${kind}: test credentials refused in production`, async () => {
    const result = await submit(kind, payload, { vercelEnv: "production" });
    assert.equal(result.status, 503);
    assert.equal(result.emails.length, 0);
    assert.equal(result.getVerifyCalls(), 0);
  });
}
