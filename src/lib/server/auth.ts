import "server-only";

import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import { isOwnerGitHubId } from "./auth-policy";

declare module "next-auth" {
  interface Session {
    user: {
      githubId?: string | null;
    } & DefaultSession["user"];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GitHub({
      authorization: {
        params: {
          scope: "read:user",
        },
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    signIn({ profile }) {
      const candidateId = (profile as { id?: string | number | null } | undefined)?.id;
      return isOwnerGitHubId(candidateId, process.env.ALLOWED_GITHUB_ID);
    },
    jwt({ token, profile }) {
      const candidateId = (profile as { id?: string | number | null } | undefined)?.id;
      if (candidateId !== undefined && candidateId !== null) {
        token.githubId = String(candidateId);
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.githubId === "string") {
        session.user.githubId = token.githubId;
      }
      return session;
    },
  },
});
