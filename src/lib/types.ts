export type Role = "taster" | "superuser";

export type User = {
  id: number;
  username: string;
  display_name: string;
  role: Role;
};

export type SessionUser = User;

export type TastingRound = {
  id: number;
  title: string;
  true_distillery: string;
  true_age: string;
  true_strength: string;
  is_active: boolean;
  bottle_revealed_at: string | null;
  reveal_token: string;
  sort_order: number;
  created_at: string;
};

export type GuestWithCode = {
  id: number;
  username: string;
  display_name: string;
  pin: string;
  role: Role;
};

export type PublicRound = {
  id: number;
  title: string;
  is_active: boolean;
  bottle_revealed: boolean;
  true_distillery?: string;
  true_age?: string;
  true_strength?: string;
  sort_order: number;
};

export type Review = {
  id: number;
  round_id: number;
  user_id: number;
  distillery: string;
  age: string;
  strength: string;
  tasting_notes: string;
  created_at: string;
  updated_at: string;
};

export type PeerReview = {
  display_name: string;
  distillery: string;
  age: string;
  strength: string;
  tasting_notes: string;
  is_self: boolean;
};

export type RoundScore = {
  round_id: number;
  title: string;
  distillery_points: number;
  age_points: number;
  strength_points: number;
  total: number;
  max: number;
};

export type LeaderboardEntry = {
  user_id: number;
  display_name: string;
  total: number;
  distillery_hits: number;
  rounds: RoundScore[];
};