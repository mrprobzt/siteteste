import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product, Sale, CashRegister, CashEntry, CartItem } from '@/types';
import {
  queueProductUpsert,
  queueProductDelete,
  queueSale,
  queueCashRegister,
  syncToSupabase,
  pullFromSupabase,
  getPendingSyncCount,
  clearSyncQueue,
} from '@/services/syncService';

interface AppState {
  products: Product[];
  sales: Sale[];
  cashRegister: CashRegister | null;
  cart: CartItem[];
  lastSyncedAt: string | null;
  isSyncing: boolean;

  // Products
  addProduct: (product: Product) => void;
  updateProduct: (id: string, data: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  getProductByBarcode: (barcode: string) => Product | undefined;

  // Cart
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  // Sales
  addSale: (sale: Sale) => void;
  getTodaySales: () => Sale[];

  // Cash Register
  openCashRegister: (initialAmount: number) => void;
  closeCashRegister: () => void;
  addCashEntry: (entry: CashEntry) => void;

  // Sync
  syncWithCloud: () => Promise<{ success: boolean; synced: number; errors: string[] }>;
  pullFromCloud: () => Promise<boolean>;
  getPendingCount: () => number;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      products: [],
      sales: [],
      cashRegister: null,
      cart: [],
      lastSyncedAt: null,
      isSyncing: false,

      addProduct: (product) => {
        set((s) => ({ products: [...s.products, product] }));
        queueProductUpsert(product);
      },

      updateProduct: (id, data) => {
        set((s) => ({
          products: s.products.map((p) => (p.id === id ? { ...p, ...data } : p)),
        }));
        const updated = get().products.find((p) => p.id === id);
        if (updated) queueProductUpsert(updated);
      },

      deleteProduct: (id) => {
        set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
        queueProductDelete(id);
      },

      getProductByBarcode: (barcode) =>
        get().products.find((p) => p.barcode === barcode),

      addToCart: (product) =>
        set((s) => {
          const existing = s.cart.find((i) => i.product.id === product.id);
          if (existing) {
            return {
              cart: s.cart.map((i) =>
                i.product.id === product.id
                  ? { ...i, quantity: i.quantity + 1 }
                  : i
              ),
            };
          }
          return { cart: [...s.cart, { product, quantity: 1 }] };
        }),

      removeFromCart: (productId) =>
        set((s) => ({ cart: s.cart.filter((i) => i.product.id !== productId) })),

      updateCartQuantity: (productId, quantity) =>
        set((s) => ({
          cart:
            quantity <= 0
              ? s.cart.filter((i) => i.product.id !== productId)
              : s.cart.map((i) =>
                  i.product.id === productId ? { ...i, quantity } : i
                ),
        })),

      clearCart: () => set({ cart: [] }),

      addSale: (sale) => {
        set((s) => {
          const products = s.products.map((p) => {
            const item = sale.items.find((i) => i.productId === p.id);
            if (item) return { ...p, stock: Math.max(0, p.stock - item.quantity) };
            return p;
          });
          const cashRegister = s.cashRegister
            ? { ...s.cashRegister, sales: [...s.cashRegister.sales, sale.id] }
            : null;
          return { sales: [...s.sales, sale], products, cashRegister };
        });
        // Queue sale and updated products for sync
        queueSale(sale);
        const state = get();
        sale.items.forEach((item) => {
          const product = state.products.find((p) => p.id === item.productId);
          if (product) queueProductUpsert(product);
        });
        if (state.cashRegister) queueCashRegister(state.cashRegister);
      },

      getTodaySales: () => {
        const today = new Date().toDateString();
        return get().sales.filter(
          (s) => new Date(s.createdAt).toDateString() === today
        );
      },

      openCashRegister: (initialAmount) => {
        const register: CashRegister = {
          id: crypto.randomUUID(),
          openedAt: new Date().toISOString(),
          closedAt: null,
          initialAmount,
          entries: [],
          sales: [],
        };
        set({ cashRegister: register });
        queueCashRegister(register);
      },

      closeCashRegister: () => {
        set((s) => ({
          cashRegister: s.cashRegister
            ? { ...s.cashRegister, closedAt: new Date().toISOString() }
            : null,
        }));
        const reg = get().cashRegister;
        if (reg) queueCashRegister(reg);
      },

      addCashEntry: (entry) => {
        set((s) => ({
          cashRegister: s.cashRegister
            ? { ...s.cashRegister, entries: [...s.cashRegister.entries, entry] }
            : null,
        }));
        const reg = get().cashRegister;
        if (reg) queueCashRegister(reg);
      },

      // Sync methods
      syncWithCloud: async () => {
        set({ isSyncing: true });
        try {
          const result = await syncToSupabase();
          if (result.success) {
            set({ lastSyncedAt: new Date().toISOString() });
          }
          return result;
        } finally {
          set({ isSyncing: false });
        }
      },

      pullFromCloud: async () => {
        set({ isSyncing: true });
        try {
          const data = await pullFromSupabase();
          if (data) {
            set({
              products: data.products.length > 0 ? data.products : get().products,
              sales: data.sales.length > 0 ? data.sales : get().sales,
              cashRegister: data.cashRegister ?? get().cashRegister,
              lastSyncedAt: new Date().toISOString(),
            });
            return true;
          }
          return false;
        } finally {
          set({ isSyncing: false });
        }
      },

      getPendingCount: () => getPendingSyncCount(),
    }),
    { name: 'mini-erp-storage' }
  )
);
