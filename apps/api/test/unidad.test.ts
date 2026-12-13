import { describe, expect, it } from 'vitest';
import { Decidir } from '@betty/contracts';
import { vigente } from '../src/modules/identidad/domain/membresia';
import { inicial, quienDecide, siguiente } from '../src/modules/solicitudes/domain/estados';

describe('membresía vigente', () => {
  const m = { copropiedadId: 'c', rol: 'admin' as const, desde: new Date('2026-01-10'), hasta: new Date('2026-01-20') };
  it.each([
    ['2026-01-09T23:59:00Z', false],
    ['2026-01-10T00:00:00Z', true],
    ['2026-01-20T23:59:00Z', true],
    ['2026-01-21T00:00:00Z', false],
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
