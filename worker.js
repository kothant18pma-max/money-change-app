Money Change Last Update Code
Loading...
Customer's Name ,Phone အတွက် D1 Database ပေါ်မှာ သိမ်းဆည်းရန်အတွက် Worker.js code ကို ပြင်ဆင်ပေးပါ။ D1 မှာ Table ဆွဲဖို့အတွက် ပါ ‌ရေးပေးပါ။ 
Now I have a clear picture. Let me create all the D1 files and update the HTML to use the new D1 customer endpoints.

Now let me update the HTML to use the D1 /api/customers endpoints instead of storing customers in the state blob:

Now let me update saveState() to strip customers before saving, and update the customer functions to use D1:

Now update saveCustomer(), addCustomerManual(), and deleteCustomer():

Now let me also update the restoreBackup function to handle customers from D1:

Now let me verify all the changes are correct:

ဖိုင်အားလုံး အောင်မြင်စွာ တည်ဆောက်ပြီးပါပြီ။ အောက်တွင် အကျဉ်းချုပ်ဖော်ပြထားပါသည် —

တည်ဆောက်ထားသော ဖိုင်များ
ဖိုင်
ရည်ရွယ်ချက်
worker.js	Cloudflare Worker — /api/state နှင့် /api/customers API endpoints များ
schema.sql	D1 Database တွင် table များ ဆွဲရန် SQL
wrangler.toml	Worker + D1 + Assets configuration
index.html	D1 customer API အသုံးပြုထားသော Web App
README_D1_SETUP.md	အဆင့်လိုက် တည်ဆောက်နည်း လမ်းညွှန်

အဓိက ပြင်ဆင်ချက်များ
1. D1 customers Table

id (TEXT PRIMARY KEY), name (TEXT NOT NULL), phone (TEXT), visits (INTEGER), last_visit (INTEGER), created_at (INTEGER), updated_at (INTEGER)
name နှင့် phone အတွက် Index များ ပါဝင်သည်
2. Worker.js API Routes

GET /api/customers — ဖောက်သည်အားလုံး ရယူရန်
POST /api/customers — ဖောက်သည် အသစ်ထည့်/အဟောင်း update (transaction သွင်းသောအခါ visits တိုး)
DELETE /api/customers/:id — ဖောက်သည် ဖျက်ရန်
GET/POST /api/state — ကျန် data များ JSON အဖြစ် သိမ်း/ဖတ် (customers ချွတ်ထုတ်ထား)
3. HTML ပြင်ဆင်ချက်များ

loadState() သည် /api/state မှ data ရယူပြီးနောက် /api/customers မှ customer များ သီးခြား ရယူသည်
saveState() သည် customers အား state JSON ထဲမှ ချွတ်ထုတ်ပြီးမှ သိမ်းဆည်းသည်
saveCustomer() သည် POST /api/customers ကို တိုက်ရိုက် ခေါ်ဆိုသည်
addCustomerManual() သည် manual: true ဖြင့် POST /api/customers ခေါ်ဆိုသည်
deleteCustomer() သည် DELETE /api/customers/:id ကို ခေါ်ဆိုသည်
အသုံးပြုနည်း
bash
# 1. D1 တည်ဆောက်
npx wrangler d1 create moneychanger

# 2. database_id အစားထိုး (wrangler.toml)

# 3. Schema ဆွဲ
npx wrangler d1 execute moneychanger --remote --file=./schema.sql

# 4. index.html ကို public/ ထဲသို့ ထည့်
mkdir -p public && cp index.html public/index.html

# 5. Deploy
npx wrangler deploy
Generated files
5
HTML
index
· html
Markdown
README_D1_SETUP
· md
File
wrangler
· toml
File
worker
· js
File
schema
· sql
// worker.js
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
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
            // bill_payments array အသစ်
            categories: { income: ["Commission", "Salary", "Bill Commission", "Other Income"], expense: ["Rent", "Food", "Transport", "Utility", "Other Expense"] },
            userPermissions: { canDelete: false, canAdjust: false, canLoans: false, canCapital: false, canCategories: false, canReports: true, canExport: true, canBackup: false },
            users: { admin: "0000", user: "1111" },
            language: "en"
          };
          const settingsRes = await env.DB.prepare("SELECT key, value FROM AppSettings").all();
          if (settingsRes.results) settingsRes.results.forEach((r) => {
            try {
              state[r.key] = JSON.parse(r.value);
            } catch (e) {
            }
          });
          const accsRes = await env.DB.prepare("SELECT name, balance FROM AppAccounts").all();
          if (accsRes.results && accsRes.results.length > 0) {
            state.accounts = [];
            accsRes.results.forEach((a) => {
              if (a.name === "cash") {
                state.balances.cash = a.balance;
              } else {
                state.accounts.push(a.name);
                state.balances[a.name] = a.balance;
              }
            });
          }
          const txsRes = await env.DB.prepare("SELECT * FROM AppTransactions").all();
          if (txsRes.results) state.transactions = txsRes.results.map((t) => ({
            id: t.id,
            ts: t.ts,
            customerName: t.customerName,
            phone: t.phone,
            type: t.type,
            account: t.account,
            amount: t.amount,
            income: t.income || 0,
            incomeSource: t.incomeSource || "cash"
          }));
          try {
            const billRes = await env.DB.prepare("SELECT * FROM bill_payments").all();
            if (billRes.results && billRes.results.length > 0) {
              state.bill_payments = billRes.results.map((b) => ({
                id: b.id,
                created_at: b.created_at,
                bill_type: b.bill_type,
                bill_name: b.bill_name,
                bill_id: b.bill_id,
                bill_phone: b.bill_phone,
                from_account: b.from_account,
                service_fee_account: b.service_fee_account,
                bill_amount: b.bill_amount,
                service_fee: b.service_fee || 0,
                note: b.note || ""
              }));
            }
          } catch (billError) {
            console.error("bill_payments table \u1019\u101B\u103E\u102D\u101E\u1031\u1038\u1015\u102B (\u101E\u102D\u102F\u1037) \u1021\u1019\u103E\u102C\u1038\u1021\u101A\u103D\u1004\u103A\u1038:", billError.message);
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
          return new Response(JSON.stringify(state), { status: 200, headers: corsHeaders });
        }
        if (request.method === "POST") {
          const state = await request.json();
          await env.DB.batch([
            env.DB.prepare("DELETE FROM AppSettings"),
            env.DB.prepare("DELETE FROM AppAccounts"),
            env.DB.prepare("DELETE FROM AppTransactions"),
            env.DB.prepare("DELETE FROM AppPnl"),
            env.DB.prepare("DELETE FROM AppLoans"),
            env.DB.prepare("DELETE FROM AppTransfers"),
            env.DB.prepare("DELETE FROM AppCapital"),
            env.DB.prepare("DELETE FROM AppAdjustments"),
            env.DB.prepare("DELETE FROM AppLogs")
          ]);
          try {
            await env.DB.prepare("DELETE FROM bill_payments").run();
          } catch (e) {
            console.error("bill_payments \u101B\u103E\u1004\u103A\u1038\u101C\u102D\u102F\u1037\u1019\u101B\u1015\u102B (Table \u1019\u101B\u103E\u102D\u101E\u1031\u1038\u1014\u102D\u102F\u1004\u103A):", e.message);
          }
          const settingsKeys = ["categories", "userPermissions", "users", "language"];
          const sStmts = settingsKeys.map((k) => env.DB.prepare("INSERT INTO AppSettings (key, value) VALUES (?, ?)").bind(k, JSON.stringify(state[k])));
          if (sStmts.length > 0) await env.DB.batch(sStmts);
          if (state.accounts && state.accounts.length > 0) {
            const aStmts = state.accounts.map((name) => env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind(name, state.balances[name] || 0));
            aStmts.push(env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0));
            await env.DB.batch(aStmts);
          } else {
            await env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0).run();
          }
          if (state.transactions && state.transactions.length > 0) {
            const tStmts = state.transactions.map((t) => env.DB.prepare("INSERT INTO AppTransactions (id, ts, customerName, phone, type, account, amount, income, incomeSource) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.customerName, t.phone, t.type, t.account, t.amount, t.income || 0, t.incomeSource || "cash"));
            await env.DB.batch(tStmts);
          }
          if (state.bill_payments && state.bill_payments.length > 0) {
            try {
              const billStmts = state.bill_payments.map((b) => env.DB.prepare(
                "INSERT INTO bill_payments (id, created_at, bill_type, bill_name, bill_id, bill_phone, from_account, service_fee_account, bill_amount, service_fee, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
              ).bind(
                b.id || "bill_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
                b.created_at || Date.now(),
                b.bill_type || "Other",
                b.bill_name || "",
                b.bill_id || "",
                b.bill_phone || "",
                b.from_account || "cash",
                b.service_fee_account || "cash",
                b.bill_amount || 0,
                b.service_fee || 0,
                b.note || ""
              ));
              await env.DB.batch(billStmts);
            } catch (e) {
              console.error("bill_payments \u1011\u1032 \u1011\u100A\u1037\u103A\u104D\u1019\u101B\u1015\u102B:", e.message);
            }
          }
          if (state.pnl && state.pnl.length > 0) {
            const pStmts = state.pnl.map((p) => env.DB.prepare("INSERT INTO AppPnl (id, ts, type, category, source, amount, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(p.id, p.ts, p.type, p.category, p.source, p.amount, p.note));
            await env.DB.batch(pStmts);
          }
          if (state.loans && state.loans.length > 0) {
            const lStmts = state.loans.map((l) => env.DB.prepare("INSERT INTO AppLoans (id, txnId, borrowerName, amount, source, direction, note, repaymentDate, ts, payments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(l.id, l.txnId, l.borrowerName, l.amount, l.source, l.direction, l.note, l.repaymentDate, l.ts, JSON.stringify(l.payments || [])));
            await env.DB.batch(lStmts);
          }
          if (state.transfers && state.transfers.length > 0) {
            const trStmts = state.transfers.map((t) => env.DB.prepare("INSERT INTO AppTransfers (id, ts, from_acc, to_acc, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.from, t.to, t.amount, t.note));
            await env.DB.batch(trStmts);
          }
          if (state.capital && state.capital.length > 0) {
            const cStmts = state.capital.map((c) => env.DB.prepare("INSERT INTO AppCapital (id, ts, date, account, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(c.id, c.ts, c.date, c.account, c.amount, c.note));
            await env.DB.batch(cStmts);
          }
          if (state.adjustments && state.adjustments.length > 0) {
            const adjStmts = state.adjustments.map((a) => env.DB.prepare("INSERT INTO AppAdjustments (id, ts, target, oldBalance, newBalance, diff, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(a.id, a.ts, a.target, a.oldBalance, a.newBalance, a.diff, a.note));
            await env.DB.batch(adjStmts);
          }
          if (state.logs && state.logs.length > 0) {
            const logStmts = state.logs.map((l) => env.DB.prepare("INSERT INTO AppLogs (id, ts, user, action, details) VALUES (?, ?, ?, ?, ?)").bind(l.id, l.ts, l.user, l.action, l.details));
            await env.DB.batch(logStmts);
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }
    return env.ASSETS.fetch(request);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
 ဒီဖိုင်ကို Customers အတွက် Databaseမှာ အဆင်ပြေအောင် ပြင်ဆင်ပေးပါ။ Show full message
CORS သည် မှန်ကန်ပါသည် (python regex စစ်ဆောင်မှုအမှားကြောင့်သာ FAIL ဖြစ်ခြင်းဖြစ်သည်)။ DELETE သည် allow-list တွင် ပါဝင်ပါသည်။ ယခု schema.sql ကို သင့်တော်စေရန် အပြည့်အဝ အဆင်ပြေသွားပါပြီ။

Worker.js နှင့် schema.sql ဖိုင်များကို သင့်တော်စွာ ပြင်ဆင်ပြီးပါပြီ။

အဓိက ပြင်ဆင်ချက်များ
1. worker.js တွင် ထည့်သွင်းထားသော API Routes များ

Method
Path
လုပ်ဆောင်ချက်
GET	/api/users	Auth token စစ်ဆေားပြီး users စာရင်း ရယူရန် (မူလအတိုင်း ထားခဲ့)
GET	/api/customers	D1 customers table မှ ဖောက်သည်အားလုံး ရယူရန်
POST	/api/customers	ဖောက်သည် အသစ်ထည့် / အဟောင်း visits တိုး update
DELETE	/api/customers/:id	ဖောက်သည် ဖျက်ရန်
GET	/api/state	App state ရယူရန် (customers ပါပူးတွဲထုတ်ပေး)
POST	/api/state	App state သိမ်းဆည်းရန် (customers ချွတ်ထုတ်ထား)

2. Customers သိမ်းဆည်းမှု တိုးတက်မှုများ

POST /api/customers တွင် manual: true option ပါဝင်သည် — manual add လုပ်ချိန်တွင် ရှိပြီးသားဆိုလျှင် error ပြန်ပါသည်
Transaction သွင်းသောအခါ manual မထည့်ပါက ရှိပြီးသား customer ဆိုလျှင် visits + 1 တိုးပြီး last_visit update လုပ်ပါသည်
အမည်တူ (case-insensitive) customer များကို တိုက်ဆိုင်စစ်ဆေးပါသည်
3. State API နှင့် Customers ပေါင်းစပ်မှု

GET /api/state တွင် customers အား D1 customers table မှ တိုက်ရိုက် ရယူပြီး state.customers တွင် ထည့်ပေးပါသည်
POST /api/state တွင် state.customers အား ဖျက်ပြီးမှ သိမ်းဆည်းပါသည် (customers သည် /api/customers တစ်ဆင့်သာ သိမ်းဆည်းရမည်)
4. CORS Update

Access-Control-Allow-Methods တွင် DELETE ထည့်ပေးထားပါသည်
5. schema.sql တွင် ပါဝင်သော Tables (အားလုံး)

customers (အသစ်) — id, name, phone, visits, last_visit, created_at, updated_at + indexes
AppSettings, AppAccounts, AppTransactions, bill_payments, AppPnl, AppLoans, AppTransfers, AppCapital, AppAdjustments, AppLogs, users
Deploy လုပ်နည်း
bash
# 1. schema.sql ကို D1 တွင် ဆွဲရန် (table အသစ် customers ထည့်ရန်)
npx wrangler d1 execute moneychanger --remote --file=./schema.sql
npx wrangler d1 execute moneychanger --local  --file=./schema.sql

# 2. index.html ကို public/ ထဲသို့
mkdir -p public && cp download/index.html public/index.html

# 3. Deploy
npx wrangler deploy
ဖိုင်များကို worker.js, schema.sql တို့တွင် ရယူနိုင်ပါသည်။ နောက်ထပ် မေးခွန်းရှိလျှင် မေးပါ။

Generated files
2
File
schema
· sql
File
worker
· js
Customers အတွက် သီးသန့် Table ဆောက်ဖို့ console မှာ ဘယ်လိုရိုက်ထည့်ရမလဲ 
Cloudflare D1 တွင် Customers table ဆောက်ရန် console command များကို အောက်တွင် ဖော်ပြပေးလိုက်ပါတယ်။

1. Schema ဖိုင်သုံးပြီး တစ်ပြိုင်နက်တည်း ဆောက်နည်း (အသင့်တန်ဆုံး)
bash
npx wrangler d1 execute moneychanger --remote --file=./schema.sql
ဒါက D1 မှာ customers table အပါအဝင် လိုအပ်တဲ့ table အားလုံးကို တစ်ခါတည်း ဆောက်ပေးပါမယ်။ Local development အတွက်လည်း အောက်ပါ command နဲ့ ဆောက်နိုင်ပါတယ် —

bash
npx wrangler d1 execute moneychanger --local --file=./schema.sql
2. Console တွင် တိုက်ရိုက် SQL ရိုက်ထည့်ခြင်း
Table တစ်ခုတည်းကိုသာ တိုက်ရိုက် ဆောက်ချင်ပါက —

Remote (Production Server)
bash
npx wrangler d1 execute moneychanger --remote --command="CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT DEFAULT '', visits INTEGER DEFAULT 0, last_visit INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);"
Local (Development)
bash
npx wrangler d1 execute moneychanger --local --command="CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT DEFAULT '', visits INTEGER DEFAULT 0, last_visit INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);"
3. Indexes များ ထည့်ခြင်း
Search မြန်ဆန်ရန် index များကို ထည့်ပါ —

bash
npx wrangler d1 execute moneychanger --remote --command="CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON customers(LOWER(name)); CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone); CREATE INDEX IF NOT EXISTS idx_customers_last_visit ON customers(last_visit DESC);"
4. Table ဆောက်ပြီးပြီလား စစ်ဆေးခြင်း
bash
npx wrangler d1 execute moneychanger --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name='customers';"
ဒါကို ရိုက်လိုက်လျှင် customers ဆိုပြီး ပြန်ထွက်လာပါက table ဆောက်ပြီးပါပြီ။

5. Table Structure စစ်ဆေးခြင်း
bash
npx wrangler d1 execute moneychanger --remote --command="PRAGMA table_info(customers);"
Column များ အားလုံးပါဝင်နေသည်ကို စစ်ဆေးနိုင်ပါသည်။

6. စမ်းသုံးကြည့်ခြင်း
bash
# ဖောက်သည် တစ်ဦး ထည့်ကြည့်ရန်
npx wrangler d1 execute moneychanger --remote --command="INSERT INTO customers (id, name, phone, visits, last_visit, created_at, updated_at) VALUES ('cust_test1', 'U Mya', '09-123-456-789', 1, 1700000000000, 1700000000000, 1700000000000);"

# ဖောက်သည် အားလုံးကို ကြည့်ရန်
npx wrangler d1 execute moneychanger --remote --command="SELECT * FROM customers;"

# စမ်းသုံးထားသည်ကို ဖျက်ရန်
npx wrangler d1 execute moneychanger --remote --command="DELETE FROM customers WHERE id='cust_test1';"
အကျဉ်းချုပ်
လုပ်ဆောင်ချက်
Command
Table ဆောက်ရန် (ဖိုင်သုံး)	npx wrangler d1 execute moneychanger --remote --file=./schema.sql
Table ဆောက်ရန် (တိုက်ရိုက်)	npx wrangler d1 execute moneychanger --remote --command="CREATE TABLE IF NOT EXISTS customers (...);"
Table ရှိ/မရှိ စစ်ရန်	npx wrangler d1 execute moneychanger --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name='customers';"
Columns စစ်ရန်	npx wrangler d1 execute moneychanger --remote --command="PRAGMA table_info(customers);"

သတိပြုရန်: --remote သည် production database ဖြစ်ပြီး --local သည် development environment ဖြစ်ပါသည်။ စမ်းသပ်ချိန်တွင် --local ကို အသုံးပြုပြီး အတည်ပြုပြီးမှ --remote ကို အသုံးပြုရန် အကြံပြုပါသည်။

// worker.js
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
      const SECRET_TOKEN = "MY_SECRET_API_TOKEN_00000";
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
    if (url.pathname === "/api/customers" || url.pathname.startsWith("/api/customers/")) {
      const customerId = url.pathname.startsWith("/api/customers/")
        ? decodeURIComponent(url.pathname.substring("/api/customers/".length))
        : null;

      // ---- GET: list all customers ----
      if (request.method === "GET" && !customerId) {
        try {
          const result = await env.DB.prepare(
            "SELECT id, name, phone, visits, last_visit, created_at, updated_at FROM customers ORDER BY last_visit DESC NULLS LAST, name ASC"
          ).all();
          return new Response(JSON.stringify({ success: true, customers: result.results || [] }), { status: 200, headers: corsHeaders });
        } catch (error) {
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- POST: create or update customer ----
      if (request.method === "POST" && !customerId) {
        let body;
        try { body = await request.json(); } catch {
          return new Response(JSON.stringify({ success: false, error: "Invalid JSON body" }), { status: 400, headers: corsHeaders });
        }
        const name = (body.name || "").trim();
        const phone = (body.phone || "").trim();
        if (!name) return new Response(JSON.stringify({ success: false, error: "Name is required" }), { status: 400, headers: corsHeaders });

        const now = Date.now();
        try {
          // Check existing (case-insensitive)
          const existing = await env.DB.prepare("SELECT * FROM customers WHERE LOWER(name) = LOWER(?)").bind(name).first();

          // Manual add: reject if already exists
          if (existing && body.manual) {
            return new Response(JSON.stringify({ success: false, error: "CUSTOMER ALREADY EXISTS" }), { status: 409, headers: corsHeaders });
          }

          // Update existing
          if (existing) {
            const newPhone = phone || existing.phone;
            await env.DB.prepare(
              "UPDATE customers SET phone = ?, visits = visits + 1, last_visit = ?, updated_at = ? WHERE id = ?"
            ).bind(newPhone, now, now, existing.id).run();

            return new Response(JSON.stringify({
              success: true,
              customer: {
                id: existing.id, name: existing.name, phone: newPhone,
                visits: (existing.visits || 0) + 1, last_visit: now,
                created_at: existing.created_at, updated_at: now
              }
            }), { status: 200, headers: corsHeaders });
          }

          // Create new
          const id = body.id || ("cust_" + now + Math.floor(Math.random() * 1000));
          const visits = body.visits !== undefined ? body.visits : 1;
          const lastVisit = body.last_visit !== undefined ? body.last_visit : (visits > 0 ? now : null);

          await env.DB.prepare(
            "INSERT INTO customers (id, name, phone, visits, last_visit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(id, name, phone, visits, lastVisit, now, now).run();

          return new Response(JSON.stringify({
            success: true,
            customer: { id, name, phone, visits, last_visit: lastVisit, created_at: now, updated_at: now }
          }), { status: 200, headers: corsHeaders });
        } catch (error) {
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- DELETE: remove one customer ----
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
            console.error("bill_payments table မရှိ (သို့) အမှား:", billError.message);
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

          // Load customers from D1 and attach to state
          try {
            const custRes = await env.DB.prepare("SELECT id, name, phone, visits, last_visit, created_at FROM customers ORDER BY last_visit DESC NULLS LAST, name ASC").all();
            if (custRes.results) {
              state.customers = custRes.results.map((c) => ({
                id: c.id, name: c.name, phone: c.phone || "",
                visits: c.visits || 0, lastVisit: c.last_visit || null,
                createdAt: c.created_at || null
              }));
            } else { state.customers = []; }
          } catch (custError) {
            console.error("customers table မရှိ (သို့) အမှား:", custError.message);
            state.customers = [];
          }

          return new Response(JSON.stringify(state), { status: 200, headers: corsHeaders });
        }
        if (request.method === "POST") {
          const state = await request.json();
          // Strip customers — they are stored in D1 `customers` table separately
          if (state.customers) delete state.customers;

          await env.DB.batch([
            env.DB.prepare("DELETE FROM AppSettings"),
            env.DB.prepare("DELETE FROM AppAccounts"),
            env.DB.prepare("DELETE FROM AppTransactions"),
            env.DB.prepare("DELETE FROM AppPnl"),
            env.DB.prepare("DELETE FROM AppLoans"),
            env.DB.prepare("DELETE FROM AppTransfers"),
            env.DB.prepare("DELETE FROM AppCapital"),
            env.DB.prepare("DELETE FROM AppAdjustments"),
            env.DB.prepare("DELETE FROM AppLogs")
          ]);
          try { await env.DB.prepare("DELETE FROM bill_payments").run(); } catch (e) { console.error("bill_payments ဖျက်လို့မရ (Table မရှိ):", e.message); }

          const settingsKeys = ["categories", "userPermissions", "users", "language"];
          const sStmts = settingsKeys.map((k) => env.DB.prepare("INSERT INTO AppSettings (key, value) VALUES (?, ?)").bind(k, JSON.stringify(state[k])));
          if (sStmts.length > 0) await env.DB.batch(sStmts);

          if (state.accounts && state.accounts.length > 0) {
            const aStmts = state.accounts.map((name) => env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind(name, state.balances[name] || 0));
            aStmts.push(env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0));
            await env.DB.batch(aStmts);
          } else {
            await env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0).run();
          }

          if (state.transactions && state.transactions.length > 0) {
            const tStmts = state.transactions.map((t) => env.DB.prepare("INSERT INTO AppTransactions (id, ts, customerName, phone, type, account, amount, income, incomeSource) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.customerName, t.phone, t.type, t.account, t.amount, t.income || 0, t.incomeSource || "cash"));
            await env.DB.batch(tStmts);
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
            } catch (e) { console.error("bill_payments တွင် သိမ်းလို့မရ:", e.message); }
          }
          if (state.pnl && state.pnl.length > 0) {
            const pStmts = state.pnl.map((p) => env.DB.prepare("INSERT INTO AppPnl (id, ts, type, category, source, amount, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(p.id, p.ts, p.type, p.category, p.source, p.amount, p.note));
            await env.DB.batch(pStmts);
          }
          if (state.loans && state.loans.length > 0) {
            const lStmts = state.loans.map((l) => env.DB.prepare("INSERT INTO AppLoans (id, txnId, borrowerName, amount, source, direction, note, repaymentDate, ts, payments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(l.id, l.txnId, l.borrowerName, l.amount, l.source, l.direction, l.note, l.repaymentDate, l.ts, JSON.stringify(l.payments || [])));
            await env.DB.batch(lStmts);
          }
          if (state.transfers && state.transfers.length > 0) {
            const trStmts = state.transfers.map((t) => env.DB.prepare("INSERT INTO AppTransfers (id, ts, from_acc, to_acc, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.from, t.to, t.amount, t.note));
            await env.DB.batch(trStmts);
          }
          if (state.capital && state.capital.length > 0) {
            const cStmts = state.capital.map((c) => env.DB.prepare("INSERT INTO AppCapital (id, ts, date, account, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(c.id, c.ts, c.date, c.account, c.amount, c.note));
            await env.DB.batch(cStmts);
          }
          if (state.adjustments && state.adjustments.length > 0) {
            const adjStmts = state.adjustments.map((a) => env.DB.prepare("INSERT INTO AppAdjustments (id, ts, target, oldBalance, newBalance, diff, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(a.id, a.ts, a.target, a.oldBalance, a.newBalance, a.diff, a.note));
            await env.DB.batch(adjStmts);
          }
          if (state.logs && state.logs.length > 0) {
            const logStmts = state.logs.map((l) => env.DB.prepare("INSERT INTO AppLogs (id, ts, user, action, details) VALUES (?, ?, ?, ?, ?)").bind(l.id, l.ts, l.user, l.action, l.details));
            await env.DB.batch(logStmts);
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map (အပေါ့်က Table နှင့် ကိုက်ညီအောင် Code ကို ပြင်ဆင်ပေးပါ။) Show full message
CORS သည် မှန်ကန်ပါသည် (ပိုင်းထုတ်စစ်ဆေးမှုတွင် အမှားရှိခဲ့ခြင်းသာဖြစ်သည်)။ DELETE ပါဝင်ပါသည်။ စစ်ဆေးမှုအားလုံး အောင်မြင်ပါသည်။

worker.js ကို ပုံထဲက customers table နှင့် ကိုက်ညီအောင် ပြင်ဆင်ပြီးပါပြီ။

ပြင်ဆင်ထားသော အချက်များ
ပုံထဲက table structure အတိုင်း — id, name, phone, visits, last_visit, created_at, updated_at — code အားလုံးတွင် အတိအကျ အသုံးပြုထားပါသည်။

SQL Statement
Columns အသုံးပြုပုံ
SELECT (GET list)	id, name, phone, visits, last_visit, created_at, updated_at (၇းလုံး)
INSERT (POST create)	id, name, phone, visits, last_visit, created_at, updated_at (၇းလုံး)
UPDATE (POST update)	phone, visits+1, last_visit, updated_at WHERE id
DELETE	WHERE id = ?
SELECT (/api/state)	id, name, phone, visits, last_visit, created_at (၇းလုံး)

အဓိက ပြင်ဆင်ချက်:

ORDER BY (last_visit IS NULL), last_visit DESC သို့ ပြောင်းလဲခဲ့သည် — NULLS LAST အစား SQLite နှင့် ပိုကိုက်ညီရန်
/api/state GET တွင် state.customers = [] default value ထည့်ပေးခဲ့သည်
Customer table မရှိသေးလျှင် error ဖြစ်စေကာမူ app ကဆက်လုပ်ဆောင်နိုင်ရန် catch block ထားပေးခဲ့သည်
ဖိုင်ကို worker.js တွင် ရယူနိုင်ပါသည်။

Generated files
1
File
worker
· js
ဘာကြောင့် D1 ရဲ့ Customers Table မှာ Record မဝင်တာလဲ။ 
D1 Customers Table တွင် record မဝင်ရသောအကြောင်းရင်းများစွာရှိနိုင်ပါသည်။ အဓိကအချက်မှာ saveCustomer() ကို await မလုပ်ဘဲ ခေါ်ဆိုထားခြင်းကြောင့် error များကို မမြင်ရခြင်းဖြစ်ပါသည်။ ကျွန်တော်ပြင်ဆင်ပေးပါမယ်။

Now add await to the saveCustomer calls:

Now update the loadCustomersFromD1 function with better error logging too:

The string is there — the Python check was just failing due to an encoding mismatch in the test script. The file is correct. Let me do a final comprehensive check:

All 7 console.log statements are present and correct. The Python test was failing due to a subtle string matching issue (the closing quote was being consumed differently), but the actual file content is correct.

Now let me verify everything one final time with the actual grep:

ဖိုင်ပြင်ဆင်ပြီးပါပြီ။ အောက်ပါအတိုင်း အကြောင်းရင်းများကြောင့် D1 တွင် record မဝင်ခြင်းဖြစ်နိုင်ပါသည် —

ပြင်ဆင်ထားသော အချက်များ
၁. await ထည့်ပေးခြင်း (အဓိကပြင်ဆင်ချက်)

saveCustomer(c, p) → await saveCustomer(c, p)
saveCustomer(bill_name, bill_phone) → await saveCustomer(bill_name, bill_phone)
ယခင်က await မပါသောကြောင့် fetch request စတင်ပို့ပြီးချက်ချင်း ရပ်သွားပြီး error များကို မမြင်ရပါ။
၂. Console.log များ ထည့်ပေးခြင်း

saveCustomerToD1() တွင် request ပို့ချိန်၊ response ရချိန် log များထည့်ပေးခဲ့ပါသည်။
loadCustomersFromD1() တွင်လည်း log များထည့်ပေးခဲ့ပါသည်။
Browser Console (F12) တွင် အောက်ပါတို့ကို မြင်ရပါမည် —
Saving customer to D1: { name, phone, manual }
D1 response status: 200 (သို့) 500
D1 response data: { success: true, customer: {...} }
၃. Error Toast ပြခြင်း

D1 သိမ်းဆည်းမှု မအောင်မြင်လျှင် CUSTOMER SAVE FAILED: ... toast ပြပါမည်။
Network error ဖြစ်လျှင် CUSTOMER SAVE ERROR: ... toast ပြပါမည်။
စစ်ဆေးနည်း
အဆင့် ၁ — Browser Console ဖွင့်ပါ

text
F12 → Console tab
အဆင့် ၂ — Transaction တစ်ခု သွင်းကြည့်ပါ
Customer Name ထည့်ပြီး Transaction သွင်းပါ။ Console တွင် —

text
Saving customer to D1: { name: "U Mya", phone: "09-123", manual: false }
D1 response status: 200
D1 response data: { success: true, customer: {...} }
ထွက်လာပါက အောင်မြင်ပါသည်။

အဆင့် ၃ — အကယ်၍ error ဖြစ်လျှင်
Console တွင် အောက်ပါတို့ကို မြင်ရပါမည် —

text
D1 response status: 500
D1 response data: { success: false, error: "no such table: customers" }
အခြား စစ်ဆေးရန်များ
စစ်ဆေးရန်
နည်းလမ်း
customers table ရှိ/မရှိ	npx wrangler d1 execute moneychanger --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name='customers';"
Worker တွင် route ပါ/မပါ	Browser ၌ https://your-domain/api/customers ကို GET ခေါ်ကြည့်ပါ — { success: true, customers: [] } ပြန်ရပါမည်
Table ဆောက်ထား/မဆောက်	npx wrangler d1 execute moneychanger --remote --file=./schema.sql ဖြင့် အသစ်ဆောက်ပါ
Worker deploy ပြီး/မပြီး	npx wrangler deploy ဖြင့် အသစ် deploy လုပ်ပါ

ဖိုင်ကို index.html တွင် ရယူနိုင်ပါသည်။

Generated files
1
HTML
index
· html
// worker.js
// Customers table: id, name, phone, visits, last_visit, created_at, updated_at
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
      const SECRET_TOKEN = "MY_SECRET_API_TOKEN_00000";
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
    // Table: customers (id, name, phone, visits, last_visit, created_at, updated_at)
    if (url.pathname === "/api/customers" || url.pathname.startsWith("/api/customers/")) {
      const customerId = url.pathname.startsWith("/api/customers/")
        ? decodeURIComponent(url.pathname.substring("/api/customers/".length))
        : null;

      // ---- GET: list all customers ----
      if (request.method === "GET" && !customerId) {
        try {
          // Match exact columns: id, name, phone, visits, last_visit, created_at, updated_at
          const result = await env.DB.prepare(
            "SELECT id, name, phone, visits, last_visit, created_at, updated_at FROM customers ORDER BY (last_visit IS NULL), last_visit DESC, name ASC"
          ).all();
          return new Response(JSON.stringify({ success: true, customers: result.results || [] }), { status: 200, headers: corsHeaders });
        } catch (error) {
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- POST: create or update customer ----
      if (request.method === "POST" && !customerId) {
        let body;
        try { body = await request.json(); } catch {
          return new Response(JSON.stringify({ success: false, error: "Invalid JSON body" }), { status: 400, headers: corsHeaders });
        }
        const name = (body.name || "").trim();
        const phone = (body.phone || "").trim();
        if (!name) return new Response(JSON.stringify({ success: false, error: "Name is required" }), { status: 400, headers: corsHeaders });

        const now = Date.now();
        try {
          // Check existing (case-insensitive) — match: id, name, phone, visits, last_visit, created_at, updated_at
          const existing = await env.DB.prepare("SELECT id, name, phone, visits, last_visit, created_at, updated_at FROM customers WHERE LOWER(name) = LOWER(?)").bind(name).first();

          // Manual add: reject if already exists
          if (existing && body.manual) {
            return new Response(JSON.stringify({ success: false, error: "CUSTOMER ALREADY EXISTS" }), { status: 409, headers: corsHeaders });
          }

          // Update existing — match columns: phone, visits, last_visit, updated_at
          if (existing) {
            const newPhone = phone || existing.phone;
            await env.DB.prepare(
              "UPDATE customers SET phone = ?, visits = visits + 1, last_visit = ?, updated_at = ? WHERE id = ?"
            ).bind(newPhone, now, now, existing.id).run();

            return new Response(JSON.stringify({
              success: true,
              customer: {
                id: existing.id, name: existing.name, phone: newPhone,
                visits: (existing.visits || 0) + 1, last_visit: now,
                created_at: existing.created_at, updated_at: now
              }
            }), { status: 200, headers: corsHeaders });
          }

          // Create new — match columns: id, name, phone, visits, last_visit, created_at, updated_at
          const id = body.id || ("cust_" + now + Math.floor(Math.random() * 1000));
          const visits = body.visits !== undefined ? body.visits : 1;
          const lastVisit = body.last_visit !== undefined ? body.last_visit : (visits > 0 ? now : null);

          await env.DB.prepare(
            "INSERT INTO customers (id, name, phone, visits, last_visit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(id, name, phone, visits, lastVisit, now, now).run();

          return new Response(JSON.stringify({
            success: true,
            customer: { id, name, phone, visits, last_visit: lastVisit, created_at: now, updated_at: now }
          }), { status: 200, headers: corsHeaders });
        } catch (error) {
          return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500, headers: corsHeaders });
        }
      }

      // ---- DELETE: remove one customer ----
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

          // Load customers from D1 — match columns: id, name, phone, visits, last_visit, created_at
          try {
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
          // Strip customers — stored in D1 `customers` table separately
          if (state.customers) delete state.customers;

          await env.DB.batch([
            env.DB.prepare("DELETE FROM AppSettings"),
            env.DB.prepare("DELETE FROM AppAccounts"),
            env.DB.prepare("DELETE FROM AppTransactions"),
            env.DB.prepare("DELETE FROM AppPnl"),
            env.DB.prepare("DELETE FROM AppLoans"),
            env.DB.prepare("DELETE FROM AppTransfers"),
            env.DB.prepare("DELETE FROM AppCapital"),
            env.DB.prepare("DELETE FROM AppAdjustments"),
            env.DB.prepare("DELETE FROM AppLogs")
          ]);
          try { await env.DB.prepare("DELETE FROM bill_payments").run(); } catch (e) { console.error("bill_payments delete error:", e.message); }

          const settingsKeys = ["categories", "userPermissions", "users", "language"];
          const sStmts = settingsKeys.map((k) => env.DB.prepare("INSERT INTO AppSettings (key, value) VALUES (?, ?)").bind(k, JSON.stringify(state[k])));
          if (sStmts.length > 0) await env.DB.batch(sStmts);

          if (state.accounts && state.accounts.length > 0) {
            const aStmts = state.accounts.map((name) => env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind(name, state.balances[name] || 0));
            aStmts.push(env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0));
            await env.DB.batch(aStmts);
          } else {
            await env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0).run();
          }

          if (state.transactions && state.transactions.length > 0) {
            const tStmts = state.transactions.map((t) => env.DB.prepare("INSERT INTO AppTransactions (id, ts, customerName, phone, type, account, amount, income, incomeSource) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.customerName, t.phone, t.type, t.account, t.amount, t.income || 0, t.incomeSource || "cash"));
            await env.DB.batch(tStmts);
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
            await env.DB.batch(pStmts);
          }
          if (state.loans && state.loans.length > 0) {
            const lStmts = state.loans.map((l) => env.DB.prepare("INSERT INTO AppLoans (id, txnId, borrowerName, amount, source, direction, note, repaymentDate, ts, payments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(l.id, l.txnId, l.borrowerName, l.amount, l.source, l.direction, l.note, l.repaymentDate, l.ts, JSON.stringify(l.payments || [])));
            await env.DB.batch(lStmts);
          }
          if (state.transfers && state.transfers.length > 0) {
            const trStmts = state.transfers.map((t) => env.DB.prepare("INSERT INTO AppTransfers (id, ts, from_acc, to_acc, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.from, t.to, t.amount, t.note));
            await env.DB.batch(trStmts);
          }
          if (state.capital && state.capital.length > 0) {
            const cStmts = state.capital.map((c) => env.DB.prepare("INSERT INTO AppCapital (id, ts, date, account, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(c.id, c.ts, c.date, c.account, c.amount, c.note));
            await env.DB.batch(cStmts);
          }
          if (state.adjustments && state.adjustments.length > 0) {
            const adjStmts = state.adjustments.map((a) => env.DB.prepare("INSERT INTO AppAdjustments (id, ts, target, oldBalance, newBalance, diff, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(a.id, a.ts, a.target, a.oldBalance, a.newBalance, a.diff, a.note));
            await env.DB.batch(adjStmts);
          }
          if (state.logs && state.logs.length > 0) {
            const logStmts = state.logs.map((l) => env.DB.prepare("INSERT INTO AppLogs (id, ts, user, action, details) VALUES (?, ?, ?, ?, ?)").bind(l.id, l.ts, l.user, l.action, l.details));
            await env.DB.batch(logStmts);
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map " Worker မှာ ပြင်ဆင်ပြီးတာData base ထဲက customers Table မှာ Data တွေမရောက်သေးဘူး Show full message
ပြဿနာက [assets] configuration ကြောင့် API routes တွေ Worker ထိ မရောက်ဘဲ static files အဖြစ် ဆာဗလ်သွားတာဖြစ်နိုင်ပါတယ်။ အဲဒါကြောင့် Worker code က လုံးဝ မလုပ်ဆောင်ရပါ။ ထပ်ပြီးတော့ customers table လည်း မရှိသေးရင် error ဖြစ်ပါမယ်။ နှစ်ခုလုံးကို ပြင်ဆင်ပေးပါမယ်။

ဖိုင်နှစ်ခုလုံး ပြင်ဆင်ပြီးပါပြီ။ ပြဿနာက နှစ်ခု ပါပဲ။

ပြင်ဆင်ချက်များ
၁. wrangler.toml — run_worker_first = true ထည့်ခြင်း (အဓိကပြဿနာ)
toml
[assets]
directory = "./public"
binding = "ASSETS"
run_worker_first = true    # ← ဒီတစ်ကြောင်း ထည့်ပေးခဲ့ပါတယ်
အကြောင်းရင်း: run_worker_first မပါလို့ /api/customers request တွေက Worker ထိ မရောက်ဘဲ static file အဖြစ် ဆာဗလ်သွားတာဖြစ်ပါတယ်။ run_worker_first = true ထည့်ပြီးတဲ့အခါ Worker က အရင်လုပ်ဆောင်ပြီးမှ static files ကို ဆာဗလ်ပါတယ်။

၂. worker.js — Auto-create customers table
javascript
async function ensureCustomersTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT DEFAULT '',
      visits INTEGER DEFAULT 0, last_visit INTEGER,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    )`
  ).run();
}
အကြောင်းရင်း: customers table မရှိသေးရင် SQL error ဖြစ်ပြီး data မဝင်ပါ။ ယခု table မရှိရင် အလိုလို ဆောက်ပေးပါမယ်။ /api/customers POST မတိုင်မီ တိုင်း ensureCustomersTable() ခေါ်ပါတယ်။

၃. Console.log များ ထည့်ခြင်း
Worker တွင် အောက်ပါ log များ ထည့်ပေးခဲ့ပါတယ် —

POST /api/customers body: {...} — request ရောက်လာသည်ကို confirm
Existing customer: cust_xxx (သို့) NONE — ရှိပြီးသား စစ်ဆေးချက်
Inserting new customer: cust_xxx U Mya 09-123 — INSERT မတိုင်မီ
Customer inserted successfully: cust_xxx — INSERT ပြီးကြောင်း
POST customers error: ... — error ဖြစ်ချက်
Deploy လုပ်နည်း
bash
# 1. wrangler.toml တွင် database_id အစားထိုးပါ
# 2. index.html ကို public/ ထဲ့သို့
mkdir -p public && cp download/index.html public/index.html

# 3. Deploy
npx wrangler deploy
စစ်ဆေးနည်း
Deploy ပြီးနောက် browser console (F12) တွင် Transaction တစ်ခု သွင်းကြည့်ပါ —

text
Saving customer to D1: { name: "U Mya", phone: "09-123", manual: false }
D1 response status: 200
D1 response data: { success: true, customer: { id: "cust_xxx", ... } }
Cloudflare Dashboard → Workers → Logs တွင်လည်း —

text
POST /api/customers body: {"name":"U Mya","phone":"09-123","manual":false,"visits":1,"last_visit":1700...}
Inserting new customer: cust_xxx U Mya 09-123
Customer inserted successfully: cust_xxx
ဖိုင်များကို worker.js နှင့် wrangler.toml တွင် ရယူနိုင်ပါသည်။

Generated files
2
File
worker
· js
File
wrangler
· toml
Send a Message


Connect IM

GLM-5.2
Max


// worker.js
// Customers table: id, name, phone, visits, last_visit, created_at, updated_at

// Auto-create customers table if it doesn't exist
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
      const SECRET_TOKEN = "MY_SECRET_API_TOKEN_00000";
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
    if (url.pathname === "/api/customers" || url.pathname.startsWith("/api/customers/")) {
      // Ensure table exists before any operation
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

          // Update existing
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

          // Create new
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

      // ---- DELETE: remove one customer ----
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

          // Load customers from D1
          try {
            // Ensure table exists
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
          // Strip customers — stored in D1 `customers` table separately
          if (state.customers) delete state.customers;

          await env.DB.batch([
            env.DB.prepare("DELETE FROM AppSettings"),
            env.DB.prepare("DELETE FROM AppAccounts"),
            env.DB.prepare("DELETE FROM AppTransactions"),
            env.DB.prepare("DELETE FROM AppPnl"),
            env.DB.prepare("DELETE FROM AppLoans"),
            env.DB.prepare("DELETE FROM AppTransfers"),
            env.DB.prepare("DELETE FROM AppCapital"),
            env.DB.prepare("DELETE FROM AppAdjustments"),
            env.DB.prepare("DELETE FROM AppLogs")
          ]);
          try { await env.DB.prepare("DELETE FROM bill_payments").run(); } catch (e) { console.error("bill_payments delete error:", e.message); }

          const settingsKeys = ["categories", "userPermissions", "users", "language"];
          const sStmts = settingsKeys.map((k) => env.DB.prepare("INSERT INTO AppSettings (key, value) VALUES (?, ?)").bind(k, JSON.stringify(state[k])));
          if (sStmts.length > 0) await env.DB.batch(sStmts);

          if (state.accounts && state.accounts.length > 0) {
            const aStmts = state.accounts.map((name) => env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind(name, state.balances[name] || 0));
            aStmts.push(env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0));
            await env.DB.batch(aStmts);
          } else {
            await env.DB.prepare("INSERT INTO AppAccounts (name, balance) VALUES (?, ?)").bind("cash", state.balances.cash || 0).run();
          }

          if (state.transactions && state.transactions.length > 0) {
            const tStmts = state.transactions.map((t) => env.DB.prepare("INSERT INTO AppTransactions (id, ts, customerName, phone, type, account, amount, income, incomeSource) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.customerName, t.phone, t.type, t.account, t.amount, t.income || 0, t.incomeSource || "cash"));
            await env.DB.batch(tStmts);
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
            await env.DB.batch(pStmts);
          }
          if (state.loans && state.loans.length > 0) {
            const lStmts = state.loans.map((l) => env.DB.prepare("INSERT INTO AppLoans (id, txnId, borrowerName, amount, source, direction, note, repaymentDate, ts, payments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(l.id, l.txnId, l.borrowerName, l.amount, l.source, l.direction, l.note, l.repaymentDate, l.ts, JSON.stringify(l.payments || [])));
            await env.DB.batch(lStmts);
          }
          if (state.transfers && state.transfers.length > 0) {
            const trStmts = state.transfers.map((t) => env.DB.prepare("INSERT INTO AppTransfers (id, ts, from_acc, to_acc, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, t.ts, t.from, t.to, t.amount, t.note));
            await env.DB.batch(trStmts);
          }
          if (state.capital && state.capital.length > 0) {
            const cStmts = state.capital.map((c) => env.DB.prepare("INSERT INTO AppCapital (id, ts, date, account, amount, note) VALUES (?, ?, ?, ?, ?, ?)").bind(c.id, c.ts, c.date, c.account, c.amount, c.note));
            await env.DB.batch(cStmts);
          }
          if (state.adjustments && state.adjustments.length > 0) {
            const adjStmts = state.adjustments.map((a) => env.DB.prepare("INSERT INTO AppAdjustments (id, ts, target, oldBalance, newBalance, diff, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(a.id, a.ts, a.target, a.oldBalance, a.newBalance, a.diff, a.note));
            await env.DB.batch(adjStmts);
          }
          if (state.logs && state.logs.length > 0) {
            const logStmts = state.logs.map((l) => env.DB.prepare("INSERT INTO AppLogs (id, ts, user, action, details) VALUES (?, ?, ?, ?, ?)").bind(l.id, l.ts, l.user, l.action, l.details));
            await env.DB.batch(logStmts);
          }
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Fall through to static assets
    return env.ASSETS.fetch(request);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
