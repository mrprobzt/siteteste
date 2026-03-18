export interface Product {
  id: string;
  name: string;
  barcode: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  category: string;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Sale {
  id: string;
  items: SaleItem[];
  total: number;
  paymentMethod: 'dinheiro' | 'pix' | 'cartao';
  amountPaid: number;
  change: number;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  subtotal: number;
}

export interface CashRegister {
  id: string;
  openedAt: string;
  closedAt: string | null;
  initialAmount: number;
  entries: CashEntry[];
  sales: string[]; // sale IDs
}

export interface CashEntry {
  id: string;
  type: 'entrada' | 'saida';
  amount: number;
  description: string;
  createdAt: string;
}
