import { Injectable, signal } from '@angular/core';
import { deriveEmail, overrideKey } from '../utils/resource-email.utils';

export const EMAIL_OVERRIDES_URL = 'email-overrides.json';

/** Résout l'adresse e-mail d'une ressource : exception embarquée > déduction par convention. */
@Injectable({ providedIn: 'root' })
export class EmailDirectoryService {
  private readonly _overrides = signal<ReadonlyMap<string, string>>(new Map());
  private loading: Promise<void> | null = null;

  readonly overrides = this._overrides.asReadonly();

  /** Charge le fichier d'exceptions une seule fois ; toute erreur laisse la règle générale. */
  load(): Promise<void> {
    this.loading ??= this.fetchOverrides();
    return this.loading;
  }

  resolveEmail(label: string, resourceType: string): string {
    return this._overrides().get(overrideKey(label)) ?? deriveEmail(label, resourceType);
  }

  private async fetchOverrides(): Promise<void> {
    try {
      const response = await fetch(EMAIL_OVERRIDES_URL);
      if (!response.ok) return;
      const json: unknown = await response.json();
      if (!json || typeof json !== 'object' || Array.isArray(json)) return;

      const map = new Map<string, string>();
      for (const [label, email] of Object.entries(json)) {
        if (typeof email === 'string' && email.trim()) {
          map.set(overrideKey(label), email.trim());
        }
      }
      this._overrides.set(map);
    } catch {
      // Fichier absent ou invalide : on garde la règle générale
    }
  }
}
