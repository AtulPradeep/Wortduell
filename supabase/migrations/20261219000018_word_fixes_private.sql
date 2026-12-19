-- word_fixes is only used through its functions (suggest_word_fix, get_word_fixes, …).
-- Row-level security already hides every row; this also removes direct table rights,
-- like the other internal tables. Safe to run more than once.
revoke all on public.word_fixes from anon, authenticated;
