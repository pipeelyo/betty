import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { sesion } from './api/cliente';
import './estilos.css';
import { Ingreso } from './sesion/Ingreso';
import { Panel } from './sesion/Panel';

const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function App() {
  const [token, setToken] = useState(sesion.token());
  const salir = useCallback(() => {
    sesion.borrar();
    cache.clear(); // nada de un usuario queda para el siguiente
    setToken(null);
  }, []);
  const entrar = useCallback((t: string) => {
    sesion.guardar(t);
    setToken(t);
  }, []);
  return token ? <Panel alSalir={salir} /> : <Ingreso alEntrar={entrar} />;
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
