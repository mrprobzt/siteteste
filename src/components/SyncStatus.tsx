import { useState, useEffect } from 'react';
import { Wifi, WifiOff, Cloud, CloudOff, RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useStore } from '@/store/useStore';

export function SyncStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const { syncWithCloud, pullFromCloud, isSyncing, lastSyncedAt, getPendingCount } = useStore();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      toast.success('Conexão restabelecida! Sincronizando...');
      // Auto-sync when coming back online
      handleSync();
    };
    const handleOffline = () => {
      setOnline(false);
      toast.warning('Sem conexão. Dados salvos localmente.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(() => {
      setPendingCount(getPendingCount());
    }, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleSync = async () => {
    if (!navigator.onLine) {
      toast.error('Sem conexão com a internet.');
      return;
    }
    const result = await syncWithCloud();
    if (result.success) {
      toast.success(`${result.synced} itens sincronizados!`);
      setPendingCount(0);
    } else if (result.errors.length > 0) {
      toast.error(`Erros na sincronização: ${result.errors[0]}`);
    }
  };

  const handlePull = async () => {
    if (!navigator.onLine) {
      toast.error('Sem conexão com a internet.');
      return;
    }
    const ok = await pullFromCloud();
    if (ok) {
      toast.success('Dados baixados do servidor!');
    } else {
      toast.error('Erro ao baixar dados.');
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full ${
        online ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
      }`}>
        {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        <span className="font-medium">{online ? 'Online' : 'Offline'}</span>
      </div>
      {pendingCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1 text-muted-foreground"
          onClick={handleSync}
          disabled={isSyncing}
        >
          <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
          {pendingCount} pendentes
        </Button>
      )}
      {online && pendingCount === 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1 text-muted-foreground"
          onClick={handlePull}
          disabled={isSyncing}
        >
          <Download className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
          Baixar
        </Button>
      )}
    </div>
  );
}
