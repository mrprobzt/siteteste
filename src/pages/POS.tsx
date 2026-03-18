import { useState } from 'react';
import { PageShell } from '@/components/PageShell';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Plus, Minus, Trash2, ShoppingCart, CheckCircle2, ScanBarcode } from 'lucide-react';
import { toast } from 'sonner';
import { Sale } from '@/types';
import { BarcodeScanner } from '@/components/BarcodeScanner';
import { useCallback } from 'react';

type PaymentMethod = 'dinheiro' | 'pix' | 'cartao';

export default function POS() {
  const { products, cart, addToCart, removeFromCart, updateCartQuantity, clearCart, addSale, cashRegister } = useStore();
  const [search, setSearch] = useState('');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('dinheiro');
  const [amountPaid, setAmountPaid] = useState('');
  const [saleComplete, setSaleComplete] = useState(false);
  const [lastChange, setLastChange] = useState(0);
  const [scanning, setScanning] = useState(false);

  const handleBarcodeScan = useCallback((barcode: string) => {
    setScanning(false);
    const product = products.find((p) => p.barcode === barcode);
    if (product) {
      if (product.stock <= 0) {
        toast.error('Produto sem estoque!');
        return;
      }
      addToCart(product);
      toast.success(`${product.name} adicionado!`);
    } else {
      toast.error('Produto não cadastrado. Cadastre primeiro na aba Produtos.');
    }
  }, [products, addToCart]);

  const total = cart.reduce((sum, i) => sum + i.product.salePrice * i.quantity, 0);

  const filtered = search
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.barcode.includes(search)
      )
    : [];

  const handleAddProduct = (product: typeof products[0]) => {
    if (product.stock <= 0) {
      toast.error('Produto sem estoque!');
      return;
    }
    addToCart(product);
    setSearch('');
    toast.success(`${product.name} adicionado`);
  };

  const finalizeSale = () => {
    if (!cashRegister || cashRegister.closedAt) {
      toast.error('Abra o caixa antes de vender!');
      return;
    }
    if (cart.length === 0) {
      toast.error('Carrinho vazio!');
      return;
    }
    setPaymentOpen(true);
  };

  const confirmSale = () => {
    const paid = paymentMethod === 'dinheiro' ? Number(amountPaid) : total;
    if (paymentMethod === 'dinheiro' && paid < total) {
      toast.error('Valor insuficiente!');
      return;
    }
    const change = paymentMethod === 'dinheiro' ? paid - total : 0;

    const sale: Sale = {
      id: crypto.randomUUID(),
      items: cart.map((i) => ({
        productId: i.product.id,
        productName: i.product.name,
        quantity: i.quantity,
        unitPrice: i.product.salePrice,
        costPrice: i.product.costPrice,
        subtotal: i.product.salePrice * i.quantity,
      })),
      total,
      paymentMethod,
      amountPaid: paid,
      change,
      createdAt: new Date().toISOString(),
    };

    addSale(sale);
    clearCart();
    setPaymentOpen(false);
    setLastChange(change);
    setSaleComplete(true);
    setTimeout(() => setSaleComplete(false), 3000);
  };

  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <PageShell title="🛒 PDV">
      {saleComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-slide-up">
          <div className="text-center">
            <CheckCircle2 className="h-20 w-20 text-success mx-auto mb-4 animate-pulse-success" />
            <p className="text-2xl font-bold">Venda Concluída!</p>
            {lastChange > 0 && (
              <p className="text-lg text-muted-foreground mt-2">
                Troco: <span className="text-success font-bold">{fmt(lastChange)}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {scanning && (
        <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setScanning(false)} />
      )}

      {/* Search */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar produto ou código..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" onClick={() => setScanning(true)}>
          <ScanBarcode className="h-5 w-5" />
        </Button>
      </div>

      {/* Search results */}
      {search && filtered.length > 0 && (
        <div className="mb-4 space-y-1 max-h-48 overflow-y-auto border rounded-lg p-2 bg-card">
          {filtered.slice(0, 8).map((p) => (
            <button
              key={p.id}
              onClick={() => handleAddProduct(p)}
              className="w-full flex items-center justify-between p-2 rounded-md hover:bg-secondary transition-colors text-left"
            >
              <div>
                <p className="text-sm font-medium">{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  Estoque: {p.stock}
                </p>
              </div>
              <span className="text-sm font-bold text-primary">
                {fmt(p.salePrice)}
              </span>
            </button>
          ))}
        </div>
      )}

      {search && filtered.length === 0 && (
        <p className="text-sm text-muted-foreground text-center mb-4">
          Nenhum produto encontrado
        </p>
      )}

      {/* Cart */}
      {cart.length === 0 ? (
        <div className="text-center text-muted-foreground mt-12">
          <ShoppingCart className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Carrinho vazio</p>
          <p className="text-xs mt-1">Busque um produto para começar a vender</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 mb-4">
            {cart.map((item) => (
              <div
                key={item.product.id}
                className="flex items-center gap-2 bg-card rounded-lg p-3 border"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {item.product.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {fmt(item.product.salePrice)} un.
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() =>
                      updateCartQuantity(item.product.id, item.quantity - 1)
                    }
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-8 text-center text-sm font-bold">
                    {item.quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() =>
                      updateCartQuantity(item.product.id, item.quantity + 1)
                    }
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                <p className="text-sm font-bold w-20 text-right">
                  {fmt(item.product.salePrice * item.quantity)}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive shrink-0"
                  onClick={() => removeFromCart(item.product.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          {/* Total + Finalize */}
          <div className="sticky bottom-20 bg-card border rounded-xl p-4 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="text-2xl font-bold text-primary">
                {fmt(total)}
              </span>
            </div>
            <Button onClick={finalizeSale} className="w-full h-12 text-base font-bold">
              Finalizar Venda
            </Button>
          </div>
        </>
      )}

      {/* Payment Dialog */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Pagamento — {fmt(total)}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(['dinheiro', 'pix', 'cartao'] as PaymentMethod[]).map((m) => (
                <Button
                  key={m}
                  variant={paymentMethod === m ? 'default' : 'outline'}
                  className="h-12"
                  onClick={() => {
                    setPaymentMethod(m);
                    if (m !== 'dinheiro') setAmountPaid('');
                  }}
                >
                  {m === 'dinheiro' ? '💵 Dinheiro' : m === 'pix' ? '📱 PIX' : '💳 Cartão'}
                </Button>
              ))}
            </div>

            {paymentMethod === 'dinheiro' && (
              <div>
                <label className="text-sm text-muted-foreground">
                  Valor recebido
                </label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0,00"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="text-xl h-14 font-bold text-center"
                  autoFocus
                />
                {Number(amountPaid) >= total && (
                  <p className="text-center mt-2 text-success font-bold text-lg">
                    Troco: {fmt(Number(amountPaid) - total)}
                  </p>
                )}
              </div>
            )}

            <Button
              onClick={confirmSale}
              className="w-full h-12 text-base font-bold"
              disabled={
                paymentMethod === 'dinheiro' && Number(amountPaid) < total
              }
            >
              Confirmar Venda
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
