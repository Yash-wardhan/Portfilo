"use client";

import { useSyncExternalStore } from "react";
import { getActive, getServerActive, subscribeActive } from "./scene-store";

export function useActiveChapter() {
  return useSyncExternalStore(subscribeActive, getActive, getServerActive);
}
