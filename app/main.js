// Hearth & Ledger — all state, maths and views. No network, no libraries.
const KEY = 'hearth-ledger-v1';

const DEFAULTS = {
  monthLabel: 'November 2026',
  incomes: [
    { name: 'Maya — salary, after tax', amount: 4200 },
    { name: 'Tom — salary, after tax', amount: 1850 },
    { name: 'Weekend market stall', amount: 250 }
  ],
  expenses: [
    { name: 'Rent', cat: 'needs', amount: 1450 },
    { name: 'Groceries & household basics', cat: 'needs', amount: 620 },
    { name: 'Gas, electricity & water', cat: 'needs', amount: 185 },
    { name: 'Bus passes & fuel', cat: 'needs', amount: 240 },
    { name: 'Home & car insurance', cat: 'needs', amount: 210 },
    { name: 'Minimum card payment', cat: 'needs', amount: 150 },
    { name: 'Eating out & takeaways', cat: 'wants', amount: 280 },
    { name: 'Streaming & apps', cat: 'wants', amount: 45 },
    { name: 'Gym & sports clubs', cat: 'wants', amount: 55 },
    { name: 'Clothes & shopping', cat: 'wants', amount: 220 },
    { name: 'Weekends away fund', cat: 'wants', amount: 150 },
    { name: 'Emergency fund top-up', cat: 'savings', amount: 400 },
    { name: 'Retirement pot', cat: 'savings', amount: 350 },
    { name: 'New car goal', cat: 'savings', amount: 200 }
  ],
  goal: { name: 'New car', target: 12000, saved: 2500, monthly: 350, rate: 4 },
  emergency: { essential: 2855, months: 6, savedAlready: 6800, monthly: 400 },
  bills: [
    { name: 'Rent', amount: 1450, due: 1, freq: 'Monthly', kind: 'Housing', paid: true },
    { name: 'Electricity & gas', amount: 132, due: 14, freq: 'Monthly', kind: 'Utilities', paid: false },
    { name: 'Water', amount: 53, due: 21, freq: 'Monthly', kind: 'Utilities', paid: false },
    { name: 'Broadband', amount: 49, due: 9, freq: 'Monthly', kind: 'Utilities', paid: true },
    { name: 'Mobile phones (×2)', amount: 38, due: 17, freq: 'Monthly', kind: 'Utilities', paid: false },
    { name: 'Home insurance', amount: 96, due: 25, freq: 'Monthly', kind: 'Insurance', paid: false },
    { name: 'Car insurance', amount: 114, due: 25, freq: 'Monthly', kind: 'Insurance', paid: false },
    { name: 'Video streaming', amount: 17, due: 5, freq: 'Monthly', kind: 'Subscription', paid: true },
    { name: 'Music streaming', amount: 12, due: 11, freq: 'Monthly', kind: 'Subscription', paid: false },
    { name: 'Cloud storage', amount: 9, due: 19, freq: 'Monthly', kind: 'Subscription', paid: false },
    { name: 'Gym membership', amount: 55, due: 3, freq: 'Monthly', kind: 'Subscription', paid: true },
    { name: 'TV licence', amount: 159, due: 28, freq: 'Yearly', kind: 'Subscription', paid: false }
  ]
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); if (s && s.incomes && s.expenses && s.bills) return s; }
  } catch (e) { /* storage unavailable — fall through to examples */ }
  return JSON.parse(JSON.stringify(DEFAULTS));
}
let state = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

const fmt = n => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = n => '$' + Math.round(n).toLocaleString('en-US');
const num = v => { const n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
const pct = (part, whole) => whole > 0 ? (part / whole * 100) : 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function totals() {
  const income = state.incomes.reduce((a, r) => a + num(r.amount), 0);
  const by = { needs: 0, wants: 0, savings: 0 };
  state.expenses.forEach(r => { by[r.cat] = (by[r.cat] || 0) + num(r.amount); });
  const out = by.needs + by.wants + by.savings;
  return { income, by, out, left: income - out, saveRate: pct(by.savings, income) };
}
function monthlyCost(b) { return b.freq === 'Yearly' ? num(b.amount) / 12 : b.freq === 'Weekly' ? num(b.amount) * 52 / 12 : num(b.amount); }
function billTotals() {
  const monthly = state.bills.reduce((a, b) => a + monthlyCost(b), 0);
  const due = state.bills.filter(b => !b.paid).reduce((a, b) => a + monthlyCost(b), 0);
  const paid = state.bills.filter(b => b.paid).reduce((a, b) => a + monthlyCost(b), 0);
  const subs = state.bills.filter(b => b.kind === 'Subscription').reduce((a, b) => a + monthlyCost(b), 0);
  return { monthly, due, paid, subs, count: state.bills.length };
}
function goalCalc(g) {
  const target = num(g.target), start = num(g.saved), monthly = num(g.monthly), r = num(g.rate) / 100 / 12;
  if (target <= start) return { months: 0, finalDate: 'Already there', interest: 0, contributed: 0 };
  if (monthly <= 0) return { months: Infinity, finalDate: '—', interest: 0, contributed: 0 };
  let bal = start, m = 0, interest = 0;
  while (bal < target && m < 1200) { const i = bal * r; interest += i; bal += i + monthly; m++; }
  const d = new Date(); d.setMonth(d.getMonth() + m);
  return { months: m, finalDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), interest, contributed: monthly * m };
}
function emergencyCalc(e) {
  const target = num(e.essential) * num(e.months);
  const short = Math.max(0, target - num(e.savedAlready));
  const monthsNeeded = num(e.monthly) > 0 ? Math.ceil(short / num(e.monthly)) : Infinity;
  return { target, short, monthsNeeded, covered: pct(num(e.savedAlready), target) };
}

const app = document.getElementById('app');
function barHTML(by, income) {
  const n = pct(by.needs, income), w = pct(by.wants, income), s = pct(by.savings, income);
  return `<div class="bar" role="img" aria-label="Needs ${n.toFixed(0)} percent, wants ${w.toFixed(0)} percent, savings ${s.toFixed(0)} percent">
    <i class="needs" style="width:${Math.min(n, 100)}%"></i><i class="wants" style="width:${Math.min(w, 100 - n)}%"></i><i class="save" style="width:${Math.min(s, 100 - n - w)}%"></i></div>
  <div class="legend"><span><span class="dot" style="background:var(--green)"></span><b>Needs</b> ${fmt0(by.needs)} · ${n.toFixed(1)}%</span>
  <span><span class="dot" style="background:var(--amber)"></span><b>Wants</b> ${fmt0(by.wants)} · ${w.toFixed(1)}%</span>
  <span><span class="dot" style="background:var(--blue)"></span><b>Savings</b> ${fmt0(by.savings)} · ${s.toFixed(1)}%</span></div>`;
}

/* ---------------- Dashboard ---------------- */
function viewDashboard() {
  const t = totals(), b = billTotals(), g = goalCalc(state.goal), em = emergencyCalc(state.emergency);
  const upcoming = [...state.bills].filter(x => !x.paid).sort((a, z) => a.due - z.due).slice(0, 5);
  const leftCls = t.left >= 0 ? 'good' : 'bad';
  return `<h1>Your household money, on one page</h1>
  <p class="lede">The Hartley household — two salaries, one market stall, a rented house and a car goal.
  This dashboard reads the same figures as the planner, the bill tracker and the calculators, so change a number anywhere and it changes everywhere.</p>
  <div class="grid cards">
    <div class="card"><div class="label">Money in — ${esc(state.monthLabel)}</div><div class="big">${fmt(t.income)}</div><div class="sub">${state.incomes.length} income sources in the planner</div></div>
    <div class="card"><div class="label">Planned out</div><div class="big">${fmt(t.out)}</div><div class="sub">Needs, wants and savings combined</div></div>
    <div class="card"><div class="label">Left unplanned</div><div class="big ${leftCls}">${fmt(t.left)}</div><div class="sub">${t.left >= 0 ? 'A buffer — give it a job in the planner, or it drifts.' : 'Over plan: spending exceeds income. Trim the planner.'}</div></div>
    <div class="card"><div class="label">Savings rate</div><div class="big">${t.saveRate.toFixed(1)}%</div><div class="sub">The 50/30/20 rule aims for 20% or more</div></div>
  </div>
  <div class="grid two" style="margin-top:1rem">
    <section class="card"><h2>Where the month goes</h2>${barHTML(t.by, t.income)}
      <p class="progress-note">Targets: needs ≤ 50%, wants ≤ 30%, savings ≥ 20%.
      ${t.by.needs <= t.income * 0.5 ? 'Needs are inside target.' : 'Needs are over the 50% line — see the checker for the exact overshoot.'}</p>
      <div class="cta-row"><a class="btnlike" href="#/planner">Open the monthly planner</a><a class="btnlike ghost" href="#/rule">Run the 50/30/20 check</a></div></section>
    <section class="card"><h2>Savings goal — ${esc(state.goal.name)}</h2>
      <div class="bar single"><i style="width:${Math.min(pct(num(state.goal.saved), num(state.goal.target)), 100)}%"></i></div>
      <p><b>${fmt(num(state.goal.saved))}</b> saved of <b>${fmt(num(state.goal.target))}</b> (${pct(num(state.goal.saved), num(state.goal.target)).toFixed(1)}%).
      At ${fmt(num(state.goal.monthly))} a month${num(state.goal.rate) ? ` plus ${num(state.goal.rate)}% yearly interest` : ''}, the goal lands in
      <b>${g.months === Infinity ? 'never — raise the monthly amount' : g.months + ' months (' + g.finalDate + ')'}</b>.</p>
      <div class="cta-row"><a class="btnlike ghost" href="#/savings">Try your own goal figures</a></div></section>
  </div>
  <div class="grid two" style="margin-top:1rem">
    <section class="card"><h2>Still to pay this month</h2>
      ${upcoming.length ? `<table><tr><th>Bill</th><th>Due</th><th class="num">Monthly cost</th></tr>${upcoming.map(x => `<tr><td>${esc(x.name)}</td><td>Day ${x.due}</td><td class="num">${fmt(monthlyCost(x))}</td></tr>`).join('')}</table>` : '<p>Every bill is marked paid. Nothing is outstanding.</p>'}
      <p class="progress-note">${b.count} bills and subscriptions cost <b>${fmt(b.monthly)}</b> a month in total; <b>${fmt(b.due)}</b> is still unpaid.</p>
      <div class="cta-row"><a class="btnlike ghost" href="#/bills">Open the bill tracker</a></div></section>
    <section class="card"><h2>Emergency fund</h2>
      <div class="bar single"><i style="width:${Math.min(em.covered, 100)}%"></i></div>
      <p><b>${fmt(num(state.emergency.savedAlready))}</b> held against a target of <b>${fmt(em.target)}</b>
      (${num(state.emergency.months)} months of essential spending at ${fmt(num(state.emergency.essential))} a month) — ${em.covered.toFixed(1)}% covered.
      ${em.short > 0 ? `Shortfall <b>${fmt(em.short)}</b>, about ${em.monthsNeeded === Infinity ? '— set a monthly top-up' : em.monthsNeeded + ' months at ' + fmt(num(state.emergency.monthly)) + ' a month'}.` : '<b>Fully funded.</b>'}</p>
      <div class="cta-row"><a class="btnlike ghost" href="#/emergency">Size it for your household</a></div></section>
  </div>`;
}

/* ---------------- Planner ---------------- */
function rowHTML(list, i, r) {
  const catCell = list === 'expenses'
    ? `<select class="cat" data-list="expenses" data-i="${i}" data-f="cat" aria-label="Category">
        <option value="needs" ${r.cat === 'needs' ? 'selected' : ''}>Needs</option>
        <option value="wants" ${r.cat === 'wants' ? 'selected' : ''}>Wants</option>
        <option value="savings" ${r.cat === 'savings' ? 'selected' : ''}>Savings</option></select>`
    : `<span class="cat pill">Income</span>`;
  return `<div class="rowline">
    <input data-list="${list}" data-i="${i}" data-f="name" value="${esc(r.name)}" aria-label="Name">
    ${catCell}
    <input data-list="${list}" data-i="${i}" data-f="amount" type="number" min="0" step="0.01" value="${num(r.amount)}" aria-label="Amount per month">
    <button type="button" class="iconbtn" data-remove="${list}:${i}" aria-label="Remove ${esc(r.name)}" title="Remove this row">×</button>
  </div>`;
}
function viewPlanner() {
  const t = totals();
  return `<h1>Monthly budget planner — ${esc(state.monthLabel)}</h1>
  <p class="lede">Every line is editable. Add a payslip, rename a category line, delete what you no longer pay —
  the totals strip at the bottom and the dashboard update as you type. Nothing is sent anywhere; the plan lives in this browser.</p>
  <div class="grid two">
    <section class="card"><h2>Money in</h2>
      <div class="rowline head"><span>Source</span><span class="cat">Type</span><span>Per month</span><span></span></div>
      ${state.incomes.map((r, i) => rowHTML('incomes', i, r)).join('')}
      <div class="actions"><button class="btn small" type="button" data-add="incomes">+ Add an income source</button>
      <span class="progress-note">Total in: <b>${fmt(t.income)}</b></span></div></section>
    <section class="card"><h2>Money out, by kind</h2>
      <div class="rowline head"><span>Item</span><span class="cat">Kind</span><span>Per month</span><span></span></div>
      ${state.expenses.map((r, i) => rowHTML('expenses', i, r)).join('')}
      <div class="actions"><button class="btn small" type="button" data-add="expenses">+ Add a spending line</button>
      <span class="progress-note">Total out: <b>${fmt(t.out)}</b></span></div></section>
  </div>
  <section class="card" style="margin-top:1rem"><h2>The shape of the month</h2>${barHTML(t.by, t.income)}
    <p class="progress-note">Kind decides the colour: Needs are the bills you cannot skip, Wants are the choices, Savings are paid to your future self first, not from what is left.</p></section>
  <div class="total-strip" role="status">
    <div class="cell"><div class="label">Income</div><div class="val">${fmt(t.income)}</div></div>
    <div class="cell"><div class="label">Needs</div><div class="val">${fmt(t.by.needs)}</div></div>
    <div class="cell"><div class="label">Wants</div><div class="val">${fmt(t.by.wants)}</div></div>
    <div class="cell"><div class="label">Savings</div><div class="val">${fmt(t.by.savings)}</div></div>
    <div class="cell"><div class="label">Left unplanned</div><div class="val" style="color:${t.left >= 0 ? '#9fd3b4' : '#f0a294'}">${fmt(t.left)}</div></div>
  </div>
  <div class="actions"><button class="btn ghost" type="button" id="print-plan">Print this plan</button>
  <a class="btn" href="#/rule" style="text-decoration:none">Check it against 50/30/20 →</a></div>`;
}

/* ---------------- 50/30/20 ---------------- */
function viewRule() {
  const t = totals();
  const targets = { needs: t.income * 0.5, wants: t.income * 0.3, savings: t.income * 0.2 };
  const rows = [
    { k: 'needs', label: 'Needs', targetPct: 50, mode: 'at most' },
    { k: 'wants', label: 'Wants', targetPct: 30, mode: 'at most' },
    { k: 'savings', label: 'Savings & debt-busting', targetPct: 20, mode: 'at least' }
  ].map(r => {
    const actual = t.by[r.k], p = pct(actual, t.income), diff = actual - targets[r.k];
    const ok = r.mode === 'at most' ? diff <= 0 : diff >= 0;
    return { ...r, actual, p, diff, ok };
  });
  const allOk = rows.every(r => r.ok);
  const worst = rows.filter(r => !r.ok).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  return `<h1>The 50 / 30 / 20 check</h1>
  <p class="lede">The classic rule of thumb: of your after-tax income, spend at most 50% on needs, at most 30% on wants,
  and put at least 20% to savings and extra debt payments. This checker reads your planner figures live — edit them in the
  <a href="#/planner">planner</a> and come back.</p>
  <section class="card"><h2>Your split on ${fmt(t.income)} of monthly income</h2>${barHTML(t.by, t.income)}
  <table style="margin-top:.6rem"><tr><th>Kind</th><th class="num">You spend</th><th class="num">Share</th><th class="num">Rule target</th><th class="num">Difference</th><th>Verdict</th></tr>
  ${rows.map(r => `<tr><td><b>${r.label}</b></td><td class="num">${fmt(r.actual)}</td><td class="num">${r.p.toFixed(1)}%</td>
    <td class="num">${r.mode} ${fmt(targets[r.k])} (${r.targetPct}%)</td>
    <td class="num">${r.diff >= 0 ? '+' : '−'}${fmt0(Math.abs(r.diff)).slice(0)}</td>
    <td class="${r.ok ? 'good' : 'bad'}"><b>${r.ok ? 'Inside the rule' : (r.mode === 'at most' ? 'Over by ' + fmt(Math.abs(r.diff)) : 'Short by ' + fmt(Math.abs(r.diff)))}</b></td></tr>`).join('')}
  </table></section>
  <div class="verdict ${allOk ? '' : 'warnbox'}" role="status">
    ${allOk ? `<h2 style="margin-top:0">This month passes the rule.</h2><p>Needs, wants and savings all sit inside their lines. The honest next step is not more trimming — it is checking the savings are aimed at something named, in the <a href="#/savings">savings goal</a> and <a href="#/emergency">emergency fund</a> tools.</p>`
    : `<h2 style="margin-top:0">One honest verdict: ${worst.label.toLowerCase()} ${worst.mode === 'at most' ? 'break' : 'miss'} the rule.</h2>
    <p>${worst.label} come to ${fmt(worst.actual)} against a ${worst.mode === 'at most' ? 'ceiling' : 'floor'} of ${fmt(targets[worst.k])} — a gap of <b>${fmt(Math.abs(worst.diff))} a month</b> (${fmt(Math.abs(worst.diff) * 12)} a year).
    ${worst.k === 'needs' ? 'Needs are the hardest to move: the levers are housing, transport and the minimum payments — renegotiate, refinance or downsize one line in the planner and watch this page change.' : worst.k === 'wants' ? 'Wants are the fastest lever: pick the single largest wants line in the planner and halve it for one month as an experiment.' : 'Close the gap from the top line of the planner: move the difference out on payday, before the month can spend it.'}</p>`}
  </div>
  <section class="card" style="margin-top:1rem"><h2>What counts where</h2>
  <div class="grid three">
    <div><h3>Needs (≤ 50%)</h3><ul class="tight"><li>Rent or mortgage, council tax</li><li>Groceries and household basics</li><li>Gas, electricity, water, broadband</li><li>Transport to work, insurance</li><li>Minimum debt payments</li></ul></div>
    <div><h3>Wants (≤ 30%)</h3><ul class="tight"><li>Eating out, takeaways, hobbies</li><li>Streaming, apps, subscriptions</li><li>Clothes beyond the basics</li><li>Holidays and weekends away</li></ul></div>
    <div><h3>Savings (≥ 20%)</h3><ul class="tight"><li>Emergency fund top-ups</li><li>Retirement and investing</li><li>Named goals — car, deposit, course</li><li>Debt payments above the minimum</li></ul></div>
  </div></section>`;
}

/* ---------------- Savings goal ---------------- */
function viewSavings() {
  const g = state.goal, c = goalCalc(g);
  const noInterest = num(g.rate) > 0 ? Math.ceil(Math.max(0, num(g.target) - num(g.saved)) / Math.max(1, num(g.monthly))) : c.months;
  return `<h1>Savings-goal calculator</h1>
  <p class="lede">Name the thing, price it, say what you already have and what you can put away each month.
  The calculator compounds interest monthly and tells you the month you arrive — and what the interest paid for.</p>
  <div class="grid two">
    <section class="card"><h2>Your goal</h2>
      <div class="field"><label for="g-name">What are you saving for?</label><input id="g-name" data-goal="name" value="${esc(g.name)}"></div>
      <div class="field"><label for="g-target">Target price ($)</label><input id="g-target" data-goal="target" type="number" min="0" step="10" value="${num(g.target)}"></div>
      <div class="field"><label for="g-saved">Already saved ($)</label><input id="g-saved" data-goal="saved" type="number" min="0" step="10" value="${num(g.saved)}"></div>
      <div class="field"><label for="g-monthly">Saved each month ($)</label><input id="g-monthly" data-goal="monthly" type="number" min="0" step="10" value="${num(g.monthly)}"></div>
      <div class="field"><label for="g-rate">Yearly interest on the savings account (%)</label><input id="g-rate" data-goal="rate" type="number" min="0" step="0.1" value="${num(g.rate)}">
      <div class="hint">Leave at 0 for a jar-on-the-shelf goal. Interest is compounded monthly.</div></div>
    </section>
    <section class="card" aria-live="polite"><h2>The answer</h2>
      ${c.months === Infinity ? `<p class="result-big">Never, as set</p><p>With no monthly saving the pot cannot grow to ${fmt(num(g.target))}. Add a monthly amount — even $25 a month starts the clock.</p>`
      : c.months === 0 ? `<p class="result-big">Already funded</p><p>You hold ${fmt(num(g.saved))} against a ${fmt(num(g.target))} target. Name the next goal and aim the same monthly amount at it.</p>`
      : `<p class="result-big">${c.months} months</p>
      <p>Your <b>${esc(g.name)}</b> arrives in <b>${c.finalDate}</b>.</p>
      <ul class="tight">
        <li>You will put in <b>${fmt(c.contributed)}</b> over those ${c.months} months.</li>
        <li>Interest adds <b>${fmt(c.interest)}</b> — ${num(g.rate) > 0 ? `without it you would need ${noInterest} months, so the account buys you ${Math.max(0, noInterest - c.months)} month(s).` : 'raise the rate above 0 to see what a paying account would add.'}</li>
        <li>Progress today: <b>${pct(num(g.saved), num(g.target)).toFixed(1)}%</b> of the target.</li>
        <li>Doubling the monthly saving to ${fmt(num(g.monthly) * 2)} would take ${goalCalc({ ...g, monthly: num(g.monthly) * 2 }).months} months instead.</li>
      </ul>
      <div class="bar single"><i style="width:${Math.min(pct(num(g.saved), num(g.target)), 100)}%"></i></div>`}
      <div class="cta-row"><a class="btnlike ghost" href="#/planner">Fund it from the planner</a><a class="btnlike ghost" href="#/emergency">Or protect the basics first</a></div>
    </section>
  </div>`;
}

/* ---------------- Bills ---------------- */
function viewBills() {
  const b = billTotals();
  const sorted = state.bills.map((x, i) => ({ ...x, i })).sort((a, z) => a.due - z.due);
  return `<h1>Bills &amp; subscriptions tracker</h1>
  <p class="lede">Every regular payment the household owes, on one list, sorted by the day of the month it leaves the account.
  Tick a bill when it is paid — the still-to-pay total drops at once. Yearly bills are shown at their monthly cost so the month stays honest.</p>
  <div class="grid cards">
    <div class="card"><div class="label">Regular payments</div><div class="big">${b.count}</div><div class="sub">Bills and subscriptions tracked</div></div>
    <div class="card"><div class="label">True monthly cost</div><div class="big">${fmt(b.monthly)}</div><div class="sub">Yearly bills spread over 12 months</div></div>
    <div class="card"><div class="label">Still to pay</div><div class="big ${b.due > 0 ? 'warn' : 'good'}">${fmt(b.due)}</div><div class="sub">${fmt(b.paid)} already marked paid</div></div>
    <div class="card"><div class="label">Subscriptions alone</div><div class="big">${fmt(b.subs)}<span style="font-size:1rem">/mo</span></div><div class="sub">${fmt(b.subs * 12)} a year — the classic leak</div></div>
  </div>
  <section class="card" style="margin-top:1rem"><h2>By due day</h2>
  <table><tr><th>Paid</th><th>Bill</th><th class="hidep">Kind</th><th>Due</th><th class="hidep">How often</th><th class="num">Amount</th><th class="num">Monthly cost</th><th></th></tr>
  ${sorted.map(x => `<tr class="${x.paid ? 'paid' : ''}"><td><input type="checkbox" data-paid="${x.i}" ${x.paid ? 'checked' : ''} aria-label="Mark ${esc(x.name)} paid"></td>
    <td class="name"><b>${esc(x.name)}</b></td><td class="hidep">${esc(x.kind)}</td><td>Day ${x.due} ${x.due <= 7 && !x.paid ? '<span class="pill due">due soon</span>' : ''}</td>
    <td class="hidep">${esc(x.freq)}</td><td class="num">${fmt(num(x.amount))}</td><td class="num">${fmt(monthlyCost(x))}</td>
    <td><button type="button" class="iconbtn" data-remove-bill="${x.i}" aria-label="Remove ${esc(x.name)}">×</button></td></tr>`).join('')}
  </table>
  <p class="progress-note">Salary lands on day 1 in this example household; ${state.bills.filter(x => !x.paid && x.due <= 7).length} unpaid bill(s) fall in the first week — keep that much untouched in the account.</p>
  <div class="actions"><button class="btn small" type="button" id="mark-all-paid">Mark every bill paid</button>
  <button class="btn small ghost" type="button" id="mark-all-unpaid">Start the month over (all unpaid)</button></div></section>
  <section class="card" style="margin-top:1rem"><h2>Add a bill or subscription</h2>
    <div class="grid three">
      <div class="field"><label for="nb-name">Name</label><input id="nb-name" placeholder="e.g. Piano lessons"></div>
      <div class="field"><label for="nb-amount">Amount ($)</label><input id="nb-amount" type="number" min="0" step="0.01" placeholder="40"></div>
      <div class="field"><label for="nb-due">Due day of month (1–31)</label><input id="nb-due" type="number" min="1" max="31" step="1" placeholder="15"></div>
      <div class="field"><label for="nb-freq">How often</label><select id="nb-freq"><option>Monthly</option><option>Yearly</option><option>Weekly</option></select></div>
      <div class="field"><label for="nb-kind">Kind</label><select id="nb-kind"><option>Subscription</option><option>Utilities</option><option>Housing</option><option>Insurance</option><option>Other</option></select></div>
      <div class="field"><label>&nbsp;</label><button class="btn" type="button" id="add-bill" style="width:100%">Add to the tracker</button></div>
    </div>
    <p class="progress-note" id="nb-msg" role="status"></p></section>`;
}

/* ---------------- Emergency fund ---------------- */
function viewEmergency() {
  const e = state.emergency, c = emergencyCalc(e);
  const tiers = [3, 6, 9].map(m => ({ m, amt: num(e.essential) * m, done: num(e.savedAlready) >= num(e.essential) * m }));
  return `<h1>Emergency-fund calculator</h1>
  <p class="lede">The fund is not savings for a thing — it is the months of life that keep running when income stops.
  Size it from essential spending only: rent, food, utilities, transport, insurance and minimum payments. In the example household those come to $2,855 a month, straight from the needs lines of the planner.</p>
  <div class="grid two">
    <section class="card"><h2>Your essentials</h2>
      <div class="field"><label for="e-essential">Essential spending per month ($)</label><input id="e-essential" data-em="essential" type="number" min="0" step="10" value="${num(e.essential)}">
      <div class="hint">Needs only — no eating out, no holidays, no shopping beyond basics.</div></div>
      <div class="field"><label for="e-months">Months of cover: <b id="e-months-val">${num(e.months)}</b></label>
      <input id="e-months" data-em="months" type="range" min="1" max="12" step="1" value="${num(e.months)}">
      <div class="hint">3 months is the starter target; 6 suits one-income or self-employed households; 9–12 for single earners with dependants.</div></div>
      <div class="field"><label for="e-saved">Already in the fund ($)</label><input id="e-saved" data-em="savedAlready" type="number" min="0" step="10" value="${num(e.savedAlready)}"></div>
      <div class="field"><label for="e-monthly">Top-up per month ($)</label><input id="e-monthly" data-em="monthly" type="number" min="0" step="10" value="${num(e.monthly)}"></div>
    </section>
    <section class="card" aria-live="polite"><h2>Your target</h2>
      <p class="result-big">${fmt(c.target)}</p>
      <p>${num(e.months)} months × ${fmt(num(e.essential))} of essentials. You hold <b>${fmt(num(e.savedAlready))}</b> — <b>${c.covered.toFixed(1)}%</b> of the target.</p>
      <div class="bar single"><i style="width:${Math.min(c.covered, 100)}%"></i></div>
      ${c.short > 0 ? `<p>Shortfall: <b>${fmt(c.short)}</b>. At ${fmt(num(e.monthly))} a month the fund is complete in
        <b>${c.monthsNeeded === Infinity ? '— (set a top-up above $0)' : c.monthsNeeded + ' months'}</b>.</p>`
      : `<p class="good"><b>Fully funded.</b> Further top-ups can go to a named goal instead — the calculator next door will aim them.</p>`}
      <table style="margin-top:.5rem"><tr><th>Milestone</th><th class="num">Amount</th><th>Status</th></tr>
      ${tiers.map(t => `<tr><td>${t.m} months of cover</td><td class="num">${fmt(t.amt)}</td><td class="${t.done ? 'good' : ''}">${t.done ? '<b>Reached</b>' : fmt(Math.max(0, t.amt - num(e.savedAlready))) + ' to go'}</td></tr>`).join('')}
      </table>
      <div class="cta-row"><a class="btnlike ghost" href="#/savings">Aim spare money at a goal</a></div>
    </section>
  </div>
  <section class="card" style="margin-top:1rem"><h2>Where to keep it</h2>
  <ul class="tight"><li><b>Instant access, separate account.</b> Same bank is fine; a different account name — “Do Not Touch — Emergencies” — is better.</li>
  <li><b>Not invested.</b> The fund&rsquo;s job is to be there on the worst week, not to grow.</li>
  <li><b>Refill rule:</b> any month you dip into it, the top-up in the planner doubles until it is whole again.</li></ul></section>`;
}

/* ---------------- Guide ---------------- */
function viewGuide() {
  return `<h1>The Hearth &amp; Ledger guide</h1>
  <p class="lede">Four habits, in the order this site is built around. Each one links to the tool that does it — reading is optional, the tools work either way.</p>
  <div class="grid two">
    <section class="card"><h2>1 · See the whole month</h2><p>Most budgets fail because they live in five apps and a memory. Put every income and every regular cost on one page first — the <a href="#/planner">monthly planner</a> — and give every dollar a line before the month starts. Unplanned money is spent money; the planner&rsquo;s “left unplanned” figure should be small and deliberate.</p></section>
    <section class="card"><h2>2 · Balance the three kinds</h2><p>The <a href="#/rule">50/30/20 check</a> is a diagnostic, not a law. If needs eat 65% of income, no amount of skipping coffee fixes it — the fix is structural (housing, transport, debt). If wants are the leak, the fix is quick and painless by comparison. The checker names which problem you actually have, in dollars.</p></section>
    <section class="card"><h2>3 · Pay the safety net first</h2><p>Before goals, build the floor: the <a href="#/emergency">emergency fund</a>. Start with one month of essentials, then three. It converts a broken boiler from a credit-card spiral into an inconvenience — which is the entire difference between a budget that survives a bad month and one that doesn&rsquo;t.</p></section>
    <section class="card"><h2>4 · Aim savings at named things</h2><p>“Save more” fails; “$350 a month to the new car, arriving next October” works. The <a href="#/savings">savings-goal calculator</a> turns a wish into a date. And once a month, open the <a href="#/bills">bill tracker</a> and cancel one subscription you forgot you had — in the example household, subscriptions alone leak $1,275 a year.</p></section>
  </div>
  <section class="card" style="margin-top:1rem"><h2>A worked month, end to end</h2>
  <p>The example household earns $6,300, plans $4,555 out and leaves $1,745 unplanned on purpose — that is the buffer for the costs no planner predicts.
  Needs sit at 45.3% (inside the rule), wants at 11.9% (well inside), savings at 15.1% (short of 20% — the checker says so, in dollars: $310 a month).
  Their honest next move, which this site makes obvious, is to move $310 of the unplanned buffer into savings on payday and pass the rule without spending a cent less on living.</p>
  <div class="cta-row"><a class="btnlike" href="#/planner">Start your own plan</a><a class="btnlike ghost" href="#/">Back to the dashboard</a></div></section>`;
}

/* ---------------- Router & events ---------------- */
const routes = { '': viewDashboard, planner: viewPlanner, rule: viewRule, savings: viewSavings, bills: viewBills, emergency: viewEmergency, guide: viewGuide };
function render() {
  const key = (location.hash.replace(/^#\//, '').split('/')[0]) || '';
  const view = routes[key] || viewDashboard;
  app.innerHTML = view();
  document.querySelectorAll('.mainnav a').forEach(a => a.classList.toggle('active', a.dataset.nav === (key || 'dashboard')));
  bind();
  app.focus({ preventScroll: true }); window.scrollTo(0, 0);
}
function bind() {
  document.querySelectorAll('[data-list]').forEach(el => {
    el.addEventListener('input', () => { const r = state[el.dataset.list][+el.dataset.i]; r[el.dataset.f] = el.dataset.f === 'amount' ? num(el.value) : el.value; save(); softRender(); });
    el.addEventListener('change', () => render());
  });
  document.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => { const [l, i] = b.dataset.remove.split(':'); state[l].splice(+i, 1); save(); render(); }));
  document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.add === 'incomes') state.incomes.push({ name: 'New income source', amount: 0 });
    else state.expenses.push({ name: 'New spending line', cat: 'wants', amount: 0 });
    save(); render();
  }));
  document.querySelectorAll('[data-goal]').forEach(el => el.addEventListener('input', () => { state.goal[el.dataset.goal] = el.dataset.goal === 'name' ? el.value : num(el.value); save(); softRender(); }));
  document.querySelectorAll('[data-em]').forEach(el => el.addEventListener('input', () => { state.emergency[el.dataset.em] = num(el.value); save(); softRender(); const v = document.getElementById('e-months-val'); if (v) v.textContent = state.emergency.months; }));
  document.querySelectorAll('[data-paid]').forEach(el => el.addEventListener('change', () => { state.bills[+el.dataset.paid].paid = el.checked; save(); render(); }));
  document.querySelectorAll('[data-remove-bill]').forEach(b => b.addEventListener('click', () => { state.bills.splice(+b.dataset.removeBill, 1); save(); render(); }));
  const addBill = document.getElementById('add-bill');
  if (addBill) addBill.addEventListener('click', () => {
    const name = document.getElementById('nb-name').value.trim();
    const amount = num(document.getElementById('nb-amount').value);
    const due = Math.min(31, Math.max(1, Math.round(num(document.getElementById('nb-due').value) || 15)));
    const msg = document.getElementById('nb-msg');
    if (!name || amount <= 0) { msg.textContent = 'Give the bill a name and an amount above $0 — it was not added.'; return; }
    state.bills.push({ name, amount, due, freq: document.getElementById('nb-freq').value, kind: document.getElementById('nb-kind').value, paid: false });
    save(); render();
  });
  const allPaid = document.getElementById('mark-all-paid');
  if (allPaid) allPaid.addEventListener('click', () => { state.bills.forEach(b => b.paid = true); save(); render(); });
  const allUnpaid = document.getElementById('mark-all-unpaid');
  if (allUnpaid) allUnpaid.addEventListener('click', () => { state.bills.forEach(b => b.paid = false); save(); render(); });
  const printBtn = document.getElementById('print-plan');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
}
// Re-render without stealing focus from the field being typed in (planner/calculators).
let softTimer = null;
function softRender() {
  const a = document.activeElement;
  const keep = a && a.dataset ? (a.dataset.list || a.dataset.goal || a.dataset.em || '') + ':' + (a.dataset.i || '') + ':' + (a.dataset.f || '') : null;
  clearTimeout(softTimer);
  softTimer = setTimeout(() => {
    const sel = a && a.selectionStart;
    render();
    if (keep) {
      const [kind, i, f] = keep.split(':');
      const el = document.querySelector(`[data-list="${kind}"][data-i="${i}"][data-f="${f}"]`) || document.querySelector(`[data-goal="${f}"]`) || document.querySelector(`[data-em="${f}"]`);
      if (el) { el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) { /* number inputs */ } }
    }
  }, 450);
}
document.getElementById('reset-all').addEventListener('click', () => { state = JSON.parse(JSON.stringify(DEFAULTS)); save(); render(); });
window.addEventListener('hashchange', render);
render();
