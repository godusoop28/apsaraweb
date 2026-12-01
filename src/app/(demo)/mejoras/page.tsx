"use client";

import { useState } from "react";
import { Building2, MessageCircle, Percent, Send } from "lucide-react";
import { Modal } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader } from "@/components/ui";

function Tag() {
  return <Badge tone="neutral">Por definir · no incluido en la cotización actual</Badge>;
}

export default function MejorasPage() {
  const [preview, setPreview] = useState(false);
  return (
    <div className="anim-fade">
      <PageHeader title="Mejoras futuras" subtitle="Fuera del alcance contratado. No forman parte del flujo obligatorio ni se implementan como operaciones productivas." />
      <Notice className="mb-4">Estas tarjetas son conceptuales. No hay cálculo, integración ni envío conectados.</Notice>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card id="comisiones" className="flex scroll-mt-4 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3efe6] text-[#8b6d3a]">
              <Percent size={20} />
            </span>
            <Tag />
          </div>
          <p className="mt-3 font-serif text-[20px] font-semibold">Comisiones</p>
          <p className="mt-1 text-[13px] text-ink-2">Concepto para completar el módulo que quedó incompleto en el sistema actual.</p>
          <div className="mt-4 overflow-hidden rounded-lg border border-dashed border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Maqueta conceptual de comisiones</caption>
              <thead className="bg-canvas text-ink-2">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Promotor</th>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Periodo</th>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="text-muted">
                {["Promotor Demo A", "Promotor Demo B", "Promotor Demo C"].map((p) => (
                  <tr key={p} className="border-t border-line-soft">
                    <td className="px-3 py-2">{p}</td>
                    <td className="px-3 py-2">Nov 2026</td>
                    <td className="px-3 py-2">Reglas por definir</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] text-muted">Sin fórmula, cálculo ni pago.</p>
        </Card>

        <Card id="integracion" className="flex scroll-mt-4 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-info-bg text-info">
              <Building2 size={20} />
            </span>
            <Tag />
          </div>
          <p className="mt-3 font-serif text-[20px] font-semibold">Integración administrativa</p>
          <p className="mt-1 text-[13px] text-ink-2">Ampliar el sistema operativo hacia la parte administrativa mencionada por Apsara.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {["Módulo potencial A", "Módulo potencial B", "Módulo potencial C", "Módulo potencial D"].map((m) => (
              <div key={m} className="rounded-lg border border-dashed border-line px-3 py-3 text-center text-[12px] text-muted">
                {m}
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-muted">Alcance, requisitos contables y fiscales por definir con Apsara.</p>
        </Card>

        <Card id="whatsapp" className="flex scroll-mt-4 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ok-bg text-ok">
              <MessageCircle size={20} />
            </span>
            <Tag />
          </div>
          <p className="mt-3 font-serif text-[20px] font-semibold">Avisos de vencimiento por WhatsApp</p>
          <p className="mt-1 text-[13px] text-ink-2">Botón en cuotas y vencimientos para avisar al cliente de su próximo pago, solicitado en la reunión. También se mencionó explorar un asistente de WhatsApp con IA.</p>
          <div className="mt-4 rounded-xl bg-[#ece5dd] p-4">
            <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13px] text-[#111b21] shadow-sm">
              Hola, Cliente Demo. Tu cuota de ejemplo vence el 27/11/2026. Consulta los detalles con Apsara.
              <span className="mt-1 block text-right text-[10.5px] text-[#667781]">Vista previa</span>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => setPreview(true)}>
              Previsualizar mensaje
            </Button>
            <Button size="sm" icon={Send} disabled title="Envío no disponible: fuera del alcance actual">
              Enviar (no disponible)
            </Button>
          </div>
          <p className="mt-3 text-[12px] text-muted">Sin conexión con Meta, ManyChat, SMS ni API.</p>
        </Card>
      </div>
      <Modal open={preview} onOpenChange={setPreview} title="Vista previa del recordatorio" size="sm" description="Mensaje ficticio; no se envía.">
        <div className="rounded-xl bg-[#ece5dd] p-4">
          <div className="ml-auto max-w-[90%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13.5px] text-[#111b21] shadow-sm">Hola, Cliente Demo. Tu cuota de ejemplo vence el 27/11/2026. Consulta los detalles con Apsara.</div>
        </div>
        <Notice className="mt-3">La integración de mensajería está por definir y no forma parte de la cotización actual.</Notice>
      </Modal>
    </div>
  );
}
