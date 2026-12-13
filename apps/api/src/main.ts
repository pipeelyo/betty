import { crearApp } from './app';

crearApp().then(async (app) => {
  const puerto = Number(process.env.PORT ?? 3001);
  await app.listen(puerto);
  console.log(`API en http://localhost:${puerto}/v1 · Swagger en /api/docs`);
});
