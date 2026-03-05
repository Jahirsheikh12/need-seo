import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  basePath: "/api/auth",
});

type ClientAuthResult = {
  error?: { message?: string } | null;
  data?: {
    user?: {
      id?: string;
      email?: string | null;
      name?: string | null;
    } | null;
    session?: unknown;
  } | null;
};

type ClientAuthApi = {
  signIn: {
    email: (input: { email: string; password: string }) => Promise<ClientAuthResult>;
  };
  signUp: {
    email: (input: { name: string; email: string; password: string }) => Promise<ClientAuthResult>;
  };
  signOut: () => Promise<ClientAuthResult>;
};

function typedAuthApi(): ClientAuthApi {
  return authClient as unknown as ClientAuthApi;
}

export async function signInWithEmail(input: { email: string; password: string }) {
  return typedAuthApi().signIn.email(input);
}

export async function signUpWithEmail(input: { name: string; email: string; password: string }) {
  return typedAuthApi().signUp.email(input);
}

export async function signOutCurrentSession() {
  return typedAuthApi().signOut();
}
