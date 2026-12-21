"use client";
import { useApp } from "@/lib/store";
import { CompactNext, DirectorBar, RunSheet, useStageKeys } from "./director";
import { Inspector } from "./inspector";
import { Phone } from "./phone";

export function Stage() {
  const { inspector } = useApp();
  useStageKeys();
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-0">
      <DirectorBar />
      <CompactNext />
      <main className="flex min-h-0 flex-1 flex-col items-center gap-6 p-3 lg:flex-row lg:items-stretch lg:justify-center lg:gap-10 lg:px-6 lg:py-4">
        <div className="contents lg:flex lg:items-center"><RunSheet /></div>
        <div className="w-full lg:flex lg:w-auto lg:items-center"><Phone /></div>
        {inspector && <Inspector />}
      </main>
    </div>
  );
}
