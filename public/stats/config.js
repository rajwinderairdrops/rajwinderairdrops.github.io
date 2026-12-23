// Filled in with the owner's own Supabase project. The anon key is a public key by design:
// it can only insert into the impressions table, never read it. The read path is the stats()
// function, which returns aggregates and no rows.
window.AITHINKING_STATS = {
  url: "",   // https://xxxxxxxxxxxx.supabase.co
  key: "",   // eyJhbGciOi... (anon, public)
  days: 30,
};
