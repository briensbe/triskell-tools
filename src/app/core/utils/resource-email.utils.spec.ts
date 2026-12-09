import { describe, expect, it } from 'vitest';
import {
  deriveEmail,
  normalizeResourceLabel,
  splitResourceName,
} from './resource-email.utils';

describe('resource-email.utils', () => {
  it('normalise le libellé (suffixe, espaces multiples)', () => {
    expect(normalizeResourceLabel('Baptiste MONNIER (Fin de mission)')).toBe('Baptiste MONNIER');
    expect(normalizeResourceLabel('Dimitri  LE DOUARIN ')).toBe('Dimitri LE DOUARIN');
  });

  it('sépare prénom et nom sur les mots en majuscules', () => {
    expect(splitResourceName('Hamid IDRISSI EL AMRANI')).toEqual({
      firstName: 'Hamid',
      lastName: 'IDRISSI-EL-AMRANI',
    });
    expect(splitResourceName('Jean-Luc ROBERT')).toEqual({
      firstName: 'Jean-Luc',
      lastName: 'ROBERT',
    });
  });

  it.each([
    ['Julien BREDA', 'Interne', 'julien.breda@ca-titres.fr'],
    ['Baptiste MONNIER (Fin de mission)', 'Externe', 'baptiste.monnier-ext@ca-titres.fr'],
    ['Hamid IDRISSI EL AMRANI', 'Externe', 'hamid.idrissi-el-amrani-ext@ca-titres.fr'],
    ['Dimitri  LE DOUARIN', 'Interne', 'dimitri.le-douarin@ca-titres.fr'],
    ['Jean-Luc ROBERT', 'Interne', 'jean-luc.robert@ca-titres.fr'],
    ['Mehdy GRARD-LAURENT', 'Externe', 'mehdy.grard-laurent-ext@ca-titres.fr'],
    ['Caroline L\'HOTE', 'Externe', 'caroline.lhote-ext@ca-titres.fr'],
    ['Bastien DOS SANTOS', 'Externe', 'bastien.dos-santos-ext@ca-titres.fr'],
    ['Dylan REY-GAUREZ', 'Interne', 'dylan.rey-gaurez@ca-titres.fr'],
    ['Guillaume PORCHER (SYNC DIGITALS SA)', 'Externe', 'guillaume.porcher-ext@ca-titres.fr'],
    ['Hélène FRANÇOIS', 'Interne', 'helene.francois@ca-titres.fr'],
  ])('déduit l\'adresse de %s (%s)', (label, type, expected) => {
    expect(deriveEmail(label, type)).toBe(expected);
  });
});
