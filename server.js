require("dotenv").config();
const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error("Missing JWT_SECRET. Copy .env.example to .env and set a secret.");
  process.exit(1);
}

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const dataDir = path.join(__dirname, "data");
const usersFile = path.join(dataDir, "users.json");
const expensesFile = path.join(dataDir, "expenses.json");

function readData(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return []; }
}
function writeData(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function createToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
}
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please log in to continue." });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Your session has expired. Please log in again." });
  }
}

// Authentication
app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!name || !email || password.length < 6) {
      return res.status(400).json({ message: "Enter your name, a valid email and a password of at least 6 characters." });
    }
    const users = readData(usersFile);
    if (users.some(u => u.email === email)) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    const user = { id: crypto.randomUUID(), name, email, password: await bcrypt.hash(password, 12), createdAt: new Date().toISOString() };
    users.push(user);
    writeData(usersFile, users);
    res.status(201).json({ token: createToken(user), user: { id: user.id, name, email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not create your account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = readData(usersFile).find(u => u.email === email);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    res.json({ token: createToken(user), user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not log in." });
  }
});

app.get("/api/auth/me", auth, (req, res) => {
  const user = readData(usersFile).find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: "Account not found." });
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

// Every expense query is scoped to the authenticated user.
app.get("/api/expenses", auth, (req, res) => {
  const expenses = readData(expensesFile)
    .filter(e => e.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(expenses);
});

app.post("/api/expenses", auth, (req, res) => {
  const category = String(req.body.category || "").trim();
  const amount = Number(req.body.amount);
  const comments = String(req.body.comments || "").trim().slice(0, 300);
  if (!category || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: "Choose a category and enter an amount greater than zero." });
  }
  const expense = {
    id: crypto.randomUUID(), userId: req.user.id, category,
    amount: Math.round(amount * 100) / 100, comments,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  const expenses = readData(expensesFile);
  expenses.push(expense);
  writeData(expensesFile, expenses);
  res.status(201).json(expense);
});

app.put("/api/expenses/:id", auth, (req, res) => {
  const expenses = readData(expensesFile);
  const index = expenses.findIndex(e => e.id === req.params.id && e.userId === req.user.id);
  if (index === -1) return res.status(404).json({ message: "Expense not found." });
  const category = String(req.body.category || "").trim();
  const amount = Number(req.body.amount);
  if (!category || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: "Choose a category and enter an amount greater than zero." });
  }
  expenses[index] = {
    ...expenses[index], category, amount: Math.round(amount * 100) / 100,
    comments: String(req.body.comments || "").trim().slice(0, 300),
    updatedAt: new Date().toISOString()
  };
  writeData(expensesFile, expenses);
  res.json(expenses[index]);
});

app.delete("/api/expenses/:id", auth, (req, res) => {
  const expenses = readData(expensesFile);
  const next = expenses.filter(e => !(e.id === req.params.id && e.userId === req.user.id));
  if (next.length === expenses.length) return res.status(404).json({ message: "Expense not found." });
  writeData(expensesFile, next);
  res.json({ message: "Expense deleted." });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Expense Tracker running at http://localhost:${PORT}`));
