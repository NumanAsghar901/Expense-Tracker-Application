const express = require('express');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

const router = express.Router();

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// GET /api/transactions — full history, newest first
router.get('/', async (req, res) => {
  try {
    const transactions = await Transaction.find().sort({ date: -1, createdAt: -1 });
    res.json({ transactions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load transactions.' });
  }
});

// GET /api/transactions/summary — balance, totals, and category breakdown
router.get('/summary', async (req, res) => {
  try {
    const all = await Transaction.find();
    const totalIncome = all.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = all.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const byCategory = {};
    all.filter(t => t.type === 'expense').forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });

    res.json({
      balance: totalIncome - totalExpense,
      totalIncome,
      totalExpense,
      count: all.length,
      byCategory,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not calculate summary.' });
  }
});

// POST /api/transactions — add a transaction
router.post('/', async (req, res) => {
  try {
    const { type, amount, category, description, date } = req.body;

    if (!type || !['income', 'expense'].includes(type)) {
      return res.status(400).json({ error: 'Type must be "income" or "expense".' });
    }
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than 0.' });
    }
    if (!category) {
      return res.status(400).json({ error: 'Please choose a category.' });
    }

    const tx = await Transaction.create({
      type,
      amount: Number(amount),
      category,
      description: description || '',
      date: date ? new Date(date) : new Date(),
    });
    res.status(201).json({ transaction: tx });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: Object.values(err.errors)[0].message });
    }
    console.error(err);
    res.status(500).json({ error: 'Could not add the transaction.' });
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid transaction id.' });

    const tx = await Transaction.findByIdAndDelete(id);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete the transaction.' });
  }
});

module.exports = router;
