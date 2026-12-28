import type { User } from "@supabase/supabase-js";
import { GraphQLError } from "graphql";
import { getSupabase } from "./client";

export interface GraphQLContext {
  user: User | null;
}

export async function getUserFromAuthorization(
  authorization: string | null
): Promise<User | null> {
  if (!authorization) return null;

  const [scheme, token] = authorization.trim().split(/\s+/);

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return null;
  }

  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return null;
  }

  return data.user;
}

export function requireUser(context: GraphQLContext): User {
  if (!context.user) {
    throw new GraphQLError("Authentication required", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }

  return context.user;
}