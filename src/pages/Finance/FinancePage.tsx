import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Plus, Download, PiggyBank, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ProgressBar } from '@/components/common/ProgressRing';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatCurrency, formatDate } from '@/utils/formatters';

interface FinanceOverview {
  transactions: Array<{
    id: string;
    type: 'EXPENSE' | 'INCOME';
    title: string;
    amount: number;
    category: string;
    txDate: string;
  }>;
  budgets: Array<{ id: string; category: string; monthlyLimit: number }>;
  savingsGoals: Array<{
    id: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
  }>;
}

export function FinancePage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [txModal, setTxModal] = useState(false);
  const [savingsModal, setSavingsModal] = useState(false);
  const [txType, setTxType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('FOOD');

  const [savTitle, setSavTitle] = useState('');
  const [savTarget, setSavTarget] = useState('');

  const { data } = useQuery({
    queryKey: ['finance'],
    queryFn: () => api.get<FinanceOverview>('/finance'),
  });

  const createTx = useMutation({
    mutationFn: () =>
      api.post('/finance/transactions', {
        type: txType,
        title: txTitle,
        amount: Number(txAmount),
        category: txCategory,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      setTxModal(false);
      setTxTitle('');
      setTxAmount('');
      addToast({ title: 'Transaction recorded' });
    },
  });

  const deleteTx = useMutation({
    mutationFn: (id: string) => api.delete(`/finance/transactions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance'] }),
  });

  const createSavings = useMutation({
    mutationFn: () =>
      api.post('/finance/savings', {
        title: savTitle,
        targetAmount: Number(savTarget),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      setSavingsModal(false);
      setSavTitle('');
      setSavTarget('');
    },
  });

  const contributeSavings = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      api.post(`/finance/savings/${id}/contribute`, { amount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      addToast({ title: 'Savings updated! 🎀' });
    },
  });

  const handleExportCsv = async () => {
    try {
      const csvText = await api.get<string>('/finance/export');
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'myspace-finance.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast({
        title: 'CSV export failed',
        description: (err as Error).message,
        variant: 'error',
      });
    }
  };

  const txs = data?.transactions || [];
  const totalIncome = txs.filter((t) => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = txs.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpenses;

  const categoryTotals = Object.entries(
    txs
      .filter((t) => t.type === 'EXPENSE')
      .reduce<Record<string, number>>((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + t.amount;
        return acc;
      }, {}),
  ).map(([category, amount]) => ({ category, amount }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-3 flex-1 max-w-2xl">
          <Card className="p-4">
            <p className="text-xs text-[#927A87]">Income</p>
            <p className="font-display text-xl font-bold text-emerald-600">
              {formatCurrency(totalIncome)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#927A87]">Expenses</p>
            <p className="font-display text-xl font-bold text-[#D94F89]">
              {formatCurrency(totalExpenses)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#927A87]">Net Balance</p>
            <p className="font-display text-xl font-bold text-[#493641]">
              {formatCurrency(balance)}
            </p>
          </Card>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> CSV Export
          </Button>
          <Button size="sm" onClick={() => setTxModal(true)}>
            <Plus className="h-4 w-4" /> Add Entry
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h3 className="font-display text-lg font-semibold mb-4">Spending by Category</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryTotals}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F2D7E2" />
                <XAxis dataKey="category" stroke="#927A87" fontSize={12} />
                <YAxis stroke="#927A87" fontSize={12} />
                <Tooltip />
                <Bar dataKey="amount" fill="#D94F89" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PiggyBank className="h-5 w-5 text-[#D94F89]" /> Savings Goals
            </CardTitle>
            <Button size="sm" variant="secondary" onClick={() => setSavingsModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Goal
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.savingsGoals || []).map((g) => {
              const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
              return (
                <div key={g.id} className="rounded-xl border border-[#F2D7E2] p-3 space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{g.title}</span>
                    <span className="text-[#D94F89]">
                      {formatCurrency(g.currentAmount)} / {formatCurrency(g.targetAmount)}
                    </span>
                  </div>
                  <ProgressBar value={pct} height="sm" />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => contributeSavings.mutate({ id: g.id, amount: 500 })}
                  >
                    +₹500 Save
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {txs.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-xl border border-[#F2D7E2] px-4 py-2.5"
            >
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="text-xs text-[#927A87]">
                  {t.category} • {formatDate(t.txDate)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={t.type === 'INCOME' ? 'success' : 'pink'}>
                  {t.type === 'INCOME' ? '+' : '-'}
                  {formatCurrency(t.amount)}
                </Badge>
                <button
                  onClick={() => deleteTx.mutate(t.id)}
                  className="text-[#927A87] hover:text-rose-600"
                  aria-label="Delete transaction"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Modal open={txModal} onClose={() => setTxModal(false)} title="Log Transaction">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTx.mutate();
          }}
          className="space-y-4"
        >
          <Select label="Type" value={txType} onChange={(e) => setTxType(e.target.value as typeof txType)}>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </Select>
          <Input label="Title" required value={txTitle} onChange={(e) => setTxTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount" type="number" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
            <Select label="Category" value={txCategory} onChange={(e) => setTxCategory(e.target.value)}>
              <option value="FOOD">Food &amp; Coffee</option>
              <option value="SKINCARE">Skincare</option>
              <option value="SHOPPING">Shopping</option>
              <option value="TRAVEL">Travel</option>
              <option value="EDUCATION">Education</option>
              <option value="SALARY">Salary / Stipend</option>
            </Select>
          </div>
          <Button type="submit" className="w-full">Save Transaction</Button>
        </form>
      </Modal>

      <Modal open={savingsModal} onClose={() => setSavingsModal(false)} title="New Savings Goal">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSavings.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Goal Name" required value={savTitle} onChange={(e) => setSavTitle(e.target.value)} />
          <Input label="Target Amount" type="number" required value={savTarget} onChange={(e) => setSavTarget(e.target.value)} />
          <Button type="submit" className="w-full">Create Savings Goal</Button>
        </form>
      </Modal>
    </div>
  );
}
