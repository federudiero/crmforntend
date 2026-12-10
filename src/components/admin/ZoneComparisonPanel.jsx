// src/components/admin/ZoneComparisonPanel.jsx
import React from "react";

function pct(value) {
  const n = Number(value || 0);
  return `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
}

export default function ZoneComparisonPanel({ zoneStats = [], selectedZone, onSelectZone }) {
  if (!zoneStats.length) return null;

  return (
    <section className="p-6 space-y-4 border shadow-lg rounded-2xl bg-base-100 border-base-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="mb-1 text-xl font-bold text-base-content">Comparativa por zona</h3>
          <p className="text-sm text-base-content/60">
            Lectura rápida por región: carga de conversaciones, pendientes, ventas y conversión.
          </p>
        </div>
        <span className="badge badge-outline">{zoneStats.length} zona(s)</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {zoneStats.map((zone) => {
          const selected = selectedZone === zone.label;
          return (
            <button
              key={zone.key}
              type="button"
              onClick={() => onSelectZone?.(selected ? "(todas)" : zone.label)}
              className={`text-left border rounded-2xl p-4 transition bg-base-200 hover:bg-base-300/70 ${
                selected ? "border-primary shadow-md" : "border-base-300"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-base font-bold text-base-content">{zone.label}</div>
                  <div className="mt-1 text-xs text-base-content/60">
                    {zone.vendedores} vendedor(es) · {zone.online} online · {zone.phoneIds} línea(s)
                  </div>
                </div>
                <span className={`badge ${selected ? "badge-primary" : "badge-ghost"}`}>
                  {selected ? "Filtrada" : "Ver zona"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4 sm:grid-cols-5">
                <div className="p-3 border rounded-xl bg-base-100 border-base-300">
                  <div className="text-[10px] uppercase tracking-wide text-base-content/50">Total</div>
                  <div className="mt-1 text-2xl font-extrabold tabular-nums">{zone.total}</div>
                </div>
                <div className="p-3 border rounded-xl bg-base-100 border-base-300">
                  <div className="text-[10px] uppercase tracking-wide text-base-content/50">Sin asignar</div>
                  <div className="mt-1 text-2xl font-extrabold tabular-nums text-warning">{zone.sinAsignar}</div>
                </div>
                <div className="p-3 border rounded-xl bg-base-100 border-base-300">
                  <div className="text-[10px] uppercase tracking-wide text-base-content/50">Asignadas</div>
                  <div className="mt-1 text-2xl font-extrabold tabular-nums">{zone.asignadas}</div>
                </div>
                <div className="p-3 border rounded-xl bg-base-100 border-base-300">
                  <div className="text-[10px] uppercase tracking-wide text-base-content/50">Vendidas</div>
                  <div className="mt-1 text-2xl font-extrabold tabular-nums text-success">{zone.vendidas}</div>
                </div>
                <div className="p-3 border rounded-xl bg-base-100 border-base-300">
                  <div className="text-[10px] uppercase tracking-wide text-base-content/50">Conversión</div>
                  <div className="mt-1 text-2xl font-extrabold tabular-nums">{pct(zone.conversion)}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
