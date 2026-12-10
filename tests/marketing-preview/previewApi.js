const scenario = new URLSearchParams(window.location.search).get("scenario") || "success";
window.__marketingCalls = [];

const baseMetrics = {
  spendByCurrency: [{ currency: "ARS", amount: 30000 }], monetaryCurrency: "ARS",
  impressions: 10000, reach: 8000, clicks: 500, ctr: 5, cpc: 60, cpm: 3000,
  uniqueLeads: 10, recurringLeads: 2, attributedLeads: 6, unidentifiedLeads: 4,
  qualifiedLeads: 4, evaluatedLeads: 8, qualificationRate: 50,
  costPerLead: 5000, costPerQualifiedLead: 7500, conversionRate: 50,
  confirmedSales: 2, commercialDenominator: 4, budgetCount: 3,
  quoteByCurrency: [{ currency: "ARS", amount: 180000 }],
  revenueByCurrency: [{ currency: "ARS", amount: 150000 }], confirmedRevenueCount: 2,
  costPerConfirmedSale: 15000, averageTicket: 75000, roas: 5,
  chatbot: { contacts: 6, formsCompleted: 4, transfers: 3, transferErrors: 0, pendingHuman: 1, averageFirstHumanResponseSeconds: 120, contactFromClickRate: 1.2, contactToFormRate: 66.67, formToSaleRate: 50, sales: 2, lossReasons: [] },
};

function dashboard(configured = true) {
  return {
    ok: true,
    meta: { configured, permissionVerified: configured, adsReadGranted: configured, missingEnvironment: configured ? [] : ["META_MARKETING_ACCESS_TOKEN"] },
    range: { metaSince: "2026-12-01", metaUntilInclusive: "2026-12-10" },
    operation: { operationalConfigured: true, operationalStartAt: "2026-12-01T03:00:00.000Z" },
    metrics: configured ? baseMetrics : { ...baseMetrics, spendByCurrency: [], monetaryCurrency: null, impressions: null, reach: null, clicks: null, ctr: null, cpc: null, cpm: null, costPerLead: null, costPerQualifiedLead: null, costPerConfirmedSale: null, roas: null },
    conversions: { featureEnabled: false, mode: "production", batchLimit: 10, summary: { sent: 0, pending: 0, failed: 0, uncertain: 0, testSent: 0 }, history: [] },
    options: {
      accounts: configured ? [{ id: "1081795644599968", name: "Nueva EPICO Pinturas", currency: "ARS" }] : [],
      campaigns: configured ? [{ id: "200", name: "Campaña simulada", accountId: "1081795644599968" }] : [],
      ads: configured ? [{ id: "300", name: "Anuncio simulado", campaignId: "200", accountId: "1081795644599968" }] : [],
    },
    campaigns: configured ? [{ campaignId: "200", campaignName: "Campaña simulada", accountId: "1081795644599968", status: "ACTIVE", effectiveStatus: "ACTIVE", currency: "ARS", spend: 30000, impressions: 10000, clicks: 500, ctr: 5, confirmedSales: 2, completedForms: 4, realLeads: 6, qualifiedLeads: 4, roas: 5, costPerConfirmedSale: 15000, costPerRealLead: 5000, costPerQualifiedLead: 7500, metaResults: [{ type: "messaging_conversation_started", value: 10 }], ads: [{ id: "300", name: "Anuncio simulado", status: "ACTIVE", effectiveStatus: "ACTIVE", currency: "ARS", spend: 30000, impressions: 10000, clicks: 500, ctr: 5, cpc: 60, cpm: 3000, realLeads: 6, qualifiedLeads: 4, completedForms: 4, confirmedSales: 2, costPerLead: 5000, contactIds: ["contact-1"], metaResults: [] }] }] : [],
    timeline: configured ? [{ date: "2026-12-01", currency: "ARS", spend: 30000, leads: 10, attributedLeads: 6, qualifiedLeads: 4, costPerLead: 5000 }] : [],
    attributedContacts: configured ? [{ id: "contact-1", name: "Contacto simulado", phone: "5493510000000", firstInboundAt: "2026-12-01T12:00:00.000Z", campaignName: "Campaña simulada", adName: "Anuncio simulado", crmQualification: "Calificado", crmOutcome: "Vendido", chatbotFormCompleted: true }] : [],
    channelAttribution: { configured: true, centralConfigured: true, individualConfigured: true, central: { leads: 6, attributed: 6, withoutVerifiedAttribution: 0, qualified: 4, sold: 2 }, individual: { leads: 0, attributed: 0, withoutVerifiedAttribution: 0, qualified: 0, sold: 0 }, unidentified: { leads: 4, attributed: 0, withoutVerifiedAttribution: 4, qualified: 0, sold: 0 }, individualByPhone: [], note: "Datos simulados." },
    definitions: { attribution: "source_id coincide exactamente con el anuncio", conversionDenominator: "leads calificados" },
    coverage: { conversationsTruncated: false },
  };
}

export async function getMarketingDashboard(filters) {
  window.__marketingCalls.push(filters);
  if (scenario === "loading") return new Promise(() => {});
  if (scenario === "error") {
    const error = new Error("Meta no respondió en la simulación");
    error.details = { category: "RATE_LIMIT_OR_TEMPORARY", retryable: true };
    throw error;
  }
  return dashboard(scenario !== "missing");
}

export async function processPendingMetaConversions() { return { enabled: false, processed: 0, candidates: 0 }; }
export async function retryMetaPurchaseConversion() { return { ok: true }; }
