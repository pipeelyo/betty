import '@fontsource-variable/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { sesion } from './api/cliente';
import { cache } from './ui/avisos';
import './estilos.css';
import { Verificar } from './modulos/documentos/Verificar';
import { Ingreso } from './sesion/Ingreso';
import { Panel } from './sesion/Panel';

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
    <Toaster position="top-center" toastOptions={{ duration: 4000, error: { duration: 6000 } }} />
    <BrowserRouter>
      <Routes>
        <Route path="/verificar/:codigo" element={<Verificar />} />
        <Route path="*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
