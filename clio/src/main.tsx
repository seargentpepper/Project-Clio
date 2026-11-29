import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from './components/shell/AppShell';
import { useAppStore } from './store/appStore';
import './styles/tokens.css';

function ClioRoot() {
  const hydrateFromBootstrap = useAppStore((s) => s.hydrateFromBootstrap);

  useEffect(() => {
    void hydrateFromBootstrap();
  }, [hydrateFromBootstrap]);

  return <AppShell />;
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ClioRoot />
    </StrictMode>,
  );
}
