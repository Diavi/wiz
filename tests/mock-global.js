// The old site loaded the database library as window.supabase. This puts the test stand-in there,
// so the tests can run the old code too and compare it with the new code.
import {createClient} from "./mock-supabase.js";
window.supabase = {createClient};
