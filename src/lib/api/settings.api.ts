import { MarketplaceSettings } from '../../types/marketplace';
import { DEFAULT_OFFICE_ADDRESS } from '../validation';
import { apiFetch } from './client';

export async function fetchMarketplaceSettings(): Promise<MarketplaceSettings> {
  try {
    return await apiFetch<MarketplaceSettings>('/api/settings');
  } catch {
    return { officeAddress: DEFAULT_OFFICE_ADDRESS };
  }
}

export async function saveMarketplaceSettings(settings: MarketplaceSettings): Promise<void> {
  await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
}
