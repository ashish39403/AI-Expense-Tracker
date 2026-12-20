export type User = {
  id: number;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type TokenResponse = {
  access_token: string;
  token_type: "bearer";
};
