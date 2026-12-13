import { quorum, resultado } from '../src/modules/gobierno/domain/asamblea';
import { describe, expect, it } from 'vitest';
import { Decidir } from '@betty/contracts';
import { imputar } from '../src/modules/finanzas/domain/imputacion';
import { vigente } from '../src/modules/identidad/domain/membresia';
import { inicial, quienDecide, siguiente } from '../src/modules/solicitudes/domain/estados';

describe('membresía vigente', () => {
  const m = { copropiedadId: 'c', rol: 'admin' as const, desde: new Date('2026-01-10'), hasta: new Date('2026-01-20') };
  it.each([
    // Medianoche en Bogotá son las 05:00 UTC.
    ['2026-01-10T04:59:00Z', false],
    ['2026-01-10T05:00:00Z', true],
    ['2026-01-21T04:59:00Z', true],
    ['2026-01-21T05:00:00Z', false],
  ])('en %s', (fecha, esperado) => expect(vigente(m, new Date(fecha))).toBe(esperado));
  it('sin fecha final no vence', () => expect(vigente({ ...m, hasta: null }, new Date('2030-01-01'))).toBe(true));
});

describe('estados de una solicitud', () => {
  it('pasa por propietario y administración', () => {
    expect(inicial(true)).toBe('espera_propietario');
    expect(inicial(false)).toBe('espera_admin');
    expect(siguiente('espera_propietario', true)).toBe('espera_admin');
    expect(siguiente('espera_admin', true)).toBe('aprobado');
    expect(siguiente('espera_propietario', false)).toBe('rechazado');
  });
  it('los estados finales no admiten decisiones', () => {
    expect(quienDecide('aprobado')).toBeNull();
    expect(() => siguiente('rechazado', true)).toThrow();
  });
});

it('rechazar exige motivo', () => {
  expect(Decidir.safeParse({ aprueba: false }).success).toBe(false);
  expect(Decidir.safeParse({ aprueba: false, motivo: '   ' }).success).toBe(false);
  expect(Decidir.safeParse({ aprueba: true }).success).toBe(true);
});

describe('imputación de pagos', () => {
  const asientos = [
    { id: 'b', tipo: 'cargo' as const, valor: 100, vence: new Date('2026-02-01') },
    { id: 'a', tipo: 'cargo' as const, valor: 100, vence: new Date('2026-01-01') },
    { id: 'i', tipo: 'interes' as const, valor: 10, vence: new Date('2026-03-01') },
  ];
  it('primero intereses y luego el cargo más antiguo', () => {
    expect(imputar(150, asientos, [])).toEqual([
      { cargoId: 'i', valor: 10 },
      { cargoId: 'a', valor: 100 },
      { cargoId: 'b', valor: 40 },
    ]);
  });
  it('descuenta lo ya aplicado y no acepta más que la deuda', () => {
    const conAbono = [...asientos, { id: 'p', tipo: 'abono' as const, valor: 60, vence: new Date() }];
    const previas = [{ cargoId: 'i', valor: 10 }, { cargoId: 'a', valor: 50 }];
    expect(imputar(70, conAbono, previas)).toEqual([{ cargoId: 'a', valor: 50 }, { cargoId: 'b', valor: 20 }]);
    expect(() => imputar(151, conAbono, previas)).toThrow('supera');
    expect(() => imputar(1, [], [])).toThrow('No hay saldo');
  });
});

describe('quórum y mayorías', () => {
  const total = { presente: 0.8, total: 1, calificada: 0.7 };
  const votos = [{ opcion: 0, coeficiente: 0.45 }, { opcion: 1, coeficiente: 0.35 }];

  it('el quórum exige más de la mitad y al menos dos unidades', () => {
    expect(quorum([0.25, 0.25], 1, 0.5).hay).toBe(false);
    expect(quorum([0.25, 0.2501], 1, 0.5).hay).toBe(true);
    expect(quorum([0.9], 1, 0.5).hay).toBe(false);
  });

  it('simple cuenta sobre lo presente; calificada sobre el total', () => {
    expect(resultado(['Sí', 'No'], votos, { ...total, mayoria: 'simple' }).ganadora).toBe('Sí');
    expect(resultado(['Sí', 'No'], votos, { ...total, mayoria: 'calificada' }).ganadora).toBeNull();
    expect(resultado(['Sí', 'No'], [{ opcion: 0, coeficiente: 0.7 }], { ...total, mayoria: 'calificada' }).ganadora).toBe('Sí');
  });
});
