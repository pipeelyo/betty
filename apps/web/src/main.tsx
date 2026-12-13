import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { ErrorApi, sesion } from './api/cliente';
import './estilos.css';
import { Verificar } from './modulos/documentos/Verificar';
import { Ingreso } from './sesion/Ingreso';
import { Panel } from './sesion/Panel';

// Reintenta solo fallos del servidor o de red; un 4xx no cambia por insistir.
const cache = new QueryClient({
  defaultOptions: { queries: { retry: (n, e) => n < 3 && !(e instanceof ErrorApi && e.estado < 500) } },
});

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
      <Routes>
        <Route path="/verificar/:codigo" element={<Verificar />} />
        <Route path="*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
