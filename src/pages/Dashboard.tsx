import { useMemo, useState } from 'react';
import { PageShell } from '@/components/PageShell';
import { useStore } from '@/store/useStore';
import { TrendingUp, AlertTriangle, DollarSign, ShoppingBag, BarChart3, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Area, AreaChart,
} from 'recharts';

const CHART_COLORS = [
  'hsl(160, 60%, 38%)', 'hsl(35, 90%, 55%)', 'hsl(210, 80%, 52%)',
  'hsl(0, 72%, 51%)', 'hsl(280, 60%, 50%)', 'hsl(45, 90%, 50%)',
];

export default function Dashboard() {
  const { products, sales, cashRegister } = useStore();
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');

  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const fmtShort = (v: number) => {
    if (v >= 1000) return `R$${(v / 1000).toFixed(1)}k`;
    return `R$${v.toFixed(0)}`;
  };

  const filteredSales = useMemo(() => {
    const now = new Date();
    return sales.filter((s) => {
      const d = new Date(s.createdAt);
      if (period === 'today') return d.toDateString() === now.toDateString();
      if (period === 'week') {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return d >= weekAgo;
      }
      // month
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [sales, period]);

  const totalRevenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const totalProfit = filteredSales.reduce(
    (sum, s) =>
      sum + s.items.reduce((iSum, i) => iSum + (i.unitPrice - i.costPrice) * i.quantity, 0),
    0
  );
  const totalSalesCount = filteredSales.length;
  const lowStockProducts = products.filter((p) => p.stock <= 5);

  // Sales by category
  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    filteredSales.forEach((s) =>
      s.items.forEach((i) => {
        const product = products.find((p) => p.id === i.productId);
        const cat = product?.category || 'Outros';
        map.set(cat, (map.get(cat) || 0) + i.subtotal);
      })
    );
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);
  }, [filteredSales, products]);

  // Sales by day (for weekly/monthly views)
  const dailySalesData = useMemo(() => {
    const map = new Map<string, { revenue: number; profit: number; count: number }>();
    filteredSales.forEach((s) => {
      const d = new Date(s.createdAt);
      const key = `${d.getDate()}/${d.getMonth() + 1}`;
      const existing = map.get(key) || { revenue: 0, profit: 0, count: 0 };
      const profit = s.items.reduce((sum, i) => sum + (i.unitPrice - i.costPrice) * i.quantity, 0);
      map.set(key, {
        revenue: existing.revenue + s.total,
        profit: existing.profit + profit,
        count: existing.count + 1,
      });
    });
    return Array.from(map.entries())
      .map(([day, data]) => ({ day, ...data }))
      .sort((a, b) => {
        const [da, ma] = a.day.split('/').map(Number);
        const [db, mb] = b.day.split('/').map(Number);
        return ma !== mb ? ma - mb : da - db;
      });
  }, [filteredSales]);

  // Sales by hour (for today view)
  const hourlySalesData = useMemo(() => {
    if (period !== 'today') return [];
    const map = new Map<number, number>();
    filteredSales.forEach((s) => {
      const h = new Date(s.createdAt).getHours();
      map.set(h, (map.get(h) || 0) + s.total);
    });
    return Array.from(map.entries())
      .map(([hour, total]) => ({ hour: `${hour}h`, total }))
      .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
  }, [filteredSales, period]);

  // Payment methods
  const paymentData = useMemo(() => {
    const map = new Map<string, number>();
    filteredSales.forEach((s) => {
      const label = s.paymentMethod === 'dinheiro' ? 'Dinheiro' : s.paymentMethod === 'pix' ? 'PIX' : 'Cartão';
      map.set(label, (map.get(label) || 0) + s.total);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredSales]);

  // Top products
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    filteredSales.forEach((s) =>
      s.items.forEach((i) => {
        const existing = map.get(i.productId);
        map.set(i.productId, {
          name: i.productName,
          qty: (existing?.qty || 0) + i.quantity,
          revenue: (existing?.revenue || 0) + i.subtotal,
        });
      })
    );
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [filteredSales]);

  // Monthly overview (last 6 months)
  const monthlyData = useMemo(() => {
    const months: { month: string; revenue: number; profit: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = d.toLocaleString('pt-BR', { month: 'short' });
      const monthSales = sales.filter((s) => {
        const sd = new Date(s.createdAt);
        return sd.getMonth() === d.getMonth() && sd.getFullYear() === d.getFullYear();
      });
      const revenue = monthSales.reduce((sum, s) => sum + s.total, 0);
      const profit = monthSales.reduce(
        (sum, s) => sum + s.items.reduce((iSum, i) => iSum + (i.unitPrice - i.costPrice) * i.quantity, 0),
        0
      );
      months.push({ month: monthName, revenue, profit });
    }
    return months;
  }, [sales]);

  const periodLabel = period === 'today' ? 'Hoje' : period === 'week' ? 'Semana' : 'Mês';

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-lg border bg-card p-2 shadow-lg text-xs">
        <p className="font-medium text-foreground mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} style={{ color: p.color }} className="font-semibold">
            {p.name}: {fmt(p.value)}
          </p>
        ))}
      </div>
    );
  };

  return (
    <PageShell title="📊 Dashboard">
      {/* Period selector */}
      <div className="flex gap-1 mb-4 bg-muted rounded-lg p-1">
        {(['today', 'week', 'month'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`flex-1 text-xs font-medium py-2 rounded-md transition-colors ${
              period === p ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {p === 'today' ? 'Hoje' : p === 'week' ? '7 dias' : 'Mês'}
          </button>
        ))}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={<DollarSign className="h-5 w-5" />}
          label={`Vendas ${periodLabel}`}
          value={fmt(totalRevenue)}
          color="primary"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Lucro Estimado"
          value={fmt(totalProfit)}
          color="success"
        />
        <StatCard
          icon={<ShoppingBag className="h-5 w-5" />}
          label="Nº de Vendas"
          value={String(totalSalesCount)}
          color="info"
        />
        <StatCard
          icon={<AlertTriangle className="h-5 w-5" />}
          label="Estoque Baixo"
          value={String(lowStockProducts.length)}
          color="warning"
        />
      </div>

      {cashRegister && !cashRegister.closedAt && (
        <Card className="mt-4 border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-primary">
              🟢 Caixa aberto desde{' '}
              {new Date(cashRegister.openedAt).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      {filteredSales.length > 0 && (
        <Tabs defaultValue="revenue" className="mt-6">
          <TabsList className="w-full">
            <TabsTrigger value="revenue" className="flex-1 text-xs">
              <BarChart3 className="h-3.5 w-3.5 mr-1" />
              Vendas
            </TabsTrigger>
            <TabsTrigger value="category" className="flex-1 text-xs">Categorias</TabsTrigger>
            <TabsTrigger value="monthly" className="flex-1 text-xs">
              <Calendar className="h-3.5 w-3.5 mr-1" />
              Mensal
            </TabsTrigger>
          </TabsList>

          {/* Revenue chart */}
          <TabsContent value="revenue">
            <Card>
              <CardHeader className="pb-2 p-4">
                <CardTitle className="text-sm font-semibold">
                  {period === 'today' ? 'Vendas por Hora' : 'Vendas por Dia'}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    {period === 'today' ? (
                      <BarChart data={hourlySalesData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
                        <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={fmtShort} width={50} />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="total" name="Receita" fill="hsl(160, 60%, 38%)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    ) : (
                      <AreaChart data={dailySalesData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={fmtShort} width={50} />
                        <Tooltip content={<CustomTooltip />} />
                        <Area type="monotone" dataKey="revenue" name="Receita" stroke="hsl(160, 60%, 38%)" fill="hsl(160, 60%, 38%)" fillOpacity={0.15} strokeWidth={2} />
                        <Area type="monotone" dataKey="profit" name="Lucro" stroke="hsl(210, 80%, 52%)" fill="hsl(210, 80%, 52%)" fillOpacity={0.1} strokeWidth={2} />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
                {/* Payment methods breakdown */}
                {paymentData.length > 0 && (
                  <div className="mt-4 pt-3 border-t">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">Por forma de pagamento</p>
                    <div className="flex gap-2 flex-wrap">
                      {paymentData.map((p) => (
                        <div key={p.name} className="bg-secondary rounded-lg px-3 py-1.5 text-xs">
                          <span className="text-muted-foreground">{p.name}:</span>{' '}
                          <span className="font-bold">{fmt(p.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Category chart */}
          <TabsContent value="category">
            <Card>
              <CardHeader className="pb-2 p-4">
                <CardTitle className="text-sm font-semibold">Vendas por Categoria</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="h-52 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={3}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {categoryData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => fmt(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 mt-2 justify-center">
                  {categoryData.map((c, i) => (
                    <div key={c.name} className="flex items-center gap-1.5 text-xs">
                      <div className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="text-muted-foreground">{c.name}</span>
                      <span className="font-bold">{fmt(c.value)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Monthly chart */}
          <TabsContent value="monthly">
            <Card>
              <CardHeader className="pb-2 p-4">
                <CardTitle className="text-sm font-semibold">Últimos 6 Meses</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={fmtShort} width={50} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="revenue" name="Receita" fill="hsl(160, 60%, 38%)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="profit" name="Lucro" fill="hsl(210, 80%, 52%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Top products */}
      {topProducts.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-muted-foreground mb-2">🏆 Mais Vendidos</h2>
          <div className="space-y-2">
            {topProducts.map((p, i) => (
              <div key={i} className="flex items-center justify-between bg-card rounded-lg p-3 border">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold bg-primary/10 text-primary rounded-full w-6 h-6 flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium">{p.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs bg-secondary rounded-full px-2 py-0.5 font-semibold">{p.qty} un.</span>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{fmt(p.revenue)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Low stock */}
      {lowStockProducts.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-muted-foreground mb-2">⚠️ Estoque Baixo</h2>
          <div className="space-y-2">
            {lowStockProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between bg-card rounded-lg p-3 border border-warning/30">
                <span className="text-sm">{p.name}</span>
                <span className="text-xs bg-warning/10 text-warning rounded-full px-2 py-0.5 font-bold">
                  {p.stock} un.
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {filteredSales.length === 0 && (
        <div className="mt-10 text-center text-muted-foreground">
          <ShoppingBag className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Nenhuma venda registrada {periodLabel.toLowerCase()}</p>
          <p className="text-xs mt-1">Comece vendendo pelo PDV!</p>
        </div>
      )}
    </PageShell>
  );
}

function StatCard({
  icon, label, value, color,
}: {
  icon: React.ReactNode; label: string; value: string;
  color: 'primary' | 'success' | 'warning' | 'info';
}) {
  const colorMap = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    info: 'bg-info/10 text-info',
  };
  return (
    <Card>
      <CardContent className="p-4">
        <div className={`inline-flex p-2 rounded-lg mb-2 ${colorMap[color]}`}>{icon}</div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-bold mt-0.5">{value}</p>
      </CardContent>
    </Card>
  );
}
