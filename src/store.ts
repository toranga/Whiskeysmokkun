import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CHANNEL_NAME, SESSION_KEY, STORAGE_KEY } from "./constants";
import {
  createDefaultBundle,
  emptyLiveNight,
  ensureLiveHost,
  seedPrufaNight,
} from "./seed";
import type { Bundle, Night, NightId, Session } from "./types";

function supabaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
}

function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured()) return null;
  return createClient(
    import.meta.env.VITE_SUPABASE_URL as string,
    import.meta.env.VITE_SUPABASE_ANON_KEY as string,
  );
}

function readLocal(): Bundle {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return ensureLiveHost(createDefaultBundle());
    const parsed = JSON.parse(raw) as Bundle;
    if (parsed?.version !== 1 || !parsed.nights?.prufa || !parsed.nights?.live) {
      return ensureLiveHost(createDefaultBundle());
    }
    return ensureLiveHost(parsed);
  } catch {
    return ensureLiveHost(createDefaultBundle());
  }
}

function writeLocal(bundle: Bundle): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
}

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function writeSession(session: Session | null): void {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export type StoreApi = {
  getBundle: () => Bundle;
  setBundle: (bundle: Bundle) => Promise<void>;
  subscribe: (cb: (bundle: Bundle) => void) => () => void;
  usingSupabase: boolean;
  getSyncNote: () => string;
};

export function createStore(): StoreApi {
  let bundle = readLocal();
  writeLocal(bundle); // persist live-host password migration
  const listeners = new Set<(b: Bundle) => void>();
  const channel =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(CHANNEL_NAME)
      : null;
  const sb = getSupabase();
  let syncNote = sb
    ? "Tengt Supabase…"
    : "Staðbundið + samstilling milli flipa (bættu við Supabase fyrir síma)";

  const emit = (b: Bundle) => {
    bundle = ensureLiveHost(b);
    writeLocal(bundle);
    for (const l of listeners) l(bundle);
  };

  const setNote = (note: string) => {
    syncNote = note;
  };

  channel?.addEventListener("message", (ev: MessageEvent<Bundle>) => {
    if (ev.data?.version === 1) emit(ev.data);
  });

  if (sb) {
    void (async () => {
      const { data, error } = await sb
        .from("viskimen_bundle")
        .select("payload")
        .eq("id", "main")
        .maybeSingle();
      if (error) {
        setNote(
          error.code === "PGRST205" || /viskimen_bundle/i.test(error.message)
            ? "Supabase: keyrðu supabase/schema.sql í SQL Editor"
            : `Supabase villa: ${error.message}`,
        );
        return;
      }
      if (data?.payload && (data.payload as Bundle).version === 1) {
        emit(data.payload as Bundle);
        setNote("Tengt Supabase (beinar uppfærslur)");
      } else {
        const { error: upErr } = await sb.from("viskimen_bundle").upsert({
          id: "main",
          payload: bundle,
          updated_at: new Date().toISOString(),
        });
        if (upErr) {
          setNote(`Supabase villa: ${upErr.message}`);
          return;
        }
        setNote("Tengt Supabase (beinar uppfærslur)");
      }
    })();

    sb.channel("viskimen_bundle_rt")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "viskimen_bundle",
          filter: "id=eq.main",
        },
        (payload) => {
          const row = payload.new as { payload?: Bundle } | null;
          if (row?.payload?.version === 1) emit(row.payload);
        },
      )
      .subscribe();
  }

  return {
    usingSupabase: Boolean(sb),
    getSyncNote: () => syncNote,
    getBundle: () => bundle,
    setBundle: async (next) => {
      emit(next);
      channel?.postMessage(next);
      if (sb) {
        const { error } = await sb.from("viskimen_bundle").upsert({
          id: "main",
          payload: next,
          updated_at: new Date().toISOString(),
        });
        if (error) setNote(`Supabase villa: ${error.message}`);
        else setNote("Tengt Supabase (beinar uppfærslur)");
      }
    },
    subscribe: (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

export function nightOf(bundle: Bundle, id: NightId = bundle.currentNight): Night {
  return bundle.nights[id];
}

export function updateNight(
  bundle: Bundle,
  nightId: NightId,
  updater: (n: Night) => Night,
): Bundle {
  return {
    ...bundle,
    nights: {
      ...bundle.nights,
      [nightId]: updater(bundle.nights[nightId]),
    },
  };
}

export function resetPrufa(bundle: Bundle): Bundle {
  return {
    ...bundle,
    nights: {
      ...bundle.nights,
      prufa: seedPrufaNight(),
    },
    currentNight: "prufa",
  };
}

export function ensureLiveDays(bundle: Bundle): Bundle {
  if (bundle.nights.live.days.length) return bundle;
  return {
    ...bundle,
    nights: { ...bundle.nights, live: emptyLiveNight() },
  };
}
