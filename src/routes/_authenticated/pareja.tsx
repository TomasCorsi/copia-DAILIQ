import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Heart, Copy, X, Unlink, Check, Link2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RouteHeader } from "@/components/RouteHeader";
import { Blob } from "@/components/blob/Blob";
import {
  createCoupleInvitation,
  listMyInvitations,
  revokeInvitation,
  acceptCoupleInvitation,
  getMyCouple,
  updateShareSettings,
  disconnectCouple,
} from "@/lib/couples.functions";

export const Route = createFileRoute("/_authenticated/pareja")({
  head: () => ({
    meta: [
      { title: "Pareja — DAILYQ" },
      { name: "description", content: "Vinculá tu cuenta con tu pareja y elegí qué información compartir." },
      { property: "og:title", content: "Pareja — DAILYQ" },
      { property: "og:description", content: "Vinculá tu cuenta con tu pareja y elegí qué información compartir." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/pareja" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Pareja — DAILYQ" },
      { name: "twitter:description", content: "Vinculá tu cuenta con tu pareja y elegí qué información compartir." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/pareja" }],
  }),
  component: ParejaPage,
});

function ParejaPage() {
  const couple = useQuery({ queryKey: ["my-couple"], queryFn: () => getMyCouple() });
  if (couple.isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-24 pt-2">
        <RouteHeader />
        <div className="h-48 animate-pulse rounded-3xl bg-muted/40" />
      </div>
    );
  }
  return (
    <div className="relative mx-auto max-w-2xl px-4 pb-24 pt-2">
      <Blob className="pointer-events-none absolute -top-10 -right-10 h-48 w-48 opacity-50" color="var(--blob-pink)" seed={3} />
      <RouteHeader />
      {couple.data?.couple ? <ConnectedView data={couple.data} /> : <InviteView />}
    </div>
  );
}

function InviteView() {
  const qc = useQueryClient();
  const create = useServerFn(createCoupleInvitation);
  const revoke = useServerFn(revokeInvitation);
  const accept = useServerFn(acceptCoupleInvitation);
  const [partnerCode, setPartnerCode] = useState("");
  const invitations = useQuery({ queryKey: ["my-invitations"], queryFn: () => listMyInvitations() });
  const activeInvite = invitations.data?.find((i) => !i.accepted_by && new Date(i.expires_at) > new Date());

  const createMut = useMutation({
    mutationFn: () => create(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-invitations"] }),
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const revokeMut = useMutation({
    mutationFn: (id: string) => revoke({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-invitations"] }),
  });
  const acceptMut = useMutation({
    mutationFn: (token: string) => accept({ data: { token } }),
    onSuccess: () => {
      toast.success("¡Conectados!");
      setPartnerCode("");
      qc.invalidateQueries({ queryKey: ["my-couple"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Código inválido"),
  });

  const normalizedCode = partnerCode.trim().toUpperCase().replace(/-/g, "");

  const handleConnect = () => {
    if (normalizedCode.length < 6) {
      toast.error("El código debe tener 6 caracteres");
      return;
    }
    acceptMut.mutate(normalizedCode);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--ink)]/10 bg-card p-6 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--blob-pink)]/40">
          <Heart className="h-7 w-7 text-[var(--ink)]" />
        </div>
        <h2 className="mt-3 font-display text-2xl">Conectá con tu pareja</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Generá tu código y pasáselo a tu pareja, o ingresá el código que te pasó. Vos elegís qué se comparte y qué queda privado.
        </p>

        {!activeInvite ? (
          <Button className="mt-5" size="lg" disabled={createMut.isPending} onClick={() => createMut.mutate()}>
            <Link2 className="mr-2 h-4 w-4" />
            Generar mi código
          </Button>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Tu código</p>
            <div className="flex items-center justify-center gap-3">
              <span className="font-display text-3xl tracking-wider tabular-nums">
                {activeInvite.token.slice(0, 3)}-{activeInvite.token.slice(3)}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { navigator.clipboard.writeText(activeInvite.token); toast.success("Código copiado"); }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Pasáselo a tu pareja. Expira el {format(new Date(activeInvite.expires_at), "d 'de' MMMM", { locale: es })}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() => revokeMut.mutate(activeInvite.id)}
              disabled={revokeMut.isPending}
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Revocar código
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--ink)]/10" />
        <span className="text-xs uppercase tracking-wide text-muted-foreground">o</span>
        <div className="h-px flex-1 bg-[var(--ink)]/10" />
      </div>

      <div className="rounded-3xl border border-[var(--ink)]/10 bg-card p-5 text-center">
        <h3 className="font-display text-lg">¿Tu pareja ya tiene su código?</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Ingresá el código de 6 caracteres que te pasó tu pareja.
        </p>
        <div className="mt-4 space-y-3">
          <Input
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value.toUpperCase())}
            placeholder="ABC-234"
            maxLength={7}
            className="text-center font-display text-2xl tracking-wider uppercase"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          <Button
            className="w-full"
            size="lg"
            disabled={acceptMut.isPending || normalizedCode.length !== 6}
            onClick={handleConnect}
          >
            <Heart className="mr-2 h-4 w-4" />
            {acceptMut.isPending ? "Conectando..." : "Conectar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ConnectedView({ data }: { data: NonNullable<Awaited<ReturnType<typeof getMyCouple>>> }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const update = useServerFn(updateShareSettings);
  const disconnect = useServerFn(disconnectCouple);
  const [showDisconnect, setShowDisconnect] = useState(false);

  const partnerName = data.partner?.display_name ?? "tu pareja";

  type ShareVars = { share_calendar?: boolean; share_finance?: boolean; share_goals?: boolean };
  const updateMut = useMutation({
    mutationFn: (vars: ShareVars) => update({ data: vars }),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["my-couple"] });
      const prev = qc.getQueryData<any>(["my-couple"]);
      qc.setQueryData(["my-couple"], (old: any) => ({ ...old, settings: { ...old.settings, ...vars } }));
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) qc.setQueryData(["my-couple"], ctx.prev); toast.error("Error"); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["my-couple"] }),
  });

  const disconnectMut = useMutation({
    mutationFn: () => disconnect(),
    onSuccess: () => {
      toast.success("Desvinculado");
      qc.invalidateQueries({ queryKey: ["my-couple"] });
      navigate({ to: "/dashboard" });
    },
  });

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--ink)]/10 bg-card p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--blob-pink)]/40">
          {data.partner?.avatar_url ? (
            <img
              src={data.partner.avatar_url}
              alt={`Foto de perfil de ${data.partner.display_name ?? "tu pareja"}`}
              className="h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <Heart className="h-8 w-8 text-[var(--ink)]" />
          )}
        </div>
        <h2 className="mt-3 font-display text-2xl">{partnerName}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Conectados desde {format(new Date(data.couple!.connected_at), "d 'de' MMMM 'de' yyyy", { locale: es })}
        </p>
      </div>

      <div className="rounded-3xl border border-[var(--ink)]/10 bg-card p-5">
        <h3 className="font-display text-lg">Qué se comparte por defecto</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Cuando crees algo nuevo, el toggle "compartir" vendrá pre-marcado según esta configuración. Igual podés cambiarlo ítem por ítem.
        </p>
        <div className="mt-4 space-y-2">
          <SettingRow
            label="Calendario y eventos"
            checked={data.settings.share_calendar}
            onChange={(v) => updateMut.mutate({ share_calendar: v })}
          />
          <SettingRow
            label="Economía"
            checked={data.settings.share_finance}
            onChange={(v) => updateMut.mutate({ share_finance: v })}
          />
          <SettingRow
            label="Metas"
            checked={data.settings.share_goals}
            onChange={(v) => updateMut.mutate({ share_goals: v })}
          />
        </div>
      </div>

      {!showDisconnect ? (
        <Button variant="ghost" className="w-full text-destructive" onClick={() => setShowDisconnect(true)}>
          <Unlink className="mr-2 h-4 w-4" />
          Desvincular
        </Button>
      ) : (
        <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p>¿Seguro? Vas a dejar de ver los ítems compartidos de {partnerName}, y los tuyos dejarán de aparecer en su app.</p>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setShowDisconnect(false)}>Cancelar</Button>
            <Button variant="destructive" className="flex-1" disabled={disconnectMut.isPending} onClick={() => disconnectMut.mutate()}>
              <Check className="mr-1 h-4 w-4" />
              Desvincular
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-muted/40 px-3 py-2.5">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}