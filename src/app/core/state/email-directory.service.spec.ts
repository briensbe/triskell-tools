import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailDirectoryService } from './email-directory.service';

describe('EmailDirectoryService', () => {
  let service: EmailDirectoryService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    service = TestBed.inject(EmailDirectoryService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('applique les exceptions du fichier avant la règle générale', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        'Martin DE RANCOURT': 'martin.derancourt@ca-titres.fr',
        'Thomas VAN WYNENDAELE': 'thomas.van.wynendaele-ext@ca-titres.fr',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await service.load();
    await service.load();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(service.resolveEmail('Martin DE RANCOURT', 'Interne')).toBe(
      'martin.derancourt@ca-titres.fr'
    );
    expect(service.resolveEmail('Thomas VAN WYNENDAELE (SOCIETE)', 'Externe')).toBe(
      'thomas.van.wynendaele-ext@ca-titres.fr'
    );
    expect(service.resolveEmail('Julien BREDA', 'Interne')).toBe('julien.breda@ca-titres.fr');
  });

  it('retombe sur la règle générale si le fichier est indisponible ou invalide', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('réseau')));
    await service.load();
    expect(service.resolveEmail('Martin DE RANCOURT', 'Interne')).toBe(
      'martin.de-rancourt@ca-titres.fr'
    );

    TestBed.resetTestingModule();
    service = TestBed.inject(EmailDirectoryService);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ['pas', 'un', 'objet'] })
    );
    await service.load();
    expect(service.overrides().size).toBe(0);
  });
});
