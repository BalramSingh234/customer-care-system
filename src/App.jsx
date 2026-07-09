import React, { useState, useEffect, useMemo } from "react";
import {
  Users, CalendarDays, Receipt, MessageCircle, LayoutDashboard,
  Plus, Phone, Clock, IndianRupee, CheckCircle2, AlertTriangle,
  Send, X, Bell, Trash2, ChevronRight
} from "lucide-react";

// ---------- helpers ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayISO = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const fmtDate = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const fmtMoney = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const isPast = (iso) => iso && iso < todayISO();
const isToday = (iso) => iso === todayISO();

const SERVICES = ["Consultation", "Repair", "Installation", "Maintenance", "Custom Order"];

const STATUS_COLORS = {
  New: { bg: "#FCEEC8", fg: "#8A5A00" },
  Contacted: { bg: "#DCEEF5", fg: "#0F5C73" },
  Converted: { bg: "#DFF3E4", fg: "#1F7A44" },
  Lost: { bg: "#F4E1E1", fg: "#A13333" },
  Scheduled: { bg: "#DCEEF5", fg: "#0F5C73" },
  Completed: { bg: "#DFF3E4", fg: "#1F7A44" },
  Cancelled: { bg: "#F4E1E1", fg: "#A13333" },
  Paid: { bg: "#DFF3E4", fg: "#1F7A44" },
  Pending: { bg: "#FCEEC8", fg: "#8A5A00" },
  Overdue: { bg: "#F4E1E1", fg: "#A13333" },
};

function Badge({ children, tone = "New" }) {
  const c = STATUS_COLORS[tone] || STATUS_COLORS.New;
  return (
    <span
      style={{ background: c.bg, color: c.fg }}
      className="px-2 py-0.5 rounded-full text-xs font-semibold tracking-wide whitespace-nowrap"
    >
      {children}
    </span>
  );
}

async function loadKey(key, fallback) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (e) {
    console.error("load failed", key, e);
    return fallback;
  }
}

async function saveKey(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error("save failed", key, e);
  }
}

// ---------- WhatsApp message templates ----------
const templates = {
  enquiry: (c) =>
    `Namaste ${c.name} ji! Aapki enquiry humein mil gayi hai (${c.service}). Hamari team jald hi aapse sampark karegi. Dhanyawad!`,
  followup: (c) =>
    `Namaste ${c.name} ji, humne pichhle dinon aapse baat ki thi ${c.service} ke baare mein. Kya aap abhi bhi interested hain? Bataiye kaise madad kar sakte hain.`,
  appointment: (c, a) =>
    `Namaste ${c.name} ji! Aapki appointment confirm ho gayi hai — ${fmtDate(a.date)} ko ${a.time} baje, ${a.service} ke liye. Dhanyawad!`,
  apptReminder: (c, a) =>
    `Reminder: Namaste ${c.name} ji, kal ${fmtDate(a.date)} ko ${a.time} baje aapki ${a.service} ki appointment hai. Dekhte hain aapko!`,
  invoice: (c, inv) =>
    `Namaste ${c.name} ji, aapka invoice #${inv.number} generate ho gaya hai — Total ${fmtMoney(inv.total)}. Payment due date: ${fmtDate(inv.dueDate)}.`,
  paymentReminder: (c, inv) =>
    `Namaste ${c.name} ji, aapka invoice #${inv.number} ka payment ${fmtMoney(inv.total)} abhi bhi pending hai. Kripya jald bhugtan karein. Dhanyawad!`,
};

export default function BusinessSystem() {
  const [tab, setTab] = useState("dashboard");
  const [loaded, setLoaded] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [waLog, setWaLog] = useState([]);
  const [toast, setToast] = useState(null);

  const [showEnquiryForm, setShowEnquiryForm] = useState(false);
  const [showApptForm, setShowApptForm] = useState(false);
  const [apptPrefill, setApptPrefill] = useState(null);

  useEffect(() => {
    (async () => {
      setCustomers(await loadKey("crm:customers", []));
      setAppointments(await loadKey("crm:appointments", []));
      setInvoices(await loadKey("crm:invoices", []));
      setWaLog(await loadKey("crm:walog", []));
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) saveKey("crm:customers", customers); }, [customers, loaded]);
  useEffect(() => { if (loaded) saveKey("crm:appointments", appointments); }, [appointments, loaded]);
  useEffect(() => { if (loaded) saveKey("crm:invoices", invoices); }, [invoices, loaded]);
  useEffect(() => { if (loaded) saveKey("crm:walog", waLog); }, [waLog, loaded]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  function pushWA(customerId, type, message) {
    setWaLog((l) => [
      { id: uid(), customerId, type, message, time: new Date().toISOString() },
      ...l,
    ]);
  }

  // ---------- actions ----------
  function addEnquiry({ name, phone, service, notes }) {
    const c = {
      id: uid(),
      name, phone, service, notes,
      enquiryDate: todayISO(),
      followUpDate: addDays(todayISO(), 2),
      status: "New",
    };
    setCustomers((cs) => [c, ...cs]);
    pushWA(c.id, "Enquiry Confirmation", templates.enquiry(c));
    notify(`${name} ki enquiry add ho gayi — follow-up ${fmtDate(c.followUpDate)} ko`);
    setShowEnquiryForm(false);
  }

  function markFollowedUp(id) {
    const c = customers.find((x) => x.id === id);
    setCustomers((cs) =>
      cs.map((x) => (x.id === id ? { ...x, status: "Contacted", followUpDate: addDays(todayISO(), 3) } : x))
    );
    if (c) pushWA(c.id, "Follow-up", templates.followup(c));
    notify("Follow-up mark ho gaya, WhatsApp bhej diya gaya");
  }

  function markLost(id) {
    setCustomers((cs) => cs.map((x) => (x.id === id ? { ...x, status: "Lost" } : x)));
  }

  function openBookingFor(customer) {
    setApptPrefill(customer || null);
    setShowApptForm(true);
  }

  function addAppointment({ customerId, newName, newPhone, date, time, service, amount }) {
    let cid = customerId;
    let cust;
    if (!cid) {
      cust = { id: uid(), name: newName, phone: newPhone, service, notes: "", enquiryDate: todayISO(), followUpDate: null, status: "Converted" };
      setCustomers((cs) => [cust, ...cs]);
      cid = cust.id;
    } else {
      setCustomers((cs) => cs.map((x) => (x.id === cid ? { ...x, status: "Converted" } : x)));
      cust = customers.find((x) => x.id === cid);
    }
    const appt = { id: uid(), customerId: cid, date, time, service, amount: Number(amount) || 0, status: "Scheduled", invoiced: false };
    setAppointments((a) => [appt, ...a]);
    pushWA(cid, "Appointment Confirmation", templates.appointment(cust || { name: newName }, appt));
    notify("Appointment book ho gayi, confirmation WhatsApp bhej diya");
    setShowApptForm(false);
    setApptPrefill(null);
  }

  function sendApptReminder(appt) {
    const c = customers.find((x) => x.id === appt.customerId);
    if (!c) return;
    pushWA(c.id, "Appointment Reminder", templates.apptReminder(c, appt));
    notify(`${c.name} ko reminder bhej diya gaya`);
  }

  function completeAppt(id) {
    setAppointments((a) => a.map((x) => (x.id === id ? { ...x, status: "Completed" } : x)));
  }
  function cancelAppt(id) {
    setAppointments((a) => a.map((x) => (x.id === id ? { ...x, status: "Cancelled" } : x)));
  }

  function generateInvoice(appt) {
    const c = customers.find((x) => x.id === appt.customerId);
    const number = String(invoices.length + 1).padStart(4, "0");
    const tax = Math.round(appt.amount * 0.18);
    const total = appt.amount + tax;
    const inv = {
      id: uid(), number, customerId: appt.customerId, appointmentId: appt.id,
      service: appt.service, amount: appt.amount, tax, total,
      date: todayISO(), dueDate: addDays(todayISO(), 7), status: "Pending",
    };
    setInvoices((iv) => [inv, ...iv]);
    setAppointments((a) => a.map((x) => (x.id === appt.id ? { ...x, invoiced: true } : x)));
    if (c) pushWA(c.id, "Invoice Generated", templates.invoice(c, inv));
    notify(`Invoice #${number} generate ho gaya`);
  }

  function markPaid(id) {
    setInvoices((iv) => iv.map((x) => (x.id === id ? { ...x, status: "Paid" } : x)));
    notify("Payment received mark kar diya gaya");
  }

  function sendPaymentReminder(inv) {
    const c = customers.find((x) => x.id === inv.customerId);
    if (!c) return;
    pushWA(c.id, "Payment Reminder", templates.paymentReminder(c, inv));
    notify(`${c.name} ko payment reminder bhej diya`);
  }

  // ---------- derived ----------
  const followUpsDueOrOverdue = useMemo(
    () => customers.filter((c) => c.status !== "Lost" && c.status !== "Converted" && c.followUpDate && (isPast(c.followUpDate) || isToday(c.followUpDate))),
    [customers]
  );
  const todaysAppts = useMemo(() => appointments.filter((a) => isToday(a.date) && a.status === "Scheduled"), [appointments]);
  const pendingInvoices = useMemo(() => invoices.filter((i) => i.status === "Pending"), [invoices]);
  const overdueInvoices = useMemo(() => pendingInvoices.filter((i) => isPast(i.dueDate)), [pendingInvoices]);
  const totalPendingAmt = useMemo(() => pendingInvoices.reduce((s, i) => s + i.total, 0), [pendingInvoices]);
  const totalRevenue = useMemo(() => invoices.filter((i) => i.status === "Paid").reduce((s, i) => s + i.total, 0), [invoices]);
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);

  const NAV = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "enquiries", label: "Enquiries", icon: Users, count: followUpsDueOrOverdue.length },
    { id: "appointments", label: "Appointments", icon: CalendarDays, count: todaysAppts.length },
    { id: "invoices", label: "Invoices", icon: Receipt, count: overdueInvoices.length },
    { id: "whatsapp", label: "WhatsApp Log", icon: MessageCircle },
  ];

  return (
    <div style={{ "--ink": "#1B3A4B", "--paper": "#F7F6F2", "--accent": "#D98E04", "--accent-soft": "#FCEEC8", "--success": "#2F855A", "--danger": "#C53030", "--card": "#FFFFFF", "--border": "#E2DFD6" }}
      className="min-h-screen w-full" >
      <style>{`
        .biz-root { background: var(--paper); font-family: 'Inter', ui-sans-serif, system-ui; color: var(--ink); }
        .display { font-family: 'Fraunces', Georgia, serif; }
        .tab-btn { position: relative; }
        .tab-btn.active::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 3px; background: var(--accent); border-radius: 2px 2px 0 0; }
        .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; }
        .btn-primary { background: var(--ink); color: white; }
        .btn-primary:hover { background: #142c38; }
        .btn-accent { background: var(--accent); color: white; }
        .btn-accent:hover { background: #bd7a00; }
        input, select, textarea { border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; font-size: 14px; width: 100%; background: white; }
        input:focus, select:focus, textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
        .row-overdue { background: #FBF0F0; }
      `}</style>
      <div className="biz-root">
        {/* header */}
        <div style={{ background: "var(--ink)" }} className="text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div style={{ background: "var(--accent)" }} className="w-9 h-9 rounded-lg flex items-center justify-center font-bold display text-lg">D</div>
            <div>
              <div className="display text-lg leading-tight font-semibold">Dukaan Ledger</div>
              <div className="text-xs opacity-75">Enquiry • Appointment • Invoice • WhatsApp</div>
            </div>
          </div>
          <div className="hidden sm:flex gap-6 text-xs opacity-90">
            <div><span className="opacity-60">Aaj</span> <span className="font-semibold">{fmtDate(todayISO())}</span></div>
          </div>
        </div>

        {/* tabs (ledger-style folder tabs) */}
        <div className="flex gap-1 px-4 pt-3 overflow-x-auto" style={{ borderBottom: "1px solid var(--border)" }}>
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className={`tab-btn ${active ? "active" : ""} flex items-center gap-1.5 px-4 py-2.5 rounded-t-lg text-sm font-medium whitespace-nowrap`}
                style={{ background: active ? "var(--card)" : "transparent", color: active ? "var(--ink)" : "#6b7a80" }}
              >
                <Icon size={15} />
                {n.label}
                {!!n.count && (
                  <span style={{ background: "var(--danger)" }} className="text-white text-[10px] rounded-full px-1.5 py-0.5 font-bold">
                    {n.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6 max-w-5xl mx-auto">
          {tab === "dashboard" && (
            <Dashboard
              customers={customers}
              followUps={followUpsDueOrOverdue}
              todaysAppts={todaysAppts}
              custMap={custMap}
              pendingCount={pendingInvoices.length}
              overdueCount={overdueInvoices.length}
              totalPendingAmt={totalPendingAmt}
              totalRevenue={totalRevenue}
              onGoto={setTab}
            />
          )}

          {tab === "enquiries" && (
            <EnquiriesTab
              customers={customers}
              onAdd={() => setShowEnquiryForm(true)}
              onFollowUp={markFollowedUp}
              onLost={markLost}
              onBook={openBookingFor}
            />
          )}

          {tab === "appointments" && (
            <AppointmentsTab
              appointments={appointments}
              custMap={custMap}
              onAdd={() => openBookingFor(null)}
              onReminder={sendApptReminder}
              onComplete={completeAppt}
              onCancel={cancelAppt}
              onInvoice={generateInvoice}
            />
          )}

          {tab === "invoices" && (
            <InvoicesTab invoices={invoices} custMap={custMap} onPaid={markPaid} onRemind={sendPaymentReminder} />
          )}

          {tab === "whatsapp" && <WhatsAppTab waLog={waLog} custMap={custMap} />}
        </div>
      </div>

      {showEnquiryForm && <EnquiryModal onClose={() => setShowEnquiryForm(false)} onSubmit={addEnquiry} />}
      {showApptForm && (
        <AppointmentModal
          customers={customers}
          prefill={apptPrefill}
          onClose={() => { setShowApptForm(false); setApptPrefill(null); }}
          onSubmit={addAppointment}
        />
      )}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50" style={{ background: "var(--ink)" }}>
          <div className="text-white text-sm px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
            <CheckCircle2 size={16} style={{ color: "var(--accent)" }} /> {toast}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Dashboard ----------
function StatCard({ icon: Icon, label, value, sub, tone, onClick }) {
  return (
    <button onClick={onClick} className="card p-4 text-left hover:shadow-md transition-shadow w-full">
      <div className="flex items-center justify-between mb-2">
        <div style={{ background: "var(--accent-soft)", color: "var(--accent)" }} className="w-8 h-8 rounded-lg flex items-center justify-center">
          <Icon size={16} />
        </div>
        {tone === "danger" && <AlertTriangle size={15} style={{ color: "var(--danger)" }} />}
      </div>
      <div className="text-2xl font-bold display">{value}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
      {sub && <div className="text-[11px] mt-1" style={{ color: tone === "danger" ? "var(--danger)" : "#8a8a8a" }}>{sub}</div>}
    </button>
  );
}

function Dashboard({ followUps, todaysAppts, custMap, pendingCount, overdueCount, totalPendingAmt, totalRevenue, onGoto }) {
  return (
    <div>
      <h2 className="display text-xl font-semibold mb-4">Aaj ka Overview</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatCard icon={Bell} label="Follow-up Due" value={followUps.length} onClick={() => onGoto("enquiries")} tone={followUps.length ? "danger" : ""} />
        <StatCard icon={CalendarDays} label="Aaj ke Appointments" value={todaysAppts.length} onClick={() => onGoto("appointments")} />
        <StatCard icon={Receipt} label="Payment Pending" value={pendingCount} sub={overdueCount ? `${overdueCount} overdue` : ""} tone={overdueCount ? "danger" : ""} onClick={() => onGoto("invoices")} />
        <StatCard icon={IndianRupee} label="Total Revenue" value={fmtMoney(totalRevenue)} onClick={() => onGoto("invoices")} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">Follow-up chahiye</h3>
            <ChevronRight size={15} className="text-gray-400" />
          </div>
          {followUps.length === 0 && <p className="text-xs text-gray-400">Koi pending follow-up nahi hai — sab up to date!</p>}
          <div className="space-y-2">
            {followUps.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-gray-500">{c.service}</div>
                </div>
                <Badge tone={isPast(c.followUpDate) ? "Lost" : "New"}>{isPast(c.followUpDate) ? "Overdue" : "Aaj"}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">Aaj ke Appointments</h3>
            <ChevronRight size={15} className="text-gray-400" />
          </div>
          {todaysAppts.length === 0 && <p className="text-xs text-gray-400">Aaj koi appointment schedule nahi hai.</p>}
          <div className="space-y-2">
            {todaysAppts.map((a) => (
              <div key={a.id} className="flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{custMap[a.customerId]?.name || "—"}</div>
                  <div className="text-xs text-gray-500">{a.service}</div>
                </div>
                <div className="text-xs font-semibold flex items-center gap-1"><Clock size={12} />{a.time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Enquiries ----------
function EnquiriesTab({ customers, onAdd, onFollowUp, onLost, onBook }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="display text-xl font-semibold">Customer Enquiries</h2>
        <button onClick={onAdd} className="btn-accent text-sm font-medium px-3 py-2 rounded-lg flex items-center gap-1.5">
          <Plus size={15} /> Nayi Enquiry
        </button>
      </div>
      {customers.length === 0 && <EmptyState text="Abhi koi enquiry nahi hai. 'Nayi Enquiry' se shuru karein." />}
      <div className="space-y-2">
        {customers.map((c) => {
          const overdue = c.status !== "Lost" && c.status !== "Converted" && isPast(c.followUpDate);
          return (
            <div key={c.id} className={`card p-3.5 ${overdue ? "row-overdue" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{c.name}</span>
                    <Badge tone={c.status}>{c.status}</Badge>
                    {overdue && <Badge tone="Overdue">Follow-up Overdue</Badge>}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex items-center gap-3">
                    <span className="flex items-center gap-1"><Phone size={11} />{c.phone}</span>
                    <span>{c.service}</span>
                    {c.followUpDate && <span>Follow-up: {fmtDate(c.followUpDate)}</span>}
                  </div>
                  {c.notes && <div className="text-xs text-gray-400 mt-1">{c.notes}</div>}
                </div>
                {c.status !== "Lost" && c.status !== "Converted" && (
                  <div className="flex gap-2">
                    <button onClick={() => onFollowUp(c.id)} className="text-xs font-medium px-2.5 py-1.5 rounded-md btn-primary">Follow-up Done</button>
                    <button onClick={() => onBook(c)} className="text-xs font-medium px-2.5 py-1.5 rounded-md btn-accent">Book Appointment</button>
                    <button onClick={() => onLost(c.id)} className="text-xs font-medium px-2.5 py-1.5 rounded-md" style={{ border: "1px solid var(--border)" }}>Lost</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EnquiryModal({ onClose, onSubmit }) {
  const [f, setF] = useState({ name: "", phone: "", service: SERVICES[0], notes: "" });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Modal title="Nayi Customer Enquiry" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Naam"><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Customer ka naam" /></Field>
        <Field label="Phone"><input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="98xxxxxxxx" /></Field>
        <Field label="Service / Interest">
          <select value={f.service} onChange={(e) => set("service", e.target.value)}>
            {SERVICES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Notes (optional)"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Koi additional detail" /></Field>
        <button
          disabled={!f.name || !f.phone}
          onClick={() => onSubmit(f)}
          className="btn-accent w-full py-2.5 rounded-lg text-sm font-semibold disabled:opacity-40"
        >
          Enquiry Save Karein + WhatsApp Confirmation
        </button>
      </div>
    </Modal>
  );
}

// ---------- Appointments ----------
function AppointmentsTab({ appointments, custMap, onAdd, onReminder, onComplete, onCancel, onInvoice }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="display text-xl font-semibold">Appointments</h2>
        <button onClick={onAdd} className="btn-accent text-sm font-medium px-3 py-2 rounded-lg flex items-center gap-1.5">
          <Plus size={15} /> Book Appointment
        </button>
      </div>
      {appointments.length === 0 && <EmptyState text="Koi appointment book nahi hui hai abhi tak." />}
      <div className="space-y-2">
        {appointments.map((a) => {
          const c = custMap[a.customerId];
          return (
            <div key={a.id} className={`card p-3.5 ${isToday(a.date) ? "row-overdue" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{c?.name || "Unknown"}</span>
                    <Badge tone={a.status}>{a.status}</Badge>
                    {isToday(a.date) && <Badge tone="New">Aaj</Badge>}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex items-center gap-3">
                    <span className="flex items-center gap-1"><CalendarDays size={11} />{fmtDate(a.date)}</span>
                    <span className="flex items-center gap-1"><Clock size={11} />{a.time}</span>
                    <span>{a.service}</span>
                    <span className="flex items-center gap-1"><IndianRupee size={11} />{a.amount}</span>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => onReminder(a)} className="text-xs font-medium px-2.5 py-1.5 rounded-md flex items-center gap-1" style={{ border: "1px solid var(--border)" }}>
                    <Send size={11} /> Reminder
                  </button>
                  {a.status === "Scheduled" && (
                    <>
                      <button onClick={() => onComplete(a.id)} className="text-xs font-medium px-2.5 py-1.5 rounded-md btn-primary">Complete</button>
                      <button onClick={() => onCancel(a.id)} className="text-xs font-medium px-2.5 py-1.5 rounded-md" style={{ border: "1px solid var(--border)" }}>Cancel</button>
                    </>
                  )}
                  {!a.invoiced ? (
                    <button onClick={() => onInvoice(a)} className="text-xs font-medium px-2.5 py-1.5 rounded-md btn-accent">Generate Invoice</button>
                  ) : (
                    <Badge tone="Converted">Invoiced</Badge>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AppointmentModal({ customers, prefill, onClose, onSubmit }) {
  const [f, setF] = useState({
    customerId: prefill?.id || "",
    newName: prefill ? "" : "",
    newPhone: "",
    date: todayISO(),
    time: "11:00",
    service: prefill?.service || SERVICES[0],
    amount: "",
  });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const usingExisting = !!f.customerId;
  const valid = (usingExisting || (f.newName && f.newPhone)) && f.date && f.time && f.amount;

  return (
    <Modal title="Appointment Book Karein" onClose={onClose}>
      <div className="space-y-3">
        {!prefill && (
          <Field label="Existing Customer (optional)">
            <select value={f.customerId} onChange={(e) => set("customerId", e.target.value)}>
              <option value="">-- Naya customer --</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
            </select>
          </Field>
        )}
        {prefill && (
          <div className="text-sm px-3 py-2 rounded-lg" style={{ background: "var(--accent-soft)" }}>
            Customer: <span className="font-semibold">{prefill.name}</span>
          </div>
        )}
        {!usingExisting && !prefill && (
          <>
            <Field label="Naya Naam"><input value={f.newName} onChange={(e) => set("newName", e.target.value)} placeholder="Customer ka naam" /></Field>
            <Field label="Phone"><input value={f.newPhone} onChange={(e) => set("newPhone", e.target.value)} placeholder="98xxxxxxxx" /></Field>
          </>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Time"><input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} /></Field>
        </div>
        <Field label="Service">
          <select value={f.service} onChange={(e) => set("service", e.target.value)}>
            {SERVICES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Amount (₹)"><input type="number" value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0" /></Field>
        <button
          disabled={!valid}
          onClick={() => onSubmit({ customerId: f.customerId || (prefill?.id ?? ""), newName: f.newName, newPhone: f.newPhone, date: f.date, time: f.time, service: f.service, amount: f.amount })}
          className="btn-accent w-full py-2.5 rounded-lg text-sm font-semibold disabled:opacity-40"
        >
          Confirm + WhatsApp Bhejein
        </button>
      </div>
    </Modal>
  );
}

// ---------- Invoices ----------
function InvoicesTab({ invoices, custMap, onPaid, onRemind }) {
  return (
    <div>
      <h2 className="display text-xl font-semibold mb-4">Invoices &amp; Payments</h2>
      {invoices.length === 0 && <EmptyState text="Koi invoice generate nahi hui hai — Appointments tab se banayein." />}
      <div className="space-y-2">
        {invoices.map((inv) => {
          const c = custMap[inv.customerId];
          const overdue = inv.status === "Pending" && isPast(inv.dueDate);
          return (
            <div key={inv.id} className={`card p-3.5 ${overdue ? "row-overdue" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">#{inv.number} — {c?.name || "Unknown"}</span>
                    <Badge tone={overdue ? "Overdue" : inv.status}>{overdue ? "Overdue" : inv.status}</Badge>
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex items-center gap-3 flex-wrap">
                    <span>{inv.service}</span>
                    <span>Subtotal {fmtMoney(inv.amount)} + GST {fmtMoney(inv.tax)}</span>
                    <span className="font-semibold text-gray-700">Total {fmtMoney(inv.total)}</span>
                    <span>Due: {fmtDate(inv.dueDate)}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {inv.status === "Pending" && (
                    <>
                      <button onClick={() => onRemind(inv)} className="text-xs font-medium px-2.5 py-1.5 rounded-md flex items-center gap-1" style={{ border: "1px solid var(--border)" }}>
                        <Send size={11} /> Payment Reminder
                      </button>
                      <button onClick={() => onPaid(inv.id)} className="text-xs font-medium px-2.5 py-1.5 rounded-md btn-primary">Mark Paid</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- WhatsApp Log ----------
function WhatsAppTab({ waLog, custMap }) {
  return (
    <div>
      <h2 className="display text-xl font-semibold mb-2">WhatsApp Message Log</h2>
      <div className="text-xs text-gray-500 mb-4 flex items-start gap-1.5 card p-3" style={{ background: "var(--accent-soft)", border: "none" }}>
        <MessageCircle size={13} className="mt-0.5 shrink-0" />
        Yeh log dikhata hai ki system kaunse message kis customer ko bhejta — asli WhatsApp par send karne ke liye WhatsApp Business API (jaise Twilio, Gupshup ya Interakt) ko backend se connect karna hoga.
      </div>
      {waLog.length === 0 && <EmptyState text="Abhi tak koi message generate nahi hua." />}
      <div className="space-y-2">
        {waLog.map((m) => {
          const c = custMap[m.customerId];
          return (
            <div key={m.id} className="card p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{c?.name || "Unknown"}</span>
                  <Badge tone="Contacted">{m.type}</Badge>
                </div>
                <span className="text-[11px] text-gray-400">{new Date(m.time).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              <div className="text-xs text-gray-600 rounded-lg px-3 py-2" style={{ background: "#F0FBEF" }}>{m.message}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- shared bits ----------
function EmptyState({ text }) {
  return (
    <div className="card p-8 text-center text-sm text-gray-400">{text}</div>
  );
}
function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-xs font-medium text-gray-500 mb-1">{label}</div>
      {children}
    </label>
  );
}
function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(27,58,75,0.45)" }}>
      <div className="card w-full max-w-md p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="display font-semibold text-lg">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
