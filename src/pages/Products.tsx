import { useState, useCallback } from 'react';
import { PageShell } from '@/components/PageShell';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Search, Pencil, Trash2, Package, ScanBarcode } from 'lucide-react';
import { Product } from '@/types';
import { toast } from 'sonner';
import { BarcodeScanner } from '@/components/BarcodeScanner';

const CATEGORIES = ['Bebidas', 'Alimentos', 'Limpeza', 'Higiene', 'Outros'];

export default function Products() {
  const { products, addProduct, updateProduct, deleteProduct } = useStore();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [scanning, setScanning] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [formDefaults, setFormDefaults] = useState<Partial<Product>>({});

  const handleBarcodeScan = useCallback((barcode: string) => {
    setScanning(false);
    const existing = products.find((p) => p.barcode === barcode);
    if (existing) {
      setEditing(existing);
      setFormDefaults(existing);
      setFormKey((k) => k + 1);
      setDialogOpen(true);
      toast.info(`Produto "${existing.name}" encontrado!`);
    } else {
      setEditing(null);
      setFormDefaults({ barcode });
      setFormKey((k) => k + 1);
      setDialogOpen(true);
      toast.info('Produto não encontrado — cadastre agora!');
    }
  }, [products]);

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.includes(search)
  );

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      name: fd.get('name') as string,
      barcode: fd.get('barcode') as string,
      costPrice: Number(fd.get('costPrice')),
      salePrice: Number(fd.get('salePrice')),
      stock: Number(fd.get('stock')),
      category: fd.get('category') as string,
    };

    if (!data.name || !data.salePrice) {
      toast.error('Preencha nome e preço de venda');
      return;
    }

    if (editing) {
      updateProduct(editing.id, data);
      toast.success('Produto atualizado!');
    } else {
      addProduct({
        id: crypto.randomUUID(),
        ...data,
        createdAt: new Date().toISOString(),
      });
      toast.success('Produto cadastrado!');
    }
    setDialogOpen(false);
    setEditing(null);
    setFormDefaults({});
  };

  const openNew = () => {
    setEditing(null);
    setFormDefaults({});
    setFormKey((k) => k + 1);
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setFormDefaults(p);
    setFormKey((k) => k + 1);
    setDialogOpen(true);
  };

  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <PageShell
      title="📦 Produtos"
      action={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setScanning(true)} className="gap-1">
            <ScanBarcode className="h-4 w-4" />
          </Button>
          <Button size="sm" onClick={openNew} className="gap-1">
            <Plus className="h-4 w-4" /> Novo
          </Button>
        </div>
      }
    >
      {scanning && (
        <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setScanning(false)} />
      )}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou código..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center text-muted-foreground mt-16">
          <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Nenhum produto encontrado</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={openNew}>
            Cadastrar primeiro produto
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 bg-card rounded-lg p-3 border"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  {p.category} · Estoque: {p.stock}
                </p>
              </div>
              <p className="text-sm font-bold text-primary shrink-0">
                {fmt(p.salePrice)}
              </p>
              <div className="flex gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => openEdit(p)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive"
                  onClick={() => {
                    deleteProduct(p.id);
                    toast.success('Produto removido');
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
          </DialogHeader>
          <form key={formKey} onSubmit={handleSave} className="space-y-3">
            <div>
              <Label htmlFor="name">Nome *</Label>
              <Input
                id="name"
                name="name"
                defaultValue={formDefaults.name || ''}
                placeholder="Ex: Coca-Cola 350ml"
                required
                autoFocus={!formDefaults.barcode}
              />
            </div>
            <div>
              <Label htmlFor="barcode">Código de Barras</Label>
              <Input
                id="barcode"
                name="barcode"
                defaultValue={formDefaults.barcode || ''}
                placeholder="Ex: 7891234567890"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="costPrice">Preço Custo</Label>
                <Input
                  id="costPrice"
                  name="costPrice"
                  type="number"
                  step="0.01"
                  defaultValue={formDefaults.costPrice || ''}
                  placeholder="0,00"
                />
              </div>
              <div>
                <Label htmlFor="salePrice">Preço Venda *</Label>
                <Input
                  id="salePrice"
                  name="salePrice"
                  type="number"
                  step="0.01"
                  defaultValue={formDefaults.salePrice || ''}
                  placeholder="0,00"
                  required
                  autoFocus={!!formDefaults.barcode && !formDefaults.name}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="stock">Estoque</Label>
                <Input
                  id="stock"
                  name="stock"
                  type="number"
                  defaultValue={formDefaults.stock ?? 0}
                />
              </div>
              <div>
                <Label htmlFor="category">Categoria</Label>
                <select
                  id="category"
                  name="category"
                  defaultValue={formDefaults.category || 'Outros'}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <Button type="submit" className="w-full">
              {editing ? 'Salvar Alterações' : 'Cadastrar Produto'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
