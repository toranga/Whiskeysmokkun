import {
  LIVE_DATES,
  LIVE_HOST_PASSWORD,
  PRUFA_DATES,
  PRUFA_HOST_PASSWORD,
} from "./constants";
import { generatePassword, newId } from "./passwords";
import type { Bundle, DayPour, Member, Night } from "./types";

function emptyDays(dates: readonly number[]): DayPour[] {
  return dates.map((date) => ({
    date,
    open: false,
    contributorId: "",
    bottleUrl: "",
    trueDistillery: "",
    trueAge: "",
    trueStrength: "",
  }));
}

function liveHost(): Member {
  return {
    id: newId(),
    name: "Stjóri",
    password: LIVE_HOST_PASSWORD,
    isSuperuser: true,
  };
}

export function emptyLiveNight(): Night {
  return {
    id: "live",
    members: [liveHost()],
    days: emptyDays(LIVE_DATES),
    reviews: {},
    notesSelfScore: {},
    finaleRevealed: false,
    activeDate: null,
  };
}

/** Ensure Live has a host with the live-only password (migrates older data). */
export function ensureLiveHost(bundle: Bundle): Bundle {
  const live = bundle.nights.live;
  const hosts = live.members.filter((m) => m.isSuperuser);
  if (hosts.length === 0) {
    return {
      ...bundle,
      nights: {
        ...bundle.nights,
        live: { ...live, members: [liveHost(), ...live.members] },
      },
    };
  }
  return {
    ...bundle,
    nights: {
      ...bundle.nights,
      live: {
        ...live,
        members: live.members.map((m) =>
          m.isSuperuser ? { ...m, password: LIVE_HOST_PASSWORD } : m,
        ),
      },
    },
  };
}

export function seedPrufaNight(): Night {
  const hostId = newId();
  const members: Member[] = [
    {
      id: hostId,
      name: "Stjóri",
      password: PRUFA_HOST_PASSWORD,
      isSuperuser: true,
    },
    {
      id: newId(),
      name: "Anna",
      password: generatePassword(11),
      isSuperuser: false,
    },
    {
      id: newId(),
      name: "Björn",
      password: generatePassword(22),
      isSuperuser: false,
    },
    {
      id: newId(),
      name: "Disa",
      password: generatePassword(33),
      isSuperuser: false,
    },
    {
      id: newId(),
      name: "Egill",
      password: generatePassword(44),
      isSuperuser: false,
    },
  ];

  const guests = members.filter((m) => !m.isSuperuser);
  const days = emptyDays(PRUFA_DATES).map((d, i) => {
    const contributor = guests[i % guests.length]!;
    const samples = [
      {
        distillery: "Ardbeg",
        age: "10",
        strength: "46",
        url: "https://www.whiskybase.com/",
      },
      {
        distillery: "Highland Park",
        age: "12",
        strength: "40",
        url: "https://www.whiskybase.com/",
      },
      {
        distillery: "Lagavulin",
        age: "16",
        strength: "43",
        url: "https://www.whiskybase.com/",
      },
      {
        distillery: "Yamazaki",
        age: "NAS",
        strength: "43",
        url: "https://www.whiskybase.com/",
      },
    ];
    const s = samples[i]!;
    return {
      ...d,
      open: i === 0,
      contributorId: contributor.id,
      bottleUrl: s.url,
      trueDistillery: s.distillery,
      trueAge: s.age,
      trueStrength: s.strength,
    };
  });

  return {
    id: "prufa",
    members,
    days,
    reviews: {},
    notesSelfScore: {},
    finaleRevealed: false,
    activeDate: days[0]?.date ?? null,
  };
}

export function createDefaultBundle(): Bundle {
  return {
    version: 1,
    nights: {
      prufa: seedPrufaNight(),
      live: emptyLiveNight(),
    },
    currentNight: "prufa",
  };
}
