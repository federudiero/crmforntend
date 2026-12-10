import test from "node:test";
import assert from "node:assert/strict";
import {
  appendQuestion,
  createChatbotOption,
  createEmptyChatbotFlow,
  duplicateQuestion,
  issuesForQuestion,
  moveQuestion,
  normalizeFlowForEditor,
  removeQuestion,
} from "../src/lib/chatbotEditor.js";

test("crea un borrador local sin activar runtime ni inventar datos comerciales", () => {
  const flow = createEmptyChatbotFlow();
  assert.equal(flow.name, "");
  assert.equal(flow.questions.length, 1);
  assert.equal(flow.questions[0].prompt, "");
  assert.equal(flow.startQuestionId, flow.questions[0].id);
  assert.equal(flow.transfer.onComplete, true);
});

test("agrega y reordena pasos sin reescribir las rutas configuradas", () => {
  let flow = createEmptyChatbotFlow();
  flow = appendQuestion(flow);
  const [first, second] = flow.questions;
  flow.questions[0].nextQuestionId = second.id;
  const moved = moveQuestion(flow, 1, -1);
  assert.equal(moved.questions[0].id, second.id);
  assert.equal(moved.questions[1].id, first.id);
  assert.equal(moved.questions[1].nextQuestionId, second.id);
});

test("duplica preguntas y opciones con identificadores independientes", () => {
  const flow = createEmptyChatbotFlow();
  const option = createChatbotOption();
  flow.questions[0].type = "buttons";
  flow.questions[0].options = [{ ...option, label: "Sí", value: "si" }];
  const duplicated = duplicateQuestion(flow, 0);
  assert.equal(duplicated.questions.length, 2);
  assert.notEqual(duplicated.questions[0].id, duplicated.questions[1].id);
  assert.notEqual(duplicated.questions[0].key, duplicated.questions[1].key);
  assert.notEqual(duplicated.questions[0].options[0].id, duplicated.questions[1].options[0].id);
  assert.equal(duplicated.questions[1].options[0].value, "si");
});

test("eliminar un paso limpia destinos generales, opciones y bifurcaciones", () => {
  let flow = appendQuestion(createEmptyChatbotFlow());
  const [first, second] = flow.questions;
  flow = {
    ...flow,
    startQuestionId: second.id,
    questions: [
      {
        ...first,
        nextQuestionId: second.id,
        options: [{ ...createChatbotOption(), nextQuestionId: second.id }],
        branches: [{ operator: "equals", value: "x", values: [], nextQuestionId: second.id }],
      },
      second,
    ],
  };
  const result = removeQuestion(flow, 1);
  assert.equal(result.questions.length, 1);
  assert.equal(result.startQuestionId, first.id);
  assert.equal(result.questions[0].nextQuestionId, null);
  assert.equal(result.questions[0].options[0].nextQuestionId, null);
  assert.equal(result.questions[0].branches[0].nextQuestionId, null);
});

test("normaliza respuestas parciales del backend sin duplicar el motor de validación", () => {
  const normalized = normalizeFlowForEditor({
    name: "Flujo",
    questions: [{ id: "paso", key: "dato", prompt: "Pregunta", type: "text" }],
  });
  assert.equal(normalized.questions[0].id, "paso");
  assert.deepEqual(normalized.questions[0].options, []);
  assert.deepEqual(normalized.questions[0].branches, []);
  assert.deepEqual(normalized.questions[0].validation, {});
});

test("asocia errores del backend al paso correcto", () => {
  const flow = appendQuestion(createEmptyChatbotFlow());
  const issues = [
    { path: "questions[1].prompt", message: "Falta pregunta" },
    { path: `questions.${flow.questions[0].id}`, message: "No alcanzable" },
    { path: "name", message: "Falta nombre" },
  ];
  assert.equal(issuesForQuestion(issues, flow.questions[0], 0).length, 1);
  assert.equal(issuesForQuestion(issues, flow.questions[1], 1).length, 1);
});
