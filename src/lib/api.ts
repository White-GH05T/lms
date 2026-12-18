import { demoApi } from './demoApi'
import { createSupabaseApi } from './supabaseApi'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

export const isDemo = !url || !key
export const api = isDemo ? demoApi : createSupabaseApi(url, key)
