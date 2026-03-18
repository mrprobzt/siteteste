import { supabase } from '@/integrations/supabase/client';
import { Product, Sale, CashRegister, CashEntry } from '@/types';

// Track items that need syncing
interface SyncQueue {
  products: { action: 'upsert' | 'delete'; data: Product }[];
  sales: { action: 'upsert'; data: Sale }[];
  cashRegisters: { action: 'upsert'; data: CashRegister }[];
}

const SYNC_QUEUE_KEY = 'mini-erp-sync-queue';

function getSyncQueue(): SyncQueue {
  const raw = localStorage.getItem(SYNC_QUEUE_KEY);
  return raw ? JSON.parse(raw) : { products: [], sales: [], cashRegisters: [] };
}

function saveSyncQueue(queue: SyncQueue) {
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
}

export function clearSyncQueue() {
  localStorage.removeItem(SYNC_QUEUE_KEY);
}

export function getPendingSyncCount(): number {
  const q = getSyncQueue();
  return q.products.length + q.sales.length + q.cashRegisters.length;
}

// Queue operations for offline sync
export function queueProductUpsert(product: Product) {
  const q = getSyncQueue();
  // Replace existing queue entry for same product
  q.products = q.products.filter(p => p.data.id !== product.id);
  q.products.push({ action: 'upsert', data: product });
  saveSyncQueue(q);
}

export function queueProductDelete(productId: string) {
  const q = getSyncQueue();
  q.products = q.products.filter(p => p.data.id !== productId);
  q.products.push({ action: 'delete', data: { id: productId } as Product });
  saveSyncQueue(q);
}

export function queueSale(sale: Sale) {
  const q = getSyncQueue();
  q.sales = q.sales.filter(s => s.data.id !== sale.id);
  q.sales.push({ action: 'upsert', data: sale });
  saveSyncQueue(q);
}

export function queueCashRegister(register: CashRegister) {
  const q = getSyncQueue();
  q.cashRegisters = q.cashRegisters.filter(r => r.data.id !== register.id);
  q.cashRegisters.push({ action: 'upsert', data: register });
  saveSyncQueue(q);
}

// Sync all queued changes to Supabase
export async function syncToSupabase(): Promise<{ success: boolean; synced: number; errors: string[] }> {
  if (!navigator.onLine) {
    return { success: false, synced: 0, errors: ['Sem conexão com a internet'] };
  }

  const queue = getSyncQueue();
  const errors: string[] = [];
  let synced = 0;

  // Sync products
  for (const item of queue.products) {
    try {
      if (item.action === 'delete') {
        const { error } = await supabase.from('products').delete().eq('id', item.data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('products').upsert({
          id: item.data.id,
          name: item.data.name,
          barcode: item.data.barcode,
          cost_price: item.data.costPrice,
          sale_price: item.data.salePrice,
          stock: item.data.stock,
          category: item.data.category,
          created_at: item.data.createdAt,
        });
        if (error) throw error;
      }
      synced++;
    } catch (err: any) {
      errors.push(`Produto ${item.data.name || item.data.id}: ${err.message}`);
    }
  }

  // Sync sales
  for (const item of queue.sales) {
    try {
      const sale = item.data;
      const { error: saleError } = await supabase.from('sales').upsert({
        id: sale.id,
        total: sale.total,
        payment_method: sale.paymentMethod,
        amount_paid: sale.amountPaid,
        change: sale.change,
        created_at: sale.createdAt,
      });
      if (saleError) throw saleError;

      // Upsert sale items
      const saleItems = sale.items.map((i) => ({
        sale_id: sale.id,
        product_id: i.productId,
        product_name: i.productName,
        quantity: i.quantity,
        unit_price: i.unitPrice,
        cost_price: i.costPrice,
        subtotal: i.subtotal,
      }));

      // Delete existing items for this sale first, then insert
      await supabase.from('sale_items').delete().eq('sale_id', sale.id);
      const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
      if (itemsError) throw itemsError;

      synced++;
    } catch (err: any) {
      errors.push(`Venda ${item.data.id}: ${err.message}`);
    }
  }

  // Sync cash registers
  for (const item of queue.cashRegisters) {
    try {
      const reg = item.data;
      const { error: regError } = await supabase.from('cash_registers').upsert({
        id: reg.id,
        opened_at: reg.openedAt,
        closed_at: reg.closedAt,
        initial_amount: reg.initialAmount,
        sales: reg.sales,
      });
      if (regError) throw regError;

      // Sync cash entries
      for (const entry of reg.entries) {
        const { error: entryError } = await supabase.from('cash_entries').upsert({
          id: entry.id,
          cash_register_id: reg.id,
          type: entry.type,
          amount: entry.amount,
          description: entry.description,
          created_at: entry.createdAt,
        });
        if (entryError) throw entryError;
      }

      synced++;
    } catch (err: any) {
      errors.push(`Caixa ${item.data.id}: ${err.message}`);
    }
  }

  // Clear synced items from queue
  if (errors.length === 0) {
    clearSyncQueue();
  } else {
    // Keep only failed items - for simplicity clear all and let user retry
    saveSyncQueue(queue);
  }

  return { success: errors.length === 0, synced, errors };
}

// Pull data from Supabase to local store
export async function pullFromSupabase(): Promise<{
  products: Product[];
  sales: Sale[];
  cashRegister: CashRegister | null;
} | null> {
  if (!navigator.onLine) return null;

  try {
    // Fetch products
    const { data: dbProducts, error: pErr } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });
    if (pErr) throw pErr;

    const products: Product[] = (dbProducts || []).map((p) => ({
      id: p.id,
      name: p.name,
      barcode: p.barcode,
      costPrice: Number(p.cost_price),
      salePrice: Number(p.sale_price),
      stock: p.stock,
      category: p.category,
      createdAt: p.created_at,
    }));

    // Fetch sales with items
    const { data: dbSales, error: sErr } = await supabase
      .from('sales')
      .select('*')
      .order('created_at', { ascending: false });
    if (sErr) throw sErr;

    const { data: dbItems, error: iErr } = await supabase
      .from('sale_items')
      .select('*');
    if (iErr) throw iErr;

    const sales: Sale[] = (dbSales || []).map((s) => {
      const items = (dbItems || [])
        .filter((i) => i.sale_id === s.id)
        .map((i) => ({
          productId: i.product_id,
          productName: i.product_name,
          quantity: i.quantity,
          unitPrice: Number(i.unit_price),
          costPrice: Number(i.cost_price),
          subtotal: Number(i.subtotal),
        }));
      return {
        id: s.id,
        items,
        total: Number(s.total),
        paymentMethod: s.payment_method as Sale['paymentMethod'],
        amountPaid: Number(s.amount_paid),
        change: Number(s.change),
        createdAt: s.created_at,
      };
    });

    // Fetch latest open cash register
    const { data: dbRegisters, error: rErr } = await supabase
      .from('cash_registers')
      .select('*')
      .order('opened_at', { ascending: false })
      .limit(1);
    if (rErr) throw rErr;

    let cashRegister: CashRegister | null = null;
    if (dbRegisters && dbRegisters.length > 0) {
      const r = dbRegisters[0];
      const { data: dbEntries } = await supabase
        .from('cash_entries')
        .select('*')
        .eq('cash_register_id', r.id);

      cashRegister = {
        id: r.id,
        openedAt: r.opened_at,
        closedAt: r.closed_at,
        initialAmount: Number(r.initial_amount),
        sales: (r.sales as string[]) || [],
        entries: (dbEntries || []).map((e) => ({
          id: e.id,
          type: e.type as CashEntry['type'],
          amount: Number(e.amount),
          description: e.description,
          createdAt: e.created_at,
        })),
      };
    }

    return { products, sales, cashRegister };
  } catch (err) {
    console.error('Erro ao puxar dados do Supabase:', err);
    return null;
  }
}
