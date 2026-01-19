export type PetStats = {
  hunger: number;
  energy: number;
  fun: number;
  hygiene: number;
};

export type PetAction = 'eating' | 'playing' | 'cleaning' | null;
