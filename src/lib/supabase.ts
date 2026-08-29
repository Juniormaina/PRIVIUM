import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://mfxkgqrwwyvpdjvdtuwj.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1meGtncXJ3d3l2cGRqdmR0dXdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM2NzM2OTksImV4cCI6MjA5OTI0OTY5OX0.co8L2d3gLhEwlT4HJjHktJvwTPfOsfdZ-2A4nthOBfw';

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);