import { LayoutDashboard, Package, ShoppingCart, Wallet, Receipt } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';

const tabs = [
  { to: '/', icon: LayoutDashboard, label: 'Início' },
  { to: '/pdv', icon: ShoppingCart, label: 'Vender' },
  { to: '/produtos', icon: Package, label: 'Produtos' },
  { to: '/historico', icon: Receipt, label: 'Histórico' },
  { to: '/caixa', icon: Wallet, label: 'Caixa' },
];

export function BottomNav() {
  const cartCount = useStore((s) => s.cart.length);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-card safe-bottom">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto">
        {tabs.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors relative',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )
            }
          >
            <div className="relative">
              <Icon className="h-5 w-5" />
              {to === '/pdv' && cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 h-4 w-4 rounded-full bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
