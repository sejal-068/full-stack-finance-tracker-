const $ = (id) => document.getElementById(id);
const API = "/api";
let token = localStorage.getItem("spendly_token");
let currentUser = null;
let expenses = [];
let chart = null;
let editingId = null;
let isRegister = false;
let toastTimer;

const categoryIcons = {
  "Food & Dining":"☕", "Transport":"↗", "Shopping":"◇", "Bills & Utilities":"⌂",
  "Entertainment":"♫", "Health":"＋", "Education":"▤", "Travel":"✈", "Other":"•"
};
const chartColors = ["#7868d8","#f0a47c","#6cb99a","#e2c45e","#6da8d8","#d58db5","#9b91b8","#85b9c0","#b0a6a0"];

function money(value) {
  return new Intl.NumberFormat("en-IN", { style:"currency", currency:"INR", maximumFractionDigits:2 }).format(value || 0);
}
function dateText(value) {
  return new Date(value).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });
}
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}
async function request(url, options = {}) {
  const response = await fetch(API + url, {
    ...options,
    headers: { "Content-Type":"application/json", ...(token ? { Authorization:`Bearer ${token}` } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token) logout(false);
    throw new Error(data.message || "Something went wrong. Please try again.");
  }
  return data;
}

function setAuthMode(register) {
  isRegister = register;
  $("nameField").classList.toggle("hidden", !register);
  $("name").required = register;
  $("authEyebrow").textContent = register ? "LET'S GET STARTED" : "WELCOME BACK";
  $("authTitle").textContent = register ? "Create your account." : "Good to see you.";
  $("authSubtitle").textContent = register ? "A clearer picture of your spending starts here." : "Sign in to pick up where you left off.";
  $("authSubmit").innerHTML = register ? 'Create account <span>→</span>' : 'Sign in <span>→</span>';
  $("switchText").textContent = register ? "Already have an account?" : "New to Spendly?";
  $("switchMode").textContent = register ? "Sign in" : "Create an account";
  $("password").autocomplete = register ? "new-password" : "current-password";
  $("authError").textContent = "";
}
$("switchMode").addEventListener("click", () => setAuthMode(!isRegister));

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("authError").textContent = "";
  const payload = {
    email: $("email").value.trim(),
    password: $("password").value
  };
  if (isRegister) payload.name = $("name").value.trim();
  const button = $("authSubmit");
  button.disabled = true;
  try {
    const data = await request(isRegister ? "/auth/register" : "/auth/login", { method:"POST", body:JSON.stringify(payload) });
    token = data.token;
    localStorage.setItem("spendly_token", token);
    currentUser = data.user;
    await enterApp();
  } catch (error) {
    $("authError").textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

async function enterApp() {
  if (!currentUser) {
    const data = await request("/auth/me");
    currentUser = data.user;
  }
  $("authView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("profileName").textContent = currentUser.name;
  $("profileEmail").textContent = currentUser.email;
  $("avatar").textContent = currentUser.name.charAt(0).toUpperCase();
  $("welcomeTitle").textContent = `Hello, ${currentUser.name.split(" ")[0]}!`;
  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short", year:"numeric" });
  await loadExpenses();
}
async function loadExpenses() {
  try {
    expenses = await request("/expenses");
    renderDashboard();
  } catch (error) { showToast(error.message); }
}
function renderDashboard() {
  const total = expenses.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();
  const monthTotal = expenses.filter(e => {
    const d = new Date(e.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((sum, e) => sum + e.amount, 0);
  $("totalAmount").textContent = money(total);
  $("monthAmount").textContent = money(monthTotal);
  $("expenseCount").textContent = expenses.length;
  $("monthCaption").textContent = now.toLocaleDateString("en-IN", { month:"long", year:"numeric" }) + " spending";
  renderRows();
  renderChart();
}
function renderRows() {
  const tbody = $("expenseRows");
  if (!expenses.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-cell">No expenses yet. Add your first one!</td></tr>';
    return;
  }
  tbody.innerHTML = expenses.map(e => `
    <tr>
      <td><div class="expense-name"><span class="category-dot">${categoryIcons[e.category] || "•"}</span><span>${escapeHtml(e.category)}${e.comments ? `<small style="display:block;color:#aaa7b5;font-weight:400;margin-top:3px">${escapeHtml(e.comments)}</small>` : ""}</span></div></td>
      <td>${dateText(e.createdAt)}</td>
      <td class="amount-cell">${money(e.amount)}</td>
      <td><div class="row-actions"><button class="icon-btn" data-edit="${e.id}" title="Edit" aria-label="Edit expense">✎</button><button class="icon-btn" data-delete="${e.id}" title="Delete" aria-label="Delete expense">×</button></div></td>
    </tr>`).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function renderChart() {
  const totals = {};
  expenses.forEach(e => totals[e.category] = (totals[e.category] || 0) + e.amount);
  const labels = Object.keys(totals);
  $("chartEmpty").classList.toggle("hidden", labels.length > 0);
  $("chartLegend").innerHTML = labels.map((label, i) => `<div class="legend-item"><span class="legend-dot" style="background:${chartColors[i % chartColors.length]}"></span><span>${escapeHtml(label)}</span></div>`).join("");
  if (chart) chart.destroy();
  if (!labels.length) return;
  chart = new Chart($("expenseChart"), {
    type:"doughnut",
    data:{ labels, datasets:[{ data:labels.map(label => totals[label]), backgroundColor:labels.map((_,i) => chartColors[i % chartColors.length]), borderWidth:3, borderColor:"#fff", hoverOffset:5 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:"69%", plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:ctx => ` ${ctx.label}: ${money(ctx.raw)}` } } } }
  });
}

function openModal(expense = null) {
  editingId = expense ? expense.id : null;
  $("modalTitle").textContent = expense ? "Edit expense" : "Add an expense";
  $("saveExpense").innerHTML = expense ? 'Save changes <span>→</span>' : 'Save expense <span>→</span>';
  $("category").value = expense?.category || "";
  $("amount").value = expense?.amount ?? "";
  $("comments").value = expense?.comments || "";
  $("expenseError").textContent = "";
  $("expenseModal").classList.remove("hidden");
  $("category").focus();
}
function closeModal() { $("expenseModal").classList.add("hidden"); $("expenseForm").reset(); editingId = null; }
["addExpenseTop","addExpenseInline"].forEach(id => $(id).addEventListener("click", () => openModal()));
["closeModal","cancelModal"].forEach(id => $(id).addEventListener("click", closeModal));
$("expenseModal").addEventListener("click", e => { if (e.target.dataset.close) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

$("expenseForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("expenseError").textContent = "";
  const payload = { category:$("category").value, amount:Number($("amount").value), comments:$("comments").value.trim() };
  try {
    await request(editingId ? `/expenses/${editingId}` : "/expenses", { method:editingId ? "PUT" : "POST", body:JSON.stringify(payload) });
    closeModal();
    await loadExpenses();
    showToast(editingId ? "Expense updated." : "Expense added.");
  } catch (error) { $("expenseError").textContent = error.message; }
});

$("expenseRows").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const item = expenses.find(e => e.id === editButton.dataset.edit);
    if (item) openModal(item);
  }
  if (deleteButton) {
    const id = deleteButton.dataset.delete;
    if (!confirm("Delete this expense? This cannot be undone.")) return;
    try {
      await request(`/expenses/${id}`, { method:"DELETE" });
      await loadExpenses();
      showToast("Expense deleted.");
    } catch (error) { showToast(error.message); }
  }
});

function logout(showMessage = true) {
  token = null; currentUser = null; expenses = [];
  localStorage.removeItem("spendly_token");
  if (chart) { chart.destroy(); chart = null; }
  $("appView").classList.add("hidden");
  $("authView").classList.remove("hidden");
  $("authForm").reset();
  setAuthMode(false);
  if (showMessage) showToast("You have been signed out.");
}
$("logoutBtn").addEventListener("click", () => logout());

(async function init() {
  setAuthMode(false);
  if (!token) return;
  try { await enterApp(); }
  catch { logout(false); }
})();