import { supabase } from './supabase';

export interface DeedPurchase {
  id: string;
  user_id: string;
  property_id: string;
  symbol: string;
  deed_address: string;
  wallet_address: string;
  kes_amount: number;
  shares: string;
  tx_hash: string;
  created_at: string;
}

const STORAGE_KEY = 'blockacre_purchases';

function readLocal(userId?: string): DeedPurchase[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const all = raw ? (JSON.parse(raw) as DeedPurchase[]) : [];
    return userId ? all.filter((p) => p.user_id === userId) : all;
  } catch {
    return [];
  }
}

function writeLocal(purchase: DeedPurchase) {
  const all = readLocal();
  localStorage.setItem(STORAGE_KEY, JSON.stringify([purchase, ...all].slice(0, 100)));
}

export async function recordDeedPurchase(
  purchase: Omit<DeedPurchase, 'id' | 'created_at'> & { id?: string; created_at?: string },
): Promise<DeedPurchase> {
  const row: DeedPurchase = {
    id: purchase.id ?? crypto.randomUUID(),
    created_at: purchase.created_at ?? new Date().toISOString(),
    ...purchase,
  };

  const { error } = await supabase.from('deed_purchases').insert({
    id: row.id,
    user_id: row.user_id,
    property_id: row.property_id,
    symbol: row.symbol,
    deed_address: row.deed_address,
    wallet_address: row.wallet_address,
    kes_amount: row.kes_amount,
    shares: Number(row.shares),
    tx_hash: row.tx_hash,
    created_at: row.created_at,
  });

  if (error) {
    writeLocal(row);
  }
  return row;
}

export async function listDeedPurchases(userId: string): Promise<DeedPurchase[]> {
  const { data, error } = await supabase
    .from('deed_purchases')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !data) return readLocal(userId);

  return data.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    property_id: row.property_id,
    symbol: row.symbol,
    deed_address: row.deed_address,
    wallet_address: row.wallet_address,
    kes_amount: Number(row.kes_amount),
    shares: String(row.shares),
    tx_hash: row.tx_hash,
    created_at: row.created_at,
  }));
}
