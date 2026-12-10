import { useState } from "react";
import { MessageCircle, ShoppingCart } from "lucide-react";
import SellerCrmManagement from "../crm/SellerCrmManagement.jsx";
import OrdersWorkspace from "./OrdersWorkspace.jsx";

export default function SellerWorkspace({ initialConversationId = "", onConversationChange }) {
  const [active, setActive] = useState("crm");
  return <div className="flex h-full min-h-0 flex-col bg-base-200" data-testid="seller-workspace">
    <nav className="flex shrink-0 gap-2 border-b border-base-300 bg-base-100 px-3 py-2 md:px-6" aria-label="Navegación del vendedor">
      <button type="button" className={`btn btn-sm ${active === "crm" ? "btn-primary" : "btn-ghost"}`} aria-current={active === "crm" ? "page" : undefined} onClick={() => setActive("crm")}><MessageCircle className="h-4 w-4" /> Gestión comercial</button>
      <button type="button" className={`btn btn-sm ${active === "orders" ? "btn-primary" : "btn-ghost"}`} aria-current={active === "orders" ? "page" : undefined} onClick={() => setActive("orders")}><ShoppingCart className="h-4 w-4" /> Mis pedidos</button>
    </nav>
    <div className="min-h-0 flex-1">{active === "crm" ? <SellerCrmManagement initialConversationId={initialConversationId} onConversationChange={onConversationChange} /> : <div className="h-full overflow-y-auto"><div className="mx-auto w-full max-w-[1400px] p-3 md:p-6"><OrdersWorkspace title="Mis pedidos" /></div></div>}</div>
  </div>;
}
