import test from "node:test";
import assert from "node:assert/strict";
import { chatbotInboxSummary, filterChatbotContacts, inboxCategory, isChatbotContact } from "../src/lib/chatbotInbox.js";

const contacts = [
  { id: "1", chatbotStatus: "WAITING_FOR_CUSTOMER", name: "María", phone: "+549351111111" },
  { id: "2", chatbotStatus: "READY_FOR_HUMAN", name: "Ana", chatbotTransferReason: "CUSTOMER_REQUESTED_HUMAN" },
  { id: "3", chatbotStatus: "HUMAN_ACTIVE", name: "Lucía" },
  { id: "4", chatbotStatus: "HUMAN_ACTIVE", chatbotOrderConfirmed: true, name: "José", chatbotProduct: "Látex interior" },
  { id: "5", name: "Contacto ajeno al chatbot" },
];

test("la bandeja excluye contactos sin actividad del bot", () => {
  assert.equal(isChatbotContact(contacts[4]), false);
  assert.equal(filterChatbotContacts(contacts).length, 4);
});

test("los pedidos confirmados no se mezclan con atenciones humanas sin pedido", () => {
  assert.equal(inboxCategory(contacts[3]), "orders");
  assert.equal(inboxCategory(contacts[2]), "human");
  assert.deepEqual(filterChatbotContacts(contacts, { tab: "orders" }).map((item) => item.id), ["4"]);
});

test("filtros y contador de bandeja conservan la separación comercial", () => {
  assert.deepEqual(chatbotInboxSummary(contacts), { all: 4, bot: 1, help: 1, orders: 1, human: 1 });
  assert.deepEqual(filterChatbotContacts(contacts, { tab: "all", query: "látex" }).map((item) => item.id), ["4"]);
});
