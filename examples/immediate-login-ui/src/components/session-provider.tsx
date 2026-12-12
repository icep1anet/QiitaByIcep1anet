"use client";

import { createContext, useContext } from "react";

export type SessionUser = { id: string; email: string };

const SessionContext = createContext<SessionUser | null>(null);

/** サーバーで読んだログイン状態を、クライアントコンポーネントに渡す */
export function SessionProvider({
  user,
  children,
}: {
  user: SessionUser | null;
  children: React.ReactNode;
}) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useSessionUser(): SessionUser | null {
  return useContext(SessionContext);
}
