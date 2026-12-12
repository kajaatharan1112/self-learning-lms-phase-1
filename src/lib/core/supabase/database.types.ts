/**
 * Hand-written subset of the generated Supabase types, matching the schema owned by `supabase/**`.
 * Replace with `supabase gen types typescript --linked > src/lib/core/supabase/database.types.ts`
 * once the project is linked; keep the file name so imports stay stable.
 */
export type AppRole = 'student' | 'teacher';

export interface Database {
	public: {
		Tables: {
			profiles: {
				Row: {
					id: string;
					email: string;
					full_name: string | null;
					avatar_url: string | null;
					role: AppRole;
					created_at: string;
					updated_at: string;
				};
				Insert: never;
				Update: {
					full_name?: string | null;
					avatar_url?: string | null;
				};
				Relationships: [];
			};
		};
		Views: Record<never, never>;
		Functions: Record<never, never>;
		Enums: { app_role: AppRole };
		CompositeTypes: Record<never, never>;
	};
}
