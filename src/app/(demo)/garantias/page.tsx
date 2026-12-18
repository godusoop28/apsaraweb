"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Camera, Car, Cog, FileDown, Home, MapPinned, Package, Pencil, Plus, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { CompanyBadge, ConsolidatedNotice } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useConfirm, useToast } from "@/components/overlay";
import { Badge, Button, Card, DefList, LinkButton, Notice, PageHeader, Segmented, SelectField, StatusBadge, TextArea, TextField } from "@/components/ui";
import { centsToInput, CUTOFF, fdateShort, integer, money, parseMoney } from "@/lib/format";
import { summarizeCredit } from "@/lib/selectors";
import { accessAforo, accessPosition, coverageStatus, DEFAULT_ALERT_DAYS, type CoverageStatus } from "@/lib/finance";
import { reportFilterFields, reportGuarantees } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";
import { KpiCard } from "@/components/ui";
import { useDemo } from "@/lib/store";
import type { Guarantee, GuaranteeType, VehicleDetails } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { OfficialDocButton } from "@/features/documents/official-docs";

const ICON: Record<GuaranteeType, typeof Car> = { Vehículo: Car, Inmueble: Home, Maquinaria: Cog, Otro: Package };
const TYPES: GuaranteeType[] = ["Vehículo", "Inmueble", "Maquinaria", "Otro"];

type Form = { id?: string; creditId: string; type: GuaranteeType; description: string; identifier: string; value: string; ref: string; notes: string; photos: string; status: Guarantee["status"]; v: VehicleDetails; insPolicy: string; insInsurer: string; insStart: string; insExpires: string; gpsProvider: string; gpsDevice: string; gpsStart: string; gpsExpires: string };
const COVERAGE_TONE: Record<CoverageStatus, "ok" | "warn" | "bad" | "neutral"> = { Vigente: "ok", "Por vencer": "warn", "Vence hoy": "warn", Vencido: "bad", "Sin fecha": "neutral" };
function Coverage({ date, days }: { date?: string; days: number[] }) {
  if (!date) return <span className="text-[12px] text-muted">Pendiente de captura</span>;
  const st = coverageStatus(date, days);
  return (
    <span className="flex flex-col">
      <span className="tnum">{fdateShort(date)}</span>
      <Badge tone={COVERAGE_TONE[st]}>{st}</Badge>
    </span>
  );
}
const emptyVeh: VehicleDetails = { vehicleType: "", brand: "", model: "", year: 2022, serial: "", engine: "", plates: "", invoice: "" };
const emptyForm = (creditId = ""): Form => ({ creditId, type: "Vehículo", description: "", identifier: "", value: "", ref: "", notes: "", photos: "0", status: "En revisión", v: { ...emptyVeh }, insPolicy: "", insInsurer: "", insStart: "", insExpires: "", gpsProvider: "", gpsDevice: "", gpsStart: "", gpsExpires: "" });

export default function GarantiasPage() {
  const { state, actions, canWrite, prefs, company } = useDemo();
  const days = company?.alertDays?.length ? company.alertDays : DEFAULT_ALERT_DAYS;
  const [report, setReport] = useState(false);
  const toast = useToast();
  const ask = useConfirm();
  const [f, setF] = useQueryState({ q: "", tipo: "", rango: "", credito: "", vista: "tabla", seguro: "", gps: "" });
  const [sel, setSel] = useState<Guarantee | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [tried, setTried] = useState(false);

  const info = (g: Guarantee) => {
    const c = state.credits.find((x) => x.id === g.creditId)!;
    return { credit: c, client: state.clients.find((x) => x.id === c.clientId)!, sum: summarizeCredit(c, state.installments) };
  };

  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.guarantees.filter((g) => {
      const c = state.credits.find((x) => x.id === g.creditId)!;
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (t && ![g.key, g.description, c.key, cl.name, g.vehicle?.plates ?? "", g.vehicle?.brand ?? ""].some((s) => s.toLowerCase().includes(t))) return false;
      if (f.tipo && g.type !== f.tipo) return false;
      if (f.credito && g.creditId !== f.credito) return false;
      if (f.rango === "lt300" && g.valueCents >= 30000000) return false;
      if (f.rango === "300to1m" && (g.valueCents < 30000000 || g.valueCents > 100000000)) return false;
      if (f.rango === "gt1m" && g.valueCents <= 100000000) return false;
      if (f.seguro && coverageStatus(g.insurance?.expiresAt, days) !== f.seguro) return false;
      if (f.gps && coverageStatus(g.gps?.expiresAt, days) !== f.gps) return false;
      return true;
    });
  }, [state, f.q, f.tipo, f.rango, f.credito, f.seguro, f.gps, days]);
  const cov = (k: "insurance" | "gps", st: CoverageStatus[]) => rows.filter((g) => st.includes(coverageStatus(g[k]?.expiresAt, days))).length;

  // Aforo por crédito: consulta ConCliente1 de Access (valor de garantías ÷ PagoLiquid)
  const aforo = useMemo(() => {
    const ids = Array.from(new Set(rows.map((g) => g.creditId)));
    return ids.map((cid) => {
      const c = state.credits.find((x) => x.id === cid)!;
      const sum = summarizeCredit(c, state.installments);
      const value = state.guarantees.filter((g) => g.creditId === cid && g.status !== "Liberada").reduce((x, g) => x + g.valueCents, 0);
      const liquid = accessPosition(sum).pagoLiquid;
      return { credit: c, sum, value, liquid, aforo: accessAforo(value, liquid), count: state.guarantees.filter((g) => g.creditId === cid).length };
    });
  }, [rows, state]);
  const total = rows.reduce((x, g) => x + g.valueCents, 0);
  const vehicles = rows.filter((g) => g.vehicle);

  const openEdit = (g: Guarantee) =>
    setForm({ id: g.id, creditId: g.creditId, type: g.type, description: g.description, identifier: g.identifier, value: centsToInput(g.valueCents), ref: g.documentRef, notes: g.notes, photos: String(g.photos), status: g.status, v: g.vehicle ? { ...g.vehicle } : { ...emptyVeh }, insPolicy: g.insurance?.policy ?? "", insInsurer: g.insurance?.insurer ?? "", insStart: g.insurance?.startDate ?? "", insExpires: g.insurance?.expiresAt ?? "", gpsProvider: g.gps?.provider ?? "", gpsDevice: g.gps?.device ?? "", gpsStart: g.gps?.startDate ?? "", gpsExpires: g.gps?.expiresAt ?? "" });

  const save = async () => {
    if (!form) return;
    setTried(true);
    if (!form.creditId || !form.description.trim() || parseMoney(form.value) <= 0) return;
    const payload = {
      creditId: form.creditId,
      type: form.type,
      description: form.description,
      identifier: form.identifier || (form.type === "Vehículo" && form.v.serial ? `VIN ${form.v.serial.slice(-8)}` : "Por capturar"),
      valueCents: parseMoney(form.value),
      appraisalDate: CUTOFF,
      documentRef: form.ref || "—",
      status: form.status,
      risk: "Medio" as const,
      photos: Number(form.photos) || 0,
      vehicle: form.type === "Vehículo" ? form.v : undefined,
      notes: form.notes || "Registro capturado en el sistema.",
      insurance: form.insPolicy || form.insInsurer || form.insExpires ? { policy: form.insPolicy.trim(), insurer: form.insInsurer.trim(), startDate: form.insStart || undefined, expiresAt: form.insExpires || undefined } : undefined,
      gps: form.gpsProvider || form.gpsDevice || form.gpsExpires ? { provider: form.gpsProvider.trim(), device: form.gpsDevice.trim(), startDate: form.gpsStart || undefined, expiresAt: form.gpsExpires || undefined } : undefined,
    };
    if ((form.insStart && form.insExpires && form.insStart > form.insExpires) || (form.gpsStart && form.gpsExpires && form.gpsStart > form.gpsExpires)) {
      toast({ tone: "bad", title: "Revisa las vigencias", body: "La fecha de vencimiento es anterior a la de inicio." });
      return;
    }
    if (!(await ask({ title: form.id ? "¿Guardar los cambios de la garantía?" : "¿Agregar la garantía?", body: form.description }))) return;
    if (form.id) actions.updateGuarantee(form.id, payload);
    else actions.addGuarantee(payload);
    toast({ title: form.id ? "Garantía actualizada" : "Garantía agregada", body: form.description });
    setForm(null);
    setTried(false);
  };


  return (
    <div className="anim-fade">
      <PageHeader
        title="Garantías"
        subtitle="Garantías generales y vehiculares por expediente · valores y documentos"
        actions={
          <>
            <Button size="sm" icon={FileDown} onClick={() => setReport(true)}>Generar reporte de garantías</Button>
            {canWrite && <Button size="sm" variant="primary" icon={Plus} onClick={() => setForm(emptyForm(f.credito))}>Agregar garantía</Button>}
          </>
        }
      />
      <ConsolidatedNotice className="mb-3" />
      <div className="mb-3 grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Garantías" value={integer(rows.length)} icon={ShieldCheck} tone="info" sub={money(total)} />
        <KpiCard label="Pólizas vigentes" value={integer(cov("insurance", ["Vigente"]))} icon={ShieldCheck} tone="ok" sub={`${cov("insurance", ["Sin fecha"])} sin fecha capturada`} />
        <KpiCard label="Pólizas por vencer" value={integer(cov("insurance", ["Por vencer", "Vence hoy"]))} icon={ShieldAlert} tone="warn" sub={`Próximos ${Math.max(...days)} días`} />
        <KpiCard label="Pólizas vencidas" value={integer(cov("insurance", ["Vencido"]))} icon={ShieldX} tone={cov("insurance", ["Vencido"]) ? "bad" : "ok"} />
        <KpiCard label="GPS por vencer" value={integer(cov("gps", ["Por vencer", "Vence hoy"]))} icon={MapPinned} tone="warn" sub={`${cov("gps", ["Sin fecha"])} sin fecha capturada`} />
        <KpiCard label="GPS vencidos" value={integer(cov("gps", ["Vencido"]))} icon={MapPinned} tone={cov("gps", ["Vencido"]) ? "bad" : "ok"} />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {TYPES.map((t) => {
          const list = rows.filter((g) => g.type === t);
          const Icon = ICON[t];
          return (
            <Card key={t} className="flex items-center gap-3 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon size={17} aria-hidden />
              </span>
              <div>
                <p className="text-[12px] text-ink-2">{t === "Otro" ? "Otras" : t === "Maquinaria" ? "Maquinaria" : `${t}s`}</p>
                <p className="text-[15px] font-semibold">
                  {integer(list.length)} <span className="tnum text-[12px] font-normal text-muted">· {money(list.reduce((x, g) => x + g.valueCents, 0))}</span>
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-3">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <FilterBar>
            <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Clave, descripción, placas, crédito o cliente…" />
            <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, ...TYPES.map((t) => ({ value: t, label: t }))]} />
            <MiniSelect label="Expediente" value={f.credito} onChange={(v) => setF({ credito: v })} options={[{ value: "", label: "Todos" }, ...Array.from(new Set(state.guarantees.map((g) => g.creditId))).map((id) => ({ value: id, label: state.credits.find((c) => c.id === id)?.key ?? id }))]} />
            <MiniSelect label="Seguro" value={f.seguro} onChange={(v) => setF({ seguro: v })} options={[{ value: "", label: "Todos" }, ...(["Vigente", "Por vencer", "Vence hoy", "Vencido", "Sin fecha"] as const).map((x) => ({ value: x, label: x === "Sin fecha" ? "Pendiente de captura" : x }))]} />
            <MiniSelect label="GPS" value={f.gps} onChange={(v) => setF({ gps: v })} options={[{ value: "", label: "Todos" }, ...(["Vigente", "Por vencer", "Vence hoy", "Vencido", "Sin fecha"] as const).map((x) => ({ value: x, label: x === "Sin fecha" ? "Pendiente de captura" : x }))]} />
            <MiniSelect label="Rango de valor" value={f.rango} onChange={(v) => setF({ rango: v })} options={[{ value: "", label: "Todos" }, { value: "lt300", label: "< $300 mil" }, { value: "300to1m", label: "$300 mil – $1 M" }, { value: "gt1m", label: "> $1 M" }]} />
          </FilterBar>
          <Segmented size="sm" label="Vista" value={f.vista as "tabla" | "vehiculos" | "aforo"} onChange={(v) => setF({ vista: v })} options={[{ value: "tabla", label: "Tabla general" }, { value: "vehiculos", label: `Vehículos (${vehicles.length})` }, { value: "aforo", label: "Aforo por crédito" }]} />
        </div>

        {f.vista === "vehiculos" ? (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {vehicles.map((g) => (
              <button key={g.id} type="button" onClick={() => setSel(g)} className="rounded-xl border border-line bg-white p-3 text-left transition-colors hover:border-primary/40 hover:bg-[#f7faf9]">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Car size={16} aria-hidden />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {g.vehicle!.brand} · {g.vehicle!.model}
                      </p>
                      <p className="text-[11.5px] text-muted">
                        {g.vehicle!.vehicleType} {g.vehicle!.year} · {g.key}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px]">
                  <dt className="text-muted">Placas</dt>
                  <dd className="text-right font-medium">{g.vehicle!.plates}</dd>
                  <dt className="text-muted">Serie</dt>
                  <dd className="truncate text-right font-mono">{g.vehicle!.serial}</dd>
                  <dt className="text-muted">Factura</dt>
                  <dd className="text-right">{g.vehicle!.invoice}</dd>
                  <dt className="text-muted">Valor registrado</dt>
                  <dd className="tnum text-right font-semibold">{money(g.valueCents)}</dd>
                </dl>
                <p className="mt-2 flex items-center justify-between text-[11.5px] text-muted">
                  <span className="flex items-center gap-1">
                    <Camera size={12} aria-hidden /> {g.photos} fotografías de ejemplo
                  </span>
                  <span className="font-medium text-primary">{info(g).credit.key}</span>
                </p>
              </button>
            ))}
            {vehicles.length === 0 && <p className="text-[12.5px] text-muted">Sin garantías vehiculares con los filtros actuales.</p>}
          </div>
        ) : f.vista === "aforo" ? (
          <>
            <DataTable
              caption="Aforo por crédito"
              rows={aforo}
              rowKey={(a) => a.credit.id}
              initialSort={{ key: "k", dir: "asc" }}
              columns={[
                { key: "k", header: "Expediente", sort: (a) => a.credit.key, render: (a) => <Link href={`/creditos/${a.credit.id}`} className="font-semibold text-primary hover:underline">{a.credit.key}</Link> },
                ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (a: (typeof aforo)[number]) => <CompanyBadge id={a.credit.companyId} /> }] : []),
                { key: "n", header: "Garantías", align: "right", render: (a) => a.count },
                { key: "v", header: "Valor total (vigentes)", align: "right", sort: (a) => a.value, render: (a) => money(a.value) },
                { key: "m", header: "Monto del préstamo", align: "right", render: (a) => money(a.credit.principalCents) },
                { key: "s", header: "Pago de liquidación", align: "right", sort: (a) => a.liquid, render: (a) => money(a.liquid) },
                { key: "r", header: "Aforo", align: "right", sort: (a) => a.aforo ?? 0, render: (a) => (a.aforo !== null ? `${a.aforo.toFixed(2)}×` : "Sin saldo") },
              ]}
            />
            <Notice tone="warn" className="mt-2">
              Aforo como en la consulta ConCliente1 de Access: valor de garantías ÷ pago de liquidación (saldo de capital + intereses vencidos de INT MES con saldo ≥ $0.50 + moratorios registrados o calculados con la regla de Access). Excluye gastos e IVA.
            </Notice>
          </>
        ) : (
          <>
            <DataTable<Guarantee>
              caption="Garantías"
              rows={rows}
              rowKey={(g) => g.id}
              selectedKey={sel?.id}
              onRowClick={setSel}
              pageSize={25}
              initialSort={{ key: "key", dir: "asc" }}
              columns={[
                { key: "key", header: "Clave", sort: (g) => g.key, render: (g) => <span className="font-semibold">{g.key}</span>, footer: `${rows.length} garantías` },
                ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (g: Guarantee) => <CompanyBadge id={g.companyId} /> }] : []),
                { key: "tipo", header: "Tipo", sort: (g) => g.type, render: (g) => g.type },
                { key: "desc", header: "Descripción", render: (g) => <span className="block max-w-[240px] truncate">{g.description}</span> },
                { key: "doc", header: "Documento", render: (g) => <span className="text-ink-2">{g.documentRef}</span> },
                { key: "val", header: "Valor", align: "right", sort: (g) => g.valueCents, render: (g) => money(g.valueCents), footer: money(total) },
                { key: "cr", header: "Expediente", render: (g) => <Link onClick={(e) => e.stopPropagation()} href={`/creditos/${g.creditId}`} className="font-medium text-primary hover:underline">{info(g).credit.key}</Link> },
                { key: "cl", header: "Cliente", render: (g) => <span className="block max-w-[200px] truncate">{info(g).client.name}</span> },
                { key: "seg", header: "Vence seguro", sort: (g) => g.insurance?.expiresAt ?? "9999", render: (g) => <Coverage date={g.insurance?.expiresAt} days={days} /> },
                { key: "gps", header: "Vence GPS", sort: (g) => g.gps?.expiresAt ?? "9999", render: (g) => <Coverage date={g.gps?.expiresAt} days={days} /> },
                { key: "st", header: "Estado", render: (g) => <StatusBadge status={g.status} /> },
                ...(canWrite
                  ? [
                      {
                        key: "ed",
                        header: <span className="sr-only">Editar</span>,
                        render: (g: Guarantee) => (
                          <button type="button" aria-label={`Editar ${g.key}`} title="Editar" onClick={(e) => { e.stopPropagation(); openEdit(g); }} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas">
                            <Pencil size={14} />
                          </button>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <p className="mt-2 text-[11.5px] text-muted"> Para la relación garantía/crédito usa la vista “Aforo por crédito”.</p>
          </>
        )}
      </Card>

      <Drawer
        open={!!sel}
        onOpenChange={(o) => !o && setSel(null)}
        title={sel?.key ?? ""}
        description={sel?.description}
        footer={
          sel && (
            <>
              {canWrite && (
                <Button
                  icon={Pencil}
                  onClick={() => {
                    openEdit(sel);
                    setSel(null);
                  }}
                >
                  Editar
                </Button>
              )}
              {sel.type === "Vehículo" && sel.creditId && (
                <OfficialDocButton type="compraventa-vehiculo" label="Contrato de compraventa" size="md" context="Garantías" sources={[{ id: sel.creditId, label: state.credits.find((c) => c.id === sel.creditId)?.key ?? "" }]} preset={{ guaranteeId: sel.id }} />
              )}
              <LinkButton href={`/creditos/${sel.creditId}`} variant="primary">
                Ver expediente
              </LinkButton>
            </>
          )
        }
      >
        {sel && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <CompanyBadge id={sel.companyId} />
              <StatusBadge status={sel.status} />
              <Badge>{sel.type}</Badge>
            </div>
            <DefList
              items={[
                ["Tipo", sel.type],
                ["Descripción", sel.description],
                ["Identificación (enmascarada)", sel.identifier],
                ["Documento", sel.documentRef],
                ["Valor registrado", money(sel.valueCents)],
                ["Expediente", info(sel).credit.key],
                ["Cliente", info(sel).client.name],
              ]}
            />
            <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">Seguro y GPS</p>
            <DefList
              cols={2}
              items={[
                ["Aseguradora", sel.insurance?.insurer || "Pendiente de captura"],
                ["Póliza", sel.insurance?.policy || "Pendiente de captura"],
                ["Vigencia del seguro", sel.insurance?.expiresAt ? `${fdateShort(sel.insurance.expiresAt)} · ${coverageStatus(sel.insurance.expiresAt, days)}` : "Pendiente de captura"],
                ["Proveedor GPS", sel.gps?.provider || "Pendiente de captura"],
                ["Dispositivo", sel.gps?.device || "Pendiente de captura"],
                ["Vigencia del GPS", sel.gps?.expiresAt ? `${fdateShort(sel.gps.expiresAt)} · ${coverageStatus(sel.gps.expiresAt, days)}` : "Pendiente de captura"],
              ]}
            />
            {sel.vehicle && (
              <>
                <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">Datos del vehículo</p>
                <DefList
                  cols={2}
                  items={[
                    ["Tipo", sel.vehicle.vehicleType],
                    ["Marca", sel.vehicle.brand],
                    ["Modelo", sel.vehicle.model],
                    ["Año", String(sel.vehicle.year)],
                    ["Número de serie", sel.vehicle.serial],
                    ["Número de motor", sel.vehicle.engine],
                    ["Placas", sel.vehicle.plates],
                    ["Factura", sel.vehicle.invoice],
                  ]}
                />
              </>
            )}
            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: Math.max(1, sel.photos) }, (_, i) => (
                <div key={i} className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-line bg-canvas text-[10.5px] text-muted">
                  {sel.photos ? `Foto ${i + 1} (ejemplo)` : "Sin fotos"}
                </div>
              ))}
            </div>
            <Notice>{sel.notes} El sistema no verifica propiedad ni valores; las fotografías son marcadores.</Notice>
          </div>
        )}
      </Drawer>

      <Drawer
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        title={form?.id ? "Editar garantía" : "Agregar garantía"}
        description="Datos de la garantía."
        width="max-w-[560px]"
        footer={
          <>
            <Button onClick={() => setForm(null)}>Cancelar</Button>
            <Button variant="primary" onClick={save}>
              Guardar
            </Button>
          </>
        }
      >
        {form && (
          <div className="grid grid-cols-2 gap-3">
            <SelectField className="col-span-2" label="Expediente relacionado" required value={form.creditId} onChange={(e) => setForm({ ...form, creditId: e.target.value })} hint={tried && !form.creditId ? "Selecciona un crédito." : undefined}>
              <option value="">Selecciona…</option>
              {state.credits.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.key} · {state.clients.find((x) => x.id === c.clientId)?.name}
                </option>
              ))}
            </SelectField>
            <SelectField label="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as GuaranteeType })}>
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectField>
            <SelectField label="Estado" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Guarantee["status"] })}>
              <option>Vigente</option>
              <option>En revisión</option>
              <option>Liberada</option>
            </SelectField>
            <TextField className="col-span-2" label="Descripción" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} error={tried && !form.description.trim() ? "Requerido." : undefined} />
            <TextField label="Valor" required inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} error={tried && parseMoney(form.value) <= 0 ? "Mayor a cero." : undefined} />
            <TextField label="Documento" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
            <TextField label="Identificación (enmascarada)" placeholder="****0000" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
            <TextField label="Fotografías (cantidad de ejemplo)" type="number" min={0} max={8} value={form.photos} onChange={(e) => setForm({ ...form, photos: e.target.value })} />
            {form.type === "Vehículo" && (
              <>
                <p className="col-span-2 mt-1 text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">Datos del vehículo</p>
                <TextField label="Tipo de vehículo" value={form.v.vehicleType} onChange={(e) => setForm({ ...form, v: { ...form.v, vehicleType: e.target.value } })} />
                <TextField label="Marca" value={form.v.brand} onChange={(e) => setForm({ ...form, v: { ...form.v, brand: e.target.value } })} />
                <TextField label="Modelo" value={form.v.model} onChange={(e) => setForm({ ...form, v: { ...form.v, model: e.target.value } })} />
                <TextField label="Año" type="number" value={String(form.v.year)} onChange={(e) => setForm({ ...form, v: { ...form.v, year: Number(e.target.value) || 0 } })} />
                <TextField label="Número de serie" value={form.v.serial} onChange={(e) => setForm({ ...form, v: { ...form.v, serial: e.target.value } })} />
                <TextField label="Número de motor" value={form.v.engine} onChange={(e) => setForm({ ...form, v: { ...form.v, engine: e.target.value } })} />
                <TextField label="Placas" value={form.v.plates} onChange={(e) => setForm({ ...form, v: { ...form.v, plates: e.target.value } })} />
                <TextField label="Factura" value={form.v.invoice} onChange={(e) => setForm({ ...form, v: { ...form.v, invoice: e.target.value } })} />
              </>
            )}
            <p className="col-span-2 mt-1 text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">Seguro</p>
            <TextField label="Aseguradora" value={form.insInsurer} onChange={(e) => setForm({ ...form, insInsurer: e.target.value })} />
            <TextField label="Número de póliza" value={form.insPolicy} onChange={(e) => setForm({ ...form, insPolicy: e.target.value })} />
            <TextField label="Inicio de vigencia" type="date" value={form.insStart} onChange={(e) => setForm({ ...form, insStart: e.target.value })} />
            <TextField label="Vencimiento de la póliza" type="date" value={form.insExpires} onChange={(e) => setForm({ ...form, insExpires: e.target.value })} />
            <p className="col-span-2 mt-1 text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">GPS</p>
            <TextField label="Proveedor" value={form.gpsProvider} onChange={(e) => setForm({ ...form, gpsProvider: e.target.value })} />
            <TextField label="Dispositivo / IMEI" value={form.gpsDevice} onChange={(e) => setForm({ ...form, gpsDevice: e.target.value })} />
            <TextField label="Inicio del servicio" type="date" value={form.gpsStart} onChange={(e) => setForm({ ...form, gpsStart: e.target.value })} />
            <TextField label="Vencimiento del servicio" type="date" value={form.gpsExpires} onChange={(e) => setForm({ ...form, gpsExpires: e.target.value })} />
            <TextArea className="col-span-2" label="Observaciones" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        )}
      </Drawer>
      <ReportModal
        open={report}
        onOpenChange={setReport}
        title="Reporte de garantías"
        statuses={[{ value: "todos", label: "Todas" }, { value: "Vigente", label: "Vigentes" }, { value: "Por vencer", label: "Por vencer" }, { value: "Vencido", label: "Vencidas" }, { value: "Sin fecha", label: "Pendiente de captura" }]}
        fields={[{ key: "tipo", label: "Tipo", options: [{ value: "todos", label: "Todos" }, ...TYPES.map((t) => ({ value: t, label: t }))] }, ...reportFilterFields(state, ["company", "client", "creditType"], prefs.company === "consolidado")]}
        build={(o, meta) => reportGuarantees(state, o, meta, days)}
      />
    </div>
  );
}
