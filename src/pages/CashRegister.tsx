import { useState } from 'react';
import { PageShell } from '@/components/PageShell';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { DollarSign, ArrowUpCircle, ArrowDownCircle, Lock } from 'lucide-react';
import { toast } from 'sonner';

export default function CashRegister() {
  const { cashRegister, openCashRegister, closeCashRegister, addCashEntry, sales } = useStore();
  const [openDialog, setOpenDialog] = useState(false);
  const [entryDialog, setEntryDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);
  const [entryType, setEntryType] = useState<'entrada' | 'saida'>('entrada');

  const isOpen = cashRegister && !cashRegister.closedAt;

  const registerSales = isOpen
    ? sales.filter((s) => cashRegister.sales.includes(s.id))
    : [];
  const totalSales = registerSales.reduce((sum, s) => sum + s.total, 0);
  const totalEntries = cashRegister?.entries
    .filter((e) => e.type === 'entrada')
    .reduce((sum, e) => sum + e.amount, 0) || 0;
  const totalExits = cashRegister?.entries
    .filter((e) => e.type === 'saida')
    .reduce((sum, e) => sum + e.amount, 0) || 0;
  const expectedBalance = (cashRegister?.initialAmount || 0) + totalSales + totalEntries - totalExits;

  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const handleOpen = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const val = Number(new FormData(e.currentTarget).get('initial'));
    openCashRegister(val || 0);
    setOpenDialog(false);
    toast.success('Caixa aberto!');
  };

  const handleEntry = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    addCashEntry({
      id: crypto.randomUUID(),
      type: entryType,
      amount: Number(fd.get('amount')),
      description: fd.get('description') as string,
      createdAt: new Date().toISOString(),
    });
    setEntryDialog(false);
    toast.success(entryType === 'entrada' ? 'Entrada registrada' : 'Saída registrada');
  };

  const handleClose = () => {
    closeCashRegister();
    setCloseDialog(false);
    toast.success('Caixa fechado!');
  };

  return (
    <PageShell title="💰 Caixa">
      {!isOpen ? (
        <div className="text-center mt-16">
          <Lock className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
          <p className="text-muted-foreground mb-4">Caixa fechado</p>
          <Button onClick={() => setOpenDialog(true)} className="h-14 px-8 text-base font-bold">
            Abrir Caixa
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Valor Inicial</p>
                <p className="text-lg font-bold">{fmt(cashRegister.initialAmount)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Vendas</p>
                <p className="text-lg font-bold text-primary">{fmt(totalSales)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Entradas</p>
                <p className="text-lg font-bold text-success">{fmt(totalEntries)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Saídas</p>
                <p className="text-lg font-bold text-destructive">{fmt(totalExits)}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="mb-4 border-primary/30">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Saldo Esperado</p>
                <p className="text-2xl font-bold text-primary">{fmt(expectedBalance)}</p>
              </div>
              <DollarSign className="h-8 w-8 text-primary/30" />
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <Button
              variant="outline"
              className="h-12 gap-2 border-success/30 text-success"
              onClick={() => {
                setEntryType('entrada');
                setEntryDialog(true);
              }}
            >
              <ArrowUpCircle className="h-4 w-4" /> Entrada
            </Button>
            <Button
              variant="outline"
              className="h-12 gap-2 border-destructive/30 text-destructive"
              onClick={() => {
                setEntryType('saida');
                setEntryDialog(true);
              }}
            >
              <ArrowDownCircle className="h-4 w-4" /> Saída
            </Button>
          </div>

          {/* Entries list */}
          {cashRegister.entries.length > 0 && (
            <div className="space-y-2 mb-4">
              <h3 className="text-sm font-semibold text-muted-foreground">Movimentações</h3>
              {[...cashRegister.entries].reverse().map((e) => (
                <div key={e.id} className="flex items-center justify-between bg-card rounded-lg p-3 border">
                  <div>
                    <p className="text-sm font-medium">{e.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(e.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span className={`text-sm font-bold ${e.type === 'entrada' ? 'text-success' : 'text-destructive'}`}>
                    {e.type === 'entrada' ? '+' : '-'}{fmt(e.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <Button
            variant="destructive"
            className="w-full h-12"
            onClick={() => setCloseDialog(true)}
          >
            Fechar Caixa
          </Button>
        </>
      )}

      {/* Open Dialog */}
      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Abrir Caixa</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleOpen} className="space-y-4">
            <div>
              <Label>Valor inicial em caixa</Label>
              <Input name="initial" type="number" step="0.01" placeholder="0,00" className="text-xl h-14 font-bold text-center" autoFocus />
            </div>
            <Button type="submit" className="w-full h-12 font-bold">Abrir Caixa</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Entry Dialog */}
      <Dialog open={entryDialog} onOpenChange={setEntryDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{entryType === 'entrada' ? 'Nova Entrada' : 'Nova Saída'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEntry} className="space-y-4">
            <div>
              <Label>Valor</Label>
              <Input name="amount" type="number" step="0.01" placeholder="0,00" required className="text-xl h-14 font-bold text-center" autoFocus />
            </div>
            <div>
              <Label>Descrição</Label>
              <Input name="description" placeholder="Ex: Sangria para troco" required />
            </div>
            <Button type="submit" className="w-full h-12 font-bold">Registrar</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Close Dialog */}
      <Dialog open={closeDialog} onOpenChange={setCloseDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Fechar Caixa</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-secondary rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Valor Inicial</span>
                <span className="font-bold">{fmt(cashRegister?.initialAmount || 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Vendas ({registerSales.length})</span>
                <span className="font-bold text-primary">{fmt(totalSales)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Entradas</span>
                <span className="font-bold text-success">{fmt(totalEntries)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Saídas</span>
                <span className="font-bold text-destructive">{fmt(totalExits)}</span>
              </div>
              <div className="border-t pt-2 flex justify-between text-base">
                <span className="font-bold">Saldo Esperado</span>
                <span className="font-bold text-primary">{fmt(expectedBalance)}</span>
              </div>
            </div>
            <Button variant="destructive" className="w-full h-12 font-bold" onClick={handleClose}>
              Confirmar Fechamento
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
