"use client";

import "../app/styles/loading.css";

import { AuthScreen } from "@/components/auth-screen";
import { WorkspaceApp } from "@/components/workspace-app";
import { trpc } from "@/trpc/react";

export function AppRoot() {
  const me = trpc.auth.me.useQuery(undefined, {
    retry: false,
    staleTime: 60_000,
  });

  if (me.isLoading) {
    return (
      <LoadingIcon />
    );
  }

  if (!me.data?.user) {
    return <AuthScreen />;
  }

  return <WorkspaceApp user={me.data.user} />;
}


function LoadingIcon() {
  return (
    <div className="app-loading">
      <svg width="0" height="0" aria-hidden="true" className="goo-defs">
        <defs>
          <filter id="goo" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 18 -7"
            />
          </filter>
        </defs>
      </svg>

      <div className="app-loading-wrap">
        <div className="loader" />
        <div className="app-loading-title">协流</div>
      </div>
    </div>
  )
}