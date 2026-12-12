import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/** The typed client every feature data layer receives. */
export type AppSupabaseClient = SupabaseClient<Database>;
