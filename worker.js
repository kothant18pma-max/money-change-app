// worker.js
// Customers table ONLY: id, name, phone, visits, last_visit, created_at, updated_at
// တခြား Table များကို လုံးဝ မထိခိုက်စေပါ

// customers table တည်ဆောက်ရန် function —  customers table တစ်ခုတည်းကိုသာ စစ်ဆေး/ဆောက်ပါသည်
async function ensureCustomersTable(env) {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS customers (
        id          TEXT PRIMARY KEY,
        name        TEXT NOT NULL,
        phone       TEXT DEFAULT '',
        visits      INTEGER DEFAULT 0,
        last_visit  INTEGER,
        created_at  INTEGER NOT NULL,
        updated_at  INTEGER NOT NULL
      )`
    ).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON customers(LOWER(name))").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone)").run();
    return true;
  } catch (e) {
    console.error("ensureCustomersTable error:", e.message);
    return false;
  }
}

var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // ============ /api/users (Auth example) ============
    if (url.pathname === "/api/users") {
      const authHeader = request.headers.get("Authorization");
      const SECRET_TOKEN = "MY_SECRET_API_TOKEN_214749";
      if (!authHeader || authHeader !== `Bearer ${SECRET_TOKEN}`) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: corsHeaders }
        );
      }
      try {
        const { results } = await env.DB.prepare("SELECT id, name, email, created_at FROM users").all();
        return new Response(JSON.stringify(results), { status: 200, headers: corsHeaders });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }

    // ============ /api/customers (D1 Customer API) ============
    // customers table တစ်ခုတည်းကိုသာ လုပ်ဆောင်ပါသည် — တခြား table များကို မထိပါ
    if (url.pathname === "/api/customers" || url.pathname.startsWith("/api/customers/")) {
      // customers table ရှိ/မရှိ စစ်ဆေး — မရှိရင် ဆောက်ပေးပါသည် (customers တစ်ခုတည်း)
      await ensureCustomersTable(env);

      const customerId = url.pathname.startsWith("/api/customers/")
        ? decodeURIComponent(url.pathname.substring("/api/customers/".length))
        : null;

      // ---- GET: list all customers ----
      if (request.method === "GET" && !customerId) {
        try {
          const result = await env.DB.prepare(
            "SELECT id, name, phone, visits, last_visit, created_at, updated_at FROM customers ORDER BY (last_visit IS NULL), last_visit DESC, name ASC"
          ).all();
          return new Response(JSON.stringify({ success: true, customers: result.results || [] }), { status: 200, headers: corsHeaders });
        } catch (error) {
          console.error("GET customers error:", error.message);
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- POST: create or update customer ----
      if (request.method === "POST" && !customerId) {
        let body;
        try { body = await request.json(); } catch {
          return new Response(JSON.stringify({ success: false, error: "Invalid JSON body" }), { status: 400, headers: corsHeaders });
        }

        console.log("POST /api/customers body:", JSON.stringify(body));

        const name = (body.name || "").trim();
        const phone = (body.phone || "").trim();
        if (!name) return new Response(JSON.stringify({ success: false, error: "Name is required" }), { status: 400, headers: corsHeaders });

        const now = Date.now();
        try {
          // Check existing (case-insensitive)
          const existing = await env.DB.prepare(
            "SELECT id, name, phone, visits, last_visit, created_at, updated_at FROM customers WHERE LOWER(name) = LOWER(?)"
          ).bind(name).first();

          console.log("Existing customer:", existing ? existing.id : "NONE");

          // Manual add: reject if already exists
          if (existing && body.manual) {
            return new Response(JSON.stringify({ success: false, error: "CUSTOMER ALREADY EXISTS" }), { status: 409, headers: corsHeaders });
          }

          // Update existing — customers table တွင်သာ update လုပ်ပါသည်
          if (existing) {
            const newPhone = phone || existing.phone;
            await env.DB.prepare(
              "UPDATE customers SET phone = ?, visits = visits + 1, last_visit = ?, updated_at = ? WHERE id = ?"
            ).bind(newPhone, now, now, existing.id).run();

            console.log("Updated customer:", existing.id);

            return new Response(JSON.stringify({
              success: true,
              customer: {
                id: existing.id, name: existing.name, phone: newPhone,
                visits: (existing.visits || 0) + 1, last_visit: now,
                created_at: existing.created_at, updated_at: now
              }
            }), { status: 200, headers: corsHeaders });
          }

          // Create new — customers table တွင်သာ insert လုပ်ပါသည်
          const id = body.id || ("cust_" + now + Math.floor(Math.random() * 1000));
          const visits = body.visits !== undefined ? body.visits : 1;
          const lastVisit = body.last_visit !== undefined ? body.last_visit : (visits > 0 ? now : null);

          console.log("Inserting new customer:", id, name, phone);

          await env.DB.prepare(
            "INSERT INTO customers (id, name, phone, visits, last_visit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(id, name, phone, visits, lastVisit, now, now).run();

          console.log("Customer inserted successfully:", id);

          return new Response(JSON.stringify({
            success: true,
            customer: { id, name, phone, visits, last_visit: lastVisit, created_at: now, updated_at: now }
          }), { status: 200, headers: corsHeaders });
        } catch (error) {
          console.error("POST customers error:", error.message);
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- DELETE: remove one customer — customers table မှသာ ဖျက်ပါသည် ----
      if (request.method === "DELETE" && customerId) {
        try {
          const result = await env.DB.prepare("DELETE FROM customers WHERE id = ?").bind(customerId).run();
          if (result.meta.changes === 0) {
            return new Response(JSON.stringify({ success: false, error: "Customer not found" }), { status: 404, headers: corsHeaders });
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        } catch (error) {
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      return new Response(JSON.stringify({ success: false, error: "Method not allowed" }), { status: 405, headers: corsHeaders });
    }

    // ============ /api/state (App State API) ============
    // တခြား table များကို မူလအတိုင်း ထားရှိပါသည် — customers မှ除外
    if (url.pathname === "/api/state") {
      try {
        if (request.method === "GET") {
          const state = {
            accounts: ["Kpay(TZ)", "Wave(TZ)", "Bank(TZ)"],
            balances: { "Kpay(TZ)": 0, "Wave(TZ)": 0, "Bank(TZ)": 0, "cash": 0 },
            transactions: [],
            pnl: [],
            loans: [],
            transfers: [],
            capital: [],
            adjustments: [],
            logs: [],
            bill_payments: [],
            customers: [],
            categories: { income: ["Commission", "Salary", "Bill Commission", "Other Income"], expense: ["Rent", "Food", "Transport", "Utility", "Other Expense"] },
            userPermissions: { canDelete: false, canAdjust: false, canLoans: false, canCapital: false, canCategories: false, canReports: true, canExport: true, canBackup: false },
            users: { admin: "0000", user: "1111" },
            language: "en"
          };
          const settingsRes = await env.DB.prepare("SELECT key, value FROM AppSettings").all();
          if (settingsRes.results) settingsRes.results.forEach((r) => {
            try { state[r.key] = JSON.parse(r.value); } catch (e) {}
          });
          const accsRes = await env.DB.prepare("SELECT name, balance FROM AppAccounts").all();
          if (accsRes.results && accsRes.results.length > 0) {
            state.accounts = [];
            accsRes.results.forEach((a) => {
              if (a.name === "cash") { state.balances.cash = a.balance; }
              else { state.accounts.push(a.name); state.balances[a.name] = a.balance; }
            });
          }
          const txsRes = await env.DB.prepare("SELECT * FROM AppTransactions").all();
          if (txsRes.results) state.transactions = txsRes.results.map((t) => ({
            id: t.id, ts: t.ts, customerName: t.customerName, phone: t.phone, type: t.type,
            account: t.account, amount: t.amount, income: t.income || 0, incomeSource: t.incomeSource || "cash"
          }));
          try {
            const billRes = await env.DB.prepare("SELECT * FROM bill_payments").all();
            if (billRes.results && billRes.results.length > 0) {
              state.bill_payments = billRes.results.map((b) => ({
                id: b.id, created_at: b.created_at, bill_type: b.bill_type, bill_name: b.bill_name,
                bill_id: b.bill_id, bill_phone: b.bill_phone, from_account: b.from_account,
                service_fee_account: b.service_fee_account, bill_amount: b.bill_amount,
                service_fee: b.service_fee || 0, note: b.note || ""
              }));
            }
          } catch (billError) {
            console.error("bill_payments table error:", billError.message);
          }
          const pnlRes = await env.DB.prepare("SELECT * FROM AppPnl").all();
          if (pnlRes.results) state.pnl = pnlRes.results.map((p) => ({ id: p.id, ts: p.ts, type: p.type, category: p.category, source: p.source, amount: p.amount, note: p.note }));
          const loansRes = await env.DB.prepare("SELECT * FROM AppLoans").all();
          if (loansRes.results) state.loans = loansRes.results.map((l) => ({ ...l, payments: JSON.parse(l.payments || "[]") }));
          const transfersRes = await env.DB.prepare("SELECT * FROM AppTransfers").all();
          if (transfersRes.results) state.transfers = transfersRes.results.map((t) => ({ id: t.id, ts: t.ts, from: t.from_acc, to: t.to_acc, amount: t.amount, note: t.note }));
          const capRes = await env.DB.prepare("SELECT * FROM AppCapital").all();
          if (capRes.results) state.capital = capRes.results.map((c) => ({ id: c.id, ts: c.ts, date: c.date, account: c.account, amount: c.amount, note: c.note }));
          const adjRes = await env.DB.prepare("SELECT * FROM AppAdjustments").all();
          if (adjRes.results) state.adjustments = adjRes.results.map((a) => ({ id: a.id, ts: a.ts, target: a.target, oldBalance: a.oldBalance, newBalance: a.newBalance, diff: a.diff, note: a.note }));
          const logsRes = await env.DB.prepare("SELECT * FROM AppLogs").all();
          if (logsRes.results) state.logs = logsRes.results.map((l) => ({ id: l.id, ts: l.ts, user: l.user, action: l.action, details: l.details }));

          // customers များကို D1 မှ ရယူပါ — customers table တစ်ခုတည်းကိုသာ ဖတ်ပါသည်
          try {
            await ensureCustomersTable(env);
            const custRes = await env.DB.prepare(
              "SELECT id, name, phone, visits, last_visit, created_at FROM customers ORDER BY (last_visit IS NULL), last_visit DESC, name ASC"
            ).all();
            if (custRes.results && custRes.results.length > 0) {
              state.customers = custRes.results.map((c) => ({
                id: c.id,
                name: c.name,
                phone: c.phone || "",
                visits: c.visits || 0,
                lastVisit: c.last_visit || null,
                createdAt: c.created_at || null
              }));
            } else {
              state.customers = [];
            }
          } catch (custError) {
            console.error("customers table error:", custError.message);
            state.customers = [];
          }

          return new Response(JSON.stringify(state), { status: 200, headers: corsHeaders });
        }
        if (request.method === "POST") {
          const state = await request.json();
          // customers ကို ဖျက်ပါ — customers ကို D1 customers table တွင်သာ သိမ်းဆည်းပါသည်
          if (state.customers) delete state.customers;

          // Table များ မရှိသေးလျှင် error မဖြစ်ရန် try-catch ထည့်ပါ
          // တခြား table များကို မူလအတိုင်း ထားရှိပါသည်
          const deleteStmts = [
            "DELETE FROM AppSettings",
            "DELETE FROM AppAccounts",
            "DELETE FROM AppTransactions",
            "DELETE FROM AppPnl",
            "DELETE FROM AppLoans",
            "DELETE FROM AppTransfers",
            "DELETE FROM AppCapital",
            "DELETE FROM AppAdjustments",
            "DELETE FROM AppLogs"
          ];
          for (const stmt of deleteStmts) {
            try { await env.DB.prepare(stmt).run(); } catch (e) { console.error("Delete error:", stmt, e.message); }
          }
          try { await env.DB.prepare("DELETE FROM bill_payments").run(); } catch (e) { console.error("bill_payments delete error:", e.message); }

          const settingsKeys = ["categories", "userPermissions", "users", "language"];
          const sStmts = settingsKeys.map((k) => env.DB.prepare("INSERT INTO AppSettings (key, value) VALUES (?, ?)").bind(k, JSON.stringify(state[k])));
          if (sStmts.length > 0) { try { await env.DB.batch(sStmts); } catch (e) { console.error("Settings insert error:", e.message); } }

          if (state.accounts && state.accounts.length > 0) {
            const aStmts = state.accounts.map((name) => env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind(name, state.balances[name] || 0));
            aStmts.push(env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0));
            try { await env.DB.batch(aStmts); } catch (e) { console.error("Accounts insert error:", e.message); }
          } else {
            try { await env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0).run(); } catch (e) { console.error("Cash account insert error:", e.message); }
          }

          if (state.transactions && state.transactions.length > 0) {
            const tStmts = state.transactions.map((t) => env.DB.prepare("INSERT INTO AppTransactions (id, ts, customerName, phone, type, account, amount, income, incomeSource) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.customerName, t.phone, t.type, t.account, t.amount, t.income || 0, t.incomeSource || "cash"));
            try { await env.DB.batch(tStmts); } catch (e) { console.error("Transactions insert error:", e.message); }
          }
          if (state.bill_payments && state.bill_payments.length > 0) {
            try {
              const billStmts = state.bill_payments.map((b) => env.DB.prepare(
                "INSERT INTO bill_payments (id, created_at, bill_type, bill_name, bill_id, bill_phone, from_account, service_fee_account, bill_amount, service_fee, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
              ).bind(
                b.id || "bill_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
                b.created_at || Date.now(), b.bill_type || "Other", b.bill_name || "", b.bill_id || "",
                b.bill_phone || "", b.from_account || "cash", b.service_fee_account || "cash",
                b.bill_amount || 0, b.service_fee || 0, b.note || ""
              ));
              await env.DB.batch(billStmts);
            } catch (e) { console.error("bill_payments insert error:", e.message); }
          }
          if (state.pnl && state.pnl.length > 0) {
            const pStmts = state.pnl.map((p) => env.DB.prepare("INSERT INTO AppPnl (id, ts, type, category, source, amount, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(p.id, p.ts, p.type, p.category, p.source, p.amount, p.note));
            try { await env.DB.batch(pStmts); } catch (e) { console.error("Pnl insert error:", e.message); }
          }
          if (state.loans && state.loans.length > 0) {
            const lStmts = state.loans.map((l) => env.DB.prepare("INSERT INTO AppLoans (id, txnId, borrowerName, amount, source, direction, note, repaymentDate, ts, payments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(l.id, l.txnId, l.borrowerName, l.amount, l.source, l.direction, l.note, l.repaymentDate, l.ts, JSON.stringify(l.payments || [])));
            try { await env.DB.batch(lStmts); } catch (e) { console.error("Loans insert error:", e.message); }
          }
          if (state.transfers && state.transfers.length > 0) {
            const trStmts = state.transfers.map((t) => env.DB.prepare("INSERT INTO AppTransfers (id, ts, from_acc, to_acc, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.from, t.to, t.amount, t.note));
            try { await env.DB.batch(trStmts); } catch (e) { console.error("Transfers insert error:", e.message); }
          }
          if (state.capital && state.capital.length > 0) {
            const cStmts = state.capital.map((c) => env.DB.prepare("INSERT INTO AppCapital (id, ts, date, account, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(c.id, c.ts, c.date, c.account, c.amount, c.note));
            try { await env.DB.batch(cStmts); } catch (e) { console.error("Capital insert error:", e.message); }
          }
          if (state.adjustments && state.adjustments.length > 0) {
            const adjStmts = state.adjustments.map((a) => env.DB.prepare("INSERT INTO AppAdjustments (id, ts, target, oldBalance, newBalance, diff, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(a.id, a.ts, a.target, a.oldBalance, a.newBalance, a.diff, a.note));
            try { await env.DB.batch(adjStmts); } catch (e) { console.error("Adjustments insert error:", e.message); }
          }
          if (state.logs && state.logs.length > 0) {
            const logStmts = state.logs.map((l) => env.DB.prepare("INSERT INTO AppLogs (id, ts, user, action, details) VALUES (?, ?, ?, ?, ?)").bind(l.id, l.ts, l.user, l.action, l.details));
            try { await env.DB.batch(logStmts); } catch (e) { console.error("Logs insert error:", e.message); }
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Static files (index.html စသည်)
    return env.ASSETS.fetch(request);
  }
};
export {
  worker_default as default
};
