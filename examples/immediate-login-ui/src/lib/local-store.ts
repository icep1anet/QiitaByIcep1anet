"use client";

import { useSyncExternalStore } from "react";

/**
 * localStorage に保存する小さなストア。モックなのでサーバーには保存しない。
 * サーバー描画時と最初の描画では initial を返し、その後ブラウザの値に切り替わる。
 */
export function createLocalStore<T>(key: string, initial: T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  function read(): T {
    if (cache === undefined) {
      try {
        const raw = window.localStorage.getItem(key);
        cache = raw ? (JSON.parse(raw) as T) : initial;
      } catch {
        cache = initial;
      }
    }
    return cache;
  }

  function set(update: (current: T) => T) {
    cache = update(read());
    try {
      window.localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      // 保存できなくても画面上の状態は更新する
    }
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function useStore(): T {
    return useSyncExternalStore(subscribe, read, () => initial);
  }

  return { set, useStore };
}
