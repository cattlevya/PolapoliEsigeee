"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { flushQueuedUpdates, listQueuedUpdates, type QueuedKondisiItem } from "./offline-queue";
import { useUi } from "./providers";

export function usePicOfflineQueue() {
  const { token } = useAuth();
  const { isOnline, pushToast } = useUi();
  const queryClient = useQueryClient();
  const [queued, setQueued] = useState<QueuedKondisiItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  const reloadQueue = useCallback(async () => {
    const items = await listQueuedUpdates();
    setQueued(items);
  }, []);

  const syncNow = useCallback(async () => {
    if (!token || !isOnline) return;
    const current = await listQueuedUpdates();
    if (current.length === 0) return;

    setSyncing(true);
    try {
      const res = await flushQueuedUpdates(token);
      if (res.terkirim > 0) {
        pushToast("sukses", `${res.terkirim} pembaruan luring berhasil disinkronkan ke server.`);
        queryClient.invalidateQueries({ queryKey: ["posko-detail"] });
        queryClient.invalidateQueries({ queryKey: ["posko-all"] });
      }
      if (res.gagal > 0) {
        pushToast("galat", `${res.gagal} pembaruan masih menunggu sinyal stabil.`);
      }
      await reloadQueue();
    } finally {
      setSyncing(false);
    }
  }, [token, isOnline, pushToast, queryClient, reloadQueue]);

  useEffect(() => {
    void reloadQueue();
  }, [reloadQueue]);

  useEffect(() => {
    if (isOnline && token && queued.length > 0 && !syncing) {
      void syncNow();
    }
  }, [isOnline, token, queued.length, syncing, syncNow]);

  return { queued, syncing, reloadQueue, syncNow };
}
