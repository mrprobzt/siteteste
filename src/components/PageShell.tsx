import { ReactNode } from 'react';

interface PageShellProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

export function PageShell({ title, children, action }: PageShellProps) {
  return (
    <div className="flex flex-col min-h-screen pb-20">
      <header className="sticky top-0 z-40 bg-card/80 backdrop-blur-md border-b px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight">{title}</h1>
        {action}
      </header>
      <main className="flex-1 px-4 py-4 max-w-lg mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
