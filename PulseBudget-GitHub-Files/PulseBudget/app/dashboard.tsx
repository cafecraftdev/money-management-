"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiFetch } from "./firebase";

type Tx = { id: number; type: "income" | "expense"; amount: number; category: string; date: string; merchant: string; account: string; note: string; recurring: boolean };
type Budget = { id: number; category: string; limit: number };
type Profile = { displayName: string; currency: "INR"; monthlyIncomeTarget: number; savingsTarget: number };
type User = { name: string; email: string; authenticated: boolean };
type View = "overview" | "transactions" | "budgets" | "reports" | "settings";

const now = new Date();
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const categories = ["Housing", "Food & Dining", "Transportation", "Shopping", "Utilities", "Education", "Entertainment", "Other"];
const colors: Record<string, string> = { Housing: "#29e69d", "Food & Dining": "#3b82f6", Transportation: "#22d3ee", Shopping: "#f8c545", Utilities: "#9b7aea", Education: "#ff966b", Entertainment: "#ff6b7a", Other: "#8fa5ba", Income: "#29e69d" };
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const dateLabel = (value: string) => new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`));
const monthLabel = (value: string) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(`${value}-01T00:00:00`));
const nav: { id: View; label: string; icon: string }[] = [{id:"overview",label:"Overview",icon:"⌂"},{id:"transactions",label:"Transactions",icon:"⇄"},{id:"budgets",label:"Budgets",icon:"◎"},{id:"reports",label:"Reports",icon:"▥"},{id:"settings",label:"Settings",icon:"⚙"}];

export default function Dashboard({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [view, setView] = useState<View>("overview");
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [profile, setProfile] = useState<Profile>({ displayName: user.name, currency: "INR", monthlyIncomeTarget: 120000, savingsTarget: 30 });
  const [month, setMonth] = useState(currentMonth);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [editing, setEditing] = useState<Tx | null>(null);
  const [txOpen, setTxOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/api/transactions").then(r => r.ok ? r.json() : null).catch(() => null),
      apiFetch("/api/budgets").then(r => r.ok ? r.json() : null).catch(() => null),
      apiFetch("/api/profile").then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([t,b,p]) => { if (!active) return; if (t?.transactions?.length) setTransactions(t.transactions); if (b?.budgets?.length) setBudgets(b.budgets); if (p?.profile) setProfile(p.profile); setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 2600); return () => window.clearTimeout(timer); }, [toast]);

  const monthTx = useMemo(() => transactions.filter(t => t.date.startsWith(month)), [transactions, month]);
  const filtered = useMemo(() => monthTx.filter(t => typeFilter === "all" || t.type === typeFilter).filter(t => categoryFilter === "All" || t.category === categoryFilter).filter(t => !search || `${t.merchant} ${t.note} ${t.category}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => b.date.localeCompare(a.date) || b.id - a.id), [monthTx,typeFilter,categoryFilter,search]);
  const income = monthTx.filter(t => t.type === "income").reduce((s,t) => s + t.amount, 0);
  const expenses = monthTx.filter(t => t.type === "expense").reduce((s,t) => s + t.amount, 0);
  const balance = income - expenses;
  const savingsRate = income ? Math.max(0, Math.round(balance / income * 100)) : 0;
  const totals = useMemo(() => { const map = new Map<string,number>(); monthTx.filter(t => t.type === "expense").forEach(t => map.set(t.category,(map.get(t.category)||0)+t.amount)); return [...map].map(([category,value]) => ({category,value})).sort((a,b) => b.value-a.value); }, [monthTx]);
  const months = useMemo(() => { const values = new Set(transactions.map(t => t.date.slice(0,7))); for(let i=0;i<5;i++){ const d=new Date(now.getFullYear(),now.getMonth()-i,1); values.add(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`); } return [...values].sort().reverse(); }, [transactions]);

  const notify = (message: string) => setToast(message);
  const switchView = (next: View) => { setView(next); setMobileNav(false); window.scrollTo({top:0,behavior:"smooth"}); };
  const openTx = (tx?: Tx) => { setEditing(tx || null); setTxOpen(true); };

  async function saveTx(payload: Omit<Tx,"id">) {
    const method = editing ? "PUT" : "POST";
    const body = editing ? {...payload,id:editing.id} : payload;
    let saved: Tx = editing ? {...payload,id:editing.id} : {...payload,id:Date.now()};
    try { const response = await apiFetch("/api/transactions",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}); if(response.ok) saved=(await response.json()).transaction; } catch {}
    setTransactions(current => editing ? current.map(t => t.id === editing.id ? saved : t) : [saved,...current]);
    setTxOpen(false); setEditing(null); notify(editing ? "Transaction updated" : "Transaction added");
  }
  async function deleteTx(id: number) {
    try {
      const response = await apiFetch(`/api/transactions?id=${id}`,{method:"DELETE"});
      if (!response.ok) { notify("Could not delete transaction"); return; }
      setTransactions(current => current.filter(t => t.id !== id)); setTxOpen(false); setEditing(null); notify("Transaction deleted");
    } catch { notify("Could not delete transaction"); }
  }
  async function saveBudget(data: Omit<Budget,"id">) {
    let saved: Budget = editingBudget ? {...data,id:editingBudget.id} : {...data,id:Date.now()};
    try { const response=await apiFetch("/api/budgets",{method:editingBudget?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editingBudget?{...data,id:editingBudget.id}:data)}); if(response.ok) saved=(await response.json()).budget; } catch {}
    setBudgets(current => editingBudget ? current.map(b => b.id===editingBudget.id?saved:b) : [...current,saved]); setBudgetOpen(false); setEditingBudget(null); notify("Budget saved");
  }
  async function deleteBudget(id: number) {
    try {
      const response = await apiFetch(`/api/budgets?id=${id}`,{method:"DELETE"});
      if (!response.ok) { notify("Could not delete budget"); return; }
      setBudgets(current => current.filter(b => b.id !== id)); setBudgetOpen(false); setEditingBudget(null); notify("Budget deleted");
    } catch { notify("Could not delete budget"); }
  }
  async function saveSettings(event: FormEvent) { event.preventDefault(); await apiFetch("/api/profile",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(profile)}).catch(()=>null); notify("Settings saved"); }
  function exportCsv() { const rows=[["Date","Type","Description","Category","Account","Amount INR","Note"],...filtered.map(t=>[t.date,t.type,t.merchant,t.category,t.account,t.amount,t.note])]; const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(",")).join("\n"); const link=document.createElement("a"); link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); link.download=`pulsebudget-${month}.csv`; link.click(); URL.revokeObjectURL(link.href); notify("Report downloaded"); }

  const title = view === "overview" ? "Your money, clearly." : nav.find(n => n.id===view)?.label;
  return <div className="app-shell">
    <div className="glow glow-a"/><div className="glow glow-b"/>
    <button className="mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Open navigation">☰</button>
    {mobileNav && <button className="nav-backdrop" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="brand"><span className="pulse">⌁</span><strong>Pulse<span>Budget</span></strong></div>
      <nav>{nav.map(item=><button key={item.id} className={view===item.id?"active":""} onClick={()=>switchView(item.id)}><i>{item.icon}</i><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-bottom">
        <div className="account"><div className="avatar">{profile.displayName.slice(0,2).toUpperCase()}</div><div><strong>{profile.displayName}</strong><small>Secure workspace</small></div><button onClick={onSignOut} aria-label="Sign out">⌄</button></div>
        <div className="tip"><strong>✦ Smart note</strong><p>Your savings rate is {savingsRate}%. Tracking regularly makes budgeting easier.</p></div>
      </div>
    </aside>
    <main>
      <header className="page-header"><div><p className="eyebrow">{monthLabel(month)} snapshot</p><h1>{title}</h1><p>{subtitle(view,profile.displayName)}</p></div><div className="header-actions"><label className="month-picker">▣<select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>{view==="reports"?<button className="primary" onClick={exportCsv}>⇩ <span>Export report</span></button>:view==="budgets"?<button className="primary" onClick={()=>{setEditingBudget(null);setBudgetOpen(true)}}>＋ <span>Add budget</span></button>:<button className="primary" onClick={()=>openTx()}>＋ <span>Add transaction</span></button>}</div></header>
      {loading && <div className="loader"><span/></div>}
      {view==="overview" && <Overview income={income} expenses={expenses} balance={balance} savingsRate={savingsRate} tx={filtered} totals={totals} onEdit={openTx} onDelete={deleteTx} onAll={()=>switchView("transactions")} onCategory={setCategoryFilter}/>} 
      {view==="transactions" && <Transactions tx={filtered} search={search} setSearch={setSearch} type={typeFilter} setType={setTypeFilter} category={categoryFilter} setCategory={setCategoryFilter} onEdit={openTx} onDelete={deleteTx}/>} 
      {view==="budgets" && <Budgets budgets={budgets} totals={totals} onEdit={budget=>{setEditingBudget(budget);setBudgetOpen(true)}}/>}
      {view==="reports" && <Reports income={income} expenses={expenses} savingsRate={savingsRate} totals={totals} tx={monthTx}/>} 
      {view==="settings" && <Settings user={user} profile={profile} setProfile={setProfile} save={saveSettings} onSignOut={onSignOut}/>} 
    </main>
    <div className="mobile-tabs">{nav.slice(0,4).map(n=><button key={n.id} className={view===n.id?"active":""} onClick={()=>switchView(n.id)}><i>{n.icon}</i><span>{n.label}</span></button>)}</div>
    {txOpen && <TransactionDialog transaction={editing} save={saveTx} remove={deleteTx} close={()=>{setTxOpen(false);setEditing(null)}}/>}
    {budgetOpen && <BudgetDialog budget={editingBudget} existing={budgets.map(b=>b.category)} save={saveBudget} remove={deleteBudget} close={()=>{setBudgetOpen(false);setEditingBudget(null)}}/>}
    {toast && <div className="toast">✓ {toast}</div>}
  </div>;
}

function subtitle(view: View,name:string){ if(view==="overview") return `Welcome, ${name.split(/[\s@]/)[0]}. Track every rupee with confidence.`; if(view==="transactions") return "Search, filter, add, and edit your complete money history."; if(view==="budgets") return "Give every category a clear monthly spending limit."; if(view==="reports") return "Understand your month and download a clean report."; return "Personalize your workspace and savings goals."; }

function Overview({income,expenses,balance,savingsRate,tx,totals,onEdit,onDelete,onAll,onCategory}:{income:number;expenses:number;balance:number;savingsRate:number;tx:Tx[];totals:{category:string;value:number}[];onEdit:(t:Tx)=>void;onDelete:(id:number)=>void;onAll:()=>void;onCategory:(c:string)=>void}){
  const cards=[{label:"Balance",value:money(balance),icon:"▰",tone:"green",note:"Available this month"},{label:"Income",value:money(income),icon:"↗",tone:"blue",note:`${tx.filter(t=>t.type==="income").length} income entries`},{label:"Expenses",value:money(expenses),icon:"↘",tone:"red",note:`${tx.filter(t=>t.type==="expense").length} expense entries`},{label:"Savings rate",value:`${savingsRate}%`,icon:"◔",tone:"green",note:savingsRate>=30?"Above your 30% goal":"Working toward 30%"}];
  return <div className="stack"><section className="metrics">{cards.map(c=><article key={c.label} className={`metric ${c.tone}`}><i>{c.icon}</i><div><span>{c.label} ⓘ</span><strong>{c.value}</strong><small>{c.note}</small></div></article>)}</section><section className="analytics"><article className="panel chart"><PanelTitle title="Cash flow" text="Income and expenses across the month"/><CashChart tx={tx}/></article><article className="panel categories"><PanelTitle title="Spending by category" text="Select a category to filter"/><Donut totals={totals} total={expenses} select={onCategory}/></article></section><article className="panel recent"><div className="panel-head"><PanelTitle title="Recent transactions" text="Your latest money activity"/><button className="text-action" onClick={onAll}>View all transactions ›</button></div><Table tx={tx.slice(0,5)} edit={onEdit} remove={onDelete} compact/></article></div>;
}
function PanelTitle({title,text}:{title:string;text:string}){return <div className="panel-title"><h2>{title}</h2><p>{text}</p></div>}

function CashChart({tx}:{tx:Tx[]}){
  const values=useMemo(()=>{const checkpoints=[5,10,15,20,25,31];let inc=0,exp=0;const a:number[]=[];const b:number[]=[];checkpoints.forEach((d,i)=>{const prev=i?checkpoints[i-1]:0;tx.forEach(t=>{const day=Number(t.date.slice(-2));if(day>prev&&day<=d){if(t.type==="income")inc+=t.amount;else exp+=t.amount}});a.push(inc);b.push(exp)});const max=Math.max(1000,...a,...b);const points=(arr:number[])=>arr.map((v,i)=>`${50+i*92},${194-v/max*142}`).join(" ");return{inc:points(a),exp:points(b),max}},[tx]);
  return <div className="chart-wrap"><div className="legend"><span><i className="green-dot"/>Income</span><span><i className="blue-dot"/>Expenses</span></div><svg viewBox="0 0 550 220" role="img" aria-label="Monthly cash flow chart"><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#29e69d" stopOpacity=".26"/><stop offset="1" stopColor="#29e69d" stopOpacity="0"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3b82f6" stopOpacity=".22"/><stop offset="1" stopColor="#3b82f6" stopOpacity="0"/></linearGradient></defs>{[52,100,147,194].map(y=><line key={y} x1="50" x2="515" y1={y} y2={y}/>) }<text x="3" y="57">{compact(values.max)}</text><text x="22" y="198">₹0</text><polygon points={`50,194 ${values.inc} 510,194`} fill="url(#g1)"/><polygon points={`50,194 ${values.exp} 510,194`} fill="url(#g2)"/><polyline className="income-line" points={values.inc}/><polyline className="expense-line" points={values.exp}/>{["1","6","11","16","21","26"].map((d,i)=><text key={d} x={45+i*92} y="215">{d} day</text>)}</svg></div>;
}
function compact(v:number){return v>=100000?`₹${(v/100000).toFixed(1)}L`:v>=1000?`₹${Math.round(v/1000)}K`:money(v)}

function Donut({totals,total,select}:{totals:{category:string;value:number}[];total:number;select:(c:string)=>void}){let deg=0;const gradient=totals.length?totals.map(t=>{const start=deg;deg+=total?t.value/total*360:0;return `${colors[t.category]||colors.Other} ${start}deg ${deg}deg`}).join(","):"#20344a 0deg 360deg";return <div className="donut-grid"><div className="donut" style={{background:`conic-gradient(${gradient})`}}><div><strong>{money(total)}</strong><small>Total expenses</small></div></div><div className="category-list">{totals.slice(0,7).map(t=><button key={t.category} onClick={()=>select(t.category)}><i style={{background:colors[t.category]}}/><span>{t.category}</span><strong>{money(t.value)}</strong><small>{total?Math.round(t.value/total*100):0}%</small></button>)}{!totals.length&&<p>No expenses this month.</p>}</div></div>}

function Transactions({tx,search,setSearch,type,setType,category,setCategory,onEdit,onDelete}:{tx:Tx[];search:string;setSearch:(v:string)=>void;type:string;setType:(v:string)=>void;category:string;setCategory:(v:string)=>void;onEdit:(t:Tx)=>void;onDelete:(id:number)=>void}){return <article className="panel full"><div className="filters"><label>⌕<input placeholder="Search transactions" value={search} onChange={e=>setSearch(e.target.value)}/></label><select value={type} onChange={e=>setType(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select><select value={category} onChange={e=>setCategory(e.target.value)}><option>All</option><option>Income</option>{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="result-count"><strong>{tx.length}</strong> matching transactions {(search||type!=="all"||category!=="All")&&<button onClick={()=>{setSearch("");setType("all");setCategory("All")}}>Clear filters</button>}</div><Table tx={tx} edit={onEdit} remove={onDelete}/></article>}

function Table({tx,edit,remove,compact=false}:{tx:Tx[];edit:(t:Tx)=>void;remove:(id:number)=>void;compact?:boolean}){if(!tx.length)return <div className="empty"><i>⇄</i><h3>No transactions yet</h3><p>Add your first income or expense to begin.</p></div>;return <div className="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th>{!compact&&<th>Account</th>}<th>Amount</th><th>Actions</th></tr></thead><tbody>{tx.map(t=><tr key={t.id}><td>{dateLabel(t.date)}</td><td><div className="merchant"><i>{symbol(t.category)}</i><span><strong>{t.merchant}</strong><small>{t.note}</small></span></div></td><td><span className="category-pill"><i style={{background:colors[t.category]||colors.Other}}/>{t.category}</span></td>{!compact&&<td>{t.account}</td>}<td className={t.type}>{t.type==="income"?"+":"−"}{money(t.amount)}</td><td><div className="row-actions"><button onClick={()=>edit(t)} aria-label={`Edit ${t.merchant}`}>Edit</button><button className="delete-row" onClick={()=>remove(t.id)} aria-label={`Delete ${t.merchant}`}>Delete</button></div></td></tr>)}</tbody></table></div>}
function symbol(category:string){return ({Income:"↗",Housing:"⌂","Food & Dining":"◉",Transportation:"↝",Shopping:"▣",Utilities:"ϟ",Education:"◇",Entertainment:"☆",Other:"•"} as Record<string,string>)[category]||"•"}

function Budgets({budgets,totals,onEdit}:{budgets:Budget[];totals:{category:string;value:number}[];onEdit:(b:Budget)=>void}){const spent=(c:string)=>totals.find(t=>t.category===c)?.value||0;const limit=budgets.reduce((s,b)=>s+b.limit,0);const used=budgets.reduce((s,b)=>s+spent(b.category),0);return <div className="stack"><article className="panel budget-overview"><div><span>Monthly budget</span><strong>{money(limit)}</strong><small>{money(Math.max(0,limit-used))} remaining</small></div><div className="budget-ring" style={{"--value":`${Math.min(100,limit?used/limit*100:0)*3.6}deg`} as React.CSSProperties}><div><strong>{limit?Math.round(used/limit*100):0}%</strong><small>used</small></div></div></article>{budgets.length?<section className="budget-grid">{budgets.map(b=>{const value=spent(b.category),pct=Math.round(value/b.limit*100);return <button className="panel budget-card" key={b.id} onClick={()=>onEdit(b)}><div className="budget-title"><i style={{color:colors[b.category]}}>{symbol(b.category)}</i><div><strong>{b.category}</strong><small>{money(value)} of {money(b.limit)}</small></div><span>{pct}%</span></div><div className="progress"><span style={{width:`${Math.min(100,pct)}%`,background:pct>100?"#ff6b7a":colors[b.category]}}/></div><small>{pct>100?`${money(value-b.limit)} over budget`:`${money(b.limit-value)} left`}</small></button>})}</section>:<article className="panel empty budget-empty"><i>◎</i><h3>Your budget is ₹0</h3><p>Use Add budget when you want to create a monthly spending limit.</p></article>}</div>}

function Reports({income,expenses,savingsRate,totals,tx}:{income:number;expenses:number;savingsRate:number;totals:{category:string;value:number}[];tx:Tx[]}){const expenseCount=tx.filter(t=>t.type==="expense").length;return <div className="stack"><section className="report-stats">{[["Net cash flow",money(income-expenses),"Income minus expenses"],["Average expense",money(expenseCount?expenses/expenseCount:0),"Per expense entry"],["Savings rate",`${savingsRate}%`,"Of monthly income"]].map(r=><article className="panel" key={r[0]}><span>{r[0]}</span><strong>{r[1]}</strong><small>{r[2]}</small></article>)}</section><article className="panel report"><PanelTitle title="Category report" text="Complete expense breakdown for this month"/><div className="report-list">{totals.map(t=><div key={t.category}><div><span><i style={{background:colors[t.category]}}/>{t.category}</span><strong>{money(t.value)}</strong></div><div className="progress"><span style={{width:`${expenses?t.value/expenses*100:0}%`,background:colors[t.category]}}/></div><small>{expenses?Math.round(t.value/expenses*100):0}% of expenses</small></div>)}</div></article></div>}

function Settings({user,profile,setProfile,save,onSignOut}:{user:User;profile:Profile;setProfile:React.Dispatch<React.SetStateAction<Profile>>;save:(e:FormEvent)=>void;onSignOut:()=>void}){return <div className="settings-grid"><form className="panel settings" onSubmit={save}><PanelTitle title="Personal preferences" text="Personalize your dashboard and goals."/><label><span>Display name</span><input value={profile.displayName} onChange={e=>setProfile(p=>({...p,displayName:e.target.value}))} required/></label><label><span>Account email</span><input value={user.email} disabled/></label><div className="field-grid"><label><span>Monthly income target</span><div className="input-wrap"><b>₹</b><input type="number" min="0" value={profile.monthlyIncomeTarget} onChange={e=>setProfile(p=>({...p,monthlyIncomeTarget:Number(e.target.value)}))}/></div></label><label><span>Savings target</span><div className="input-wrap"><input type="number" min="0" max="100" value={profile.savingsTarget} onChange={e=>setProfile(p=>({...p,savingsTarget:Number(e.target.value)}))}/><b>%</b></div></label></div><button className="primary" type="submit">Save settings</button></form><aside className="panel security"><i>✓</i><h2>Secure workspace</h2><p>Your records are linked to your signed-in account and stored separately.</p><button className="secondary" onClick={onSignOut}>Sign out</button></aside></div>}

function TransactionDialog({transaction,save,remove,close}:{transaction:Tx|null;save:(t:Omit<Tx,"id">)=>void;remove:(id:number)=>void;close:()=>void}){const [type,setType]=useState<Tx["type"]>(transaction?.type||"expense");const [amount,setAmount]=useState(String(transaction?.amount||""));const [category,setCategory]=useState(transaction?.category||"Food & Dining");const [date,setDate]=useState(transaction?.date||new Date().toISOString().slice(0,10));const [merchant,setMerchant]=useState(transaction?.merchant||"");const [account,setAccount]=useState(transaction?.account||"UPI");const [note,setNote]=useState(transaction?.note||"");const [recurring,setRecurring]=useState(transaction?.recurring||false);const submit=(e:FormEvent)=>{e.preventDefault();save({type,amount:Number(amount),category:type==="income"?"Income":category,date,merchant:merchant.trim(),account,note:note.trim(),recurring})};return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="modal" role="dialog" aria-modal="true"><div className="modal-head"><div><p className="eyebrow">Money activity</p><h2>{transaction?"Edit transaction":"Add transaction"}</h2></div><button onClick={close} aria-label="Close">×</button></div><form onSubmit={submit}><div className="segments"><button type="button" className={type==="expense"?"active expense":""} onClick={()=>setType("expense")}>↘ Expense</button><button type="button" className={type==="income"?"active income":""} onClick={()=>setType("income")}>↗ Income</button></div><label className="amount"><span>Amount</span><div><b>₹</b><input autoFocus type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0" required/></div></label><label><span>Description</span><input value={merchant} onChange={e=>setMerchant(e.target.value)} placeholder="What was this for?" required maxLength={80}/></label><div className="field-grid"><label><span>Category</span><select disabled={type==="income"} value={type==="income"?"Income":category} onChange={e=>setCategory(e.target.value)}>{type==="income"&&<option>Income</option>}{categories.map(c=><option key={c}>{c}</option>)}</select></label><label><span>Date</span><input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label></div><div className="field-grid"><label><span>Account</span><select value={account} onChange={e=>setAccount(e.target.value)}><option>UPI</option><option>Bank account</option><option>Card</option><option>Cash</option></select></label><label><span>Note</span><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional note"/></label></div><label className="toggle"><span><strong>Recurring transaction</strong><small>Repeat every month</small></span><input type="checkbox" checked={recurring} onChange={e=>setRecurring(e.target.checked)}/></label><div className="modal-actions">{transaction&&<button type="button" className="danger" onClick={()=>remove(transaction.id)}>Delete</button>}<button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" type="submit">{transaction?"Save changes":"Add transaction"}</button></div></form></div></div>}

function BudgetDialog({budget,existing,save,remove,close}:{budget:Budget|null;existing:string[];save:(b:Omit<Budget,"id">)=>void;remove:(id:number)=>void;close:()=>void}){const [category,setCategory]=useState(budget?.category||categories.find(c=>!existing.includes(c))||"Other");const [limit,setLimit]=useState(String(budget?.limit||5000));return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="modal small"><div className="modal-head"><div><p className="eyebrow">Spending limit</p><h2>{budget?"Edit budget":"Create budget"}</h2></div><button onClick={close}>×</button></div><form onSubmit={e=>{e.preventDefault();save({category,limit:Number(limit)})}}><label><span>Category</span><select disabled={!!budget} value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c} disabled={!budget&&existing.includes(c)}>{c}</option>)}</select></label><label className="amount"><span>Monthly limit</span><div><b>₹</b><input type="number" min="100" value={limit} onChange={e=>setLimit(e.target.value)} required/></div></label><div className="modal-actions">{budget&&<button type="button" className="danger" onClick={()=>remove(budget.id)}>Delete budget</button>}<button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" type="submit">Save budget</button></div></form></div></div>}
