import { useState, useMemo } from 'react';
import { PageShell } from '@/components/PageShell';
import { useStore } from '@/store/useStore';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Receipt, ChevronRight, Filter } from 'lucide-react';
import { Sale } from '@/types';

export default function SalesHistory() {
  const { sales } = useStore();
  const [search, setSearch] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [dateFilter, setDateFilter] = useState('');

  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const filtered = useMemo(() => {
    let result = [...sales].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (dateFilter) {
      result = result.filter((s) => s.createdAt.startsWith(dateFilter));
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.items.some((i) => i.productName.toLowerCase().includes(q)) ||
          s.paymentMethod.includes(q)
      );
    }

    return result;
  }, [sales, search, dateFilter]);

  const totalFiltered = filtered.reduce((sum, s) => sum + s.total, 0);

  const paymentLabel = (m: string) =>
    m === 'dinheiro' ? '💵 Dinheiro' : m === 'pix' ? '📱 PIX' : '💳 Cartão';

  return (
    <PageShell title="📋 Histórico">
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por produto..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Input
          type="date"
          className="w-36"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
      </div>

      {filtered.length > 0 && (
        <Card className="mb-4 border-primary/30">
          <CardContent className="p-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{filtered.length} vendas</p>
              <p className="text-lg font-bold text-primary">{fmt(totalFiltered)}</p>
            </div>
            <Receipt className="h-6 w-6 text-primary/30" />
          </CardContent>
        </Card>
      )}

      {filtered.length === 0 ? (
        <div className="text-center text-muted-foreground mt-16">
          <Receipt className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Nenhuma venda encontrada</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((sale) => (
            <button
              key={sale.id}
              onClick={() => setSelectedSale(sale)}
              className="w-full flex items-center gap-3 bg-card rounded-lg p-3 border text-left hover:bg-secondary/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{fmt(sale.total)}</p>
                  <span className="text-[10px] bg-secondary rounded-full px-2 py-0.5">
                    {paymentLabel(sale.paymentMethod)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(sale.createdAt).toLocaleString('pt-BR', {
                    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                  })}
                  {' · '}
                  {sale.items.length} {sale.items.length === 1 ? 'item' : 'itens'}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Sale detail */}
      <Dialog open={!!selectedSale} onOpenChange={() => setSelectedSale(null)}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Detalhes da Venda</DialogTitle>
          </DialogHeader>
          {selectedSale && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {new Date(selectedSale.createdAt).toLocaleString('pt-BR')}
              </p>
              <div className="space-y-2">
                {selectedSale.items.map((item, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantity}x {fmt(item.unitPrice)}
                      </p>
                    </div>
                    <span className="font-bold">{fmt(item.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-bold text-primary text-lg">{fmt(selectedSale.total)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Pagamento</span>
                  <span>{paymentLabel(selectedSale.paymentMethod)}</span>
                </div>
                {selectedSale.change > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Troco</span>
                    <span>{fmt(selectedSale.change)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
