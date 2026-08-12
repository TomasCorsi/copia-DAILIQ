import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Generic optimistic-mutation helper. Snapshots the cache, applies an
 * instant local change, fires the server fn in the background, and reverts
 * only the affected slice on failure.
 *
 * Key principle: never call `invalidateQueries` after success — the
 * optimistic update already left the cache correct, and a refetch would
 * cause a perceived "flash" / lag. The server's returned row is reconciled
 * locally via `applyServer` when provided.
 */
export function useOptimisticMutation<TVars, TResult = unknown, TCache = any>(opts: {
  mutationFn: (vars: TVars) => Promise<TResult>;
  queryKey: QueryKey;
  applyOptimistic: (old: TCache | undefined, vars: TVars) => TCache;
  applyServer?: (old: TCache | undefined, vars: TVars, result: TResult) => TCache;
  rollbackMessage?: string;
  onSuccessSideEffect?: (result: TResult, vars: TVars) => void;
  invalidateOnSuccess?: QueryKey[];
}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: opts.mutationFn,
    onMutate: async (vars: TVars) => {
      await qc.cancelQueries({ queryKey: opts.queryKey });
      const prev = qc.getQueryData<TCache>(opts.queryKey);
      qc.setQueryData<TCache>(opts.queryKey, (old) => opts.applyOptimistic(old, vars));
      return { prev };
    },
    onError: (err, _vars, ctx: any) => {
      if (ctx?.prev !== undefined) qc.setQueryData(opts.queryKey, ctx.prev);
      const msg = opts.rollbackMessage ?? "No se pudo guardar el cambio";
      toast.error(msg);
      // eslint-disable-next-line no-console
      console.error("[optimistic] rollback", { key: opts.queryKey, err });
    },
    onSuccess: (result, vars) => {
      if (opts.applyServer) {
        qc.setQueryData<TCache>(opts.queryKey, (old) => opts.applyServer!(old, vars, result));
      }
      opts.onSuccessSideEffect?.(result, vars);
      if (opts.invalidateOnSuccess) {
        for (const k of opts.invalidateOnSuccess) qc.invalidateQueries({ queryKey: k });
      }
    },
  });
}

/** Stable client-side UUID for optimistic inserts. */
export function tempId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `tmp_${crypto.randomUUID()}`;
  return `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function isTempId(id: string | undefined | null): boolean {
  return !!id && id.startsWith("tmp_");
}
