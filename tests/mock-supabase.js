// A stand-in for the Supabase library, used only by the tests. It answers from tests/fixtures.js
// and writes down every call in globalThis.__calls, so a test can check what the page asked for.
import * as F from "./fixtures.js";

const calls = (globalThis.__calls = globalThis.__calls || []);
const opt = () => globalThis.__mock || {};

function query(table) {
  const q = {table, filters: [], op: "select"};
  const answer = () => {
    calls.push({kind: "from", ...q});
    if (table === "products" && q.op === "select") {
      if (opt().failProducts) return {data: null, error: {message: "network down"}};
      return {data: opt().products || F.products, error: null};
    }
    if (table === "settings" && q.op === "select") return {data: F.settings, error: null};
    if (table === "orders" && q.op === "select") return {data: opt().orders || [], error: null};
    if (table === "profiles") return {data: null, error: null};
    return {data: q.single ? null : [], error: null};
  };
  const chain = {
    select(cols) {
      q.cols = cols;
      return chain;
    },
    insert(v) {
      q.op = "insert";
      q.value = v;
      return chain;
    },
    update(v) {
      q.op = "update";
      q.value = v;
      return chain;
    },
    upsert(v) {
      q.op = "upsert";
      q.value = v;
      return chain;
    },
    delete() {
      q.op = "delete";
      return chain;
    },
    eq(k, v) {
      q.filters.push(["eq", k, v]);
      return chain;
    },
    neq(k, v) {
      q.filters.push(["neq", k, v]);
      return chain;
    },
    in(k, v) {
      q.filters.push(["in", k, v]);
      return chain;
    },
    order() {
      return chain;
    },
    limit() {
      return chain;
    },
    maybeSingle() {
      q.single = true;
      return chain;
    },
    then(res, rej) {
      return Promise.resolve(answer()).then(res, rej);
    }
  };
  return chain;
}

const RPC = {
  place_order: () => "WIZ-NEW01",
  track: a => (String(a.p_code).toUpperCase() === "WIZ-TEST2" ? F.order : null),
  list_reviews: () => [],
  product_ratings: () => [{id: 1, n: 2, avg: 4.5, small: 1, true: 1, large: 0}],
  product_reviews_of: () => [],
  order_products: () => [],
  order_thread: () => ({as: null, has_owner: false}),
  my_orders: () => [],
  is_admin: () => !!opt().staff,
  message_counts: () => ({}),
  seller_me: () => null
};

export function createClient() {
  let session = opt().session || null;
  const listeners = [];
  return {
    from: query,
    async rpc(name, args) {
      calls.push({kind: "rpc", name, args});
      const f = (opt().rpc && opt().rpc[name]) || RPC[name];
      if (!f) return {data: null, error: {message: "no mock for " + name}};
      try {
        return {data: await f(args || {}), error: null};
      } catch (e) {
        return {data: null, error: e};
      }
    },
    auth: {
      async getSession() {
        return {data: {session}};
      },
      onAuthStateChange(fn) {
        listeners.push(fn);
        return {data: {subscription: {unsubscribe() {}}}};
      },
      async signInWithPassword({email}) {
        calls.push({kind: "auth", op: "signIn", email});
        session = {user: {id: "u1", email}};
        listeners.forEach(f => f("SIGNED_IN", session));
        return {data: {session}, error: null};
      },
      async signUp() {
        return {data: {session: null}, error: null};
      },
      async signOut() {
        session = null;
        listeners.forEach(f => f("SIGNED_OUT", null));
        return {error: null};
      },
      async resetPasswordForEmail() {
        return {data: {}, error: null};
      },
      async updateUser() {
        return {data: {}, error: null};
      }
    },
    storage: {
      from: () => ({
        getPublicUrl: p => ({data: {publicUrl: "https://files.example/" + p}}),
        async upload() {
          return {data: {}, error: null};
        },
        async remove() {
          return {data: {}, error: null};
        },
        async createSignedUrl(p) {
          return {data: {signedUrl: "https://files.example/signed/" + p}, error: null};
        }
      })
    }
  };
}
