alter table public.prompts
  add column if not exists doc_ids text[];
