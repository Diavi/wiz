# Settings kept in the Supabase dashboard

These live in Supabase itself, not in the migrations, so note any change here.

- Authentication > Sign In / Providers > Email: "Confirm email" is **off** (Supabase's built-in email only reaches the team).
- Authentication > URL Configuration: Site URL `https://diavi.github.io/wiz/`; redirect URL `https://diavi.github.io/wiz/seller.html`.
- Storage buckets: `photos` (public: order and product photos) and `seller-docs` (private: sellers' shop photos).
- Supabase's automatic row level security for new tables (`rls_auto_enable`) is on.
