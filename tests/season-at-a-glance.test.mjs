import assert from "node:assert/strict";
import test from "node:test";
import { monthSpan, seasonPlants } from "../lib/season-at-a-glance.ts";

const plant = (name, fields = {}) => ({ name, id: name, variety: "", quantity: 1, spacing: 12, category: "Vegetable", status: "Planned", planted: "", ...fields });
const bed = (plants, fields = {}, details = {}) => ({ id: "bed", name: "Raised bed", garden_id: "ours", type: "Raised Bed", ...fields, notes: JSON.stringify({ garden_os: 1, notes: "", plants, entries: [], ...details }) });
const run = (spaces, spring = "05-15", fall = "10-15") => seasonPlants(spaces, "ours", 2027, spring, fall);

test("an estimated window moves with frost settings, but a saved planting date wins", () => {
  const [planned] = run([bed([plant("Tomato")])]);
  assert.equal(planned.planting, "2027-05-25");
  assert.deepEqual(planned.firstHarvest, ["2027-07-29", "2027-08-18"]);
  const [later] = run([bed([plant("Tomato")])], "06-01");
  assert.equal(later.planting, "2027-06-11");
  const [recorded] = run([bed([plant("Tomato", { planted: "2027-06-01", status: "Growing" })])], "06-15");
  assert.equal(recorded.plantingLabel, "Recorded planting");
  assert.equal(recorded.planting, "2027-06-01");
  assert.deepEqual(recorded.firstHarvest, ["2027-08-05", "2027-08-25"]);
});

test("only active spaces in the selected garden are considered", () => {
  assert.deepEqual(run([
    bed([plant("Tomato")]),
    bed([plant("Broccoli")], { id: "elsewhere", garden_id: "theirs" }),
    bed([plant("Cucumber")], { id: "closed" }, { archived: true }),
    { ...bed([]), notes: '{"garden_os":99}' },
  ]).map(row => row.plant.name), ["Tomato"]);
});

test("unsupported, indoor, finished and undated growing crops do not receive fake forecasts", () => {
  const rows = run([
    bed([plant("Tomato", { status: "Growing" }), plant("Lettuce", { status: "Finished", planted: "2027-05-01" }), plant("Lisianthus", { category: "Flower" })]),
    bed([plant("Cucumber", { planted: "2027-06-01" })], { id: "inside", type: "Hydroponic" }),
    bed([plant("Carrot", { planted: "2027-02-30", status: "Growing" })], { id: "bad-date" }),
  ]);
  assert.equal(rows.length, 5);
  assert.ok(rows.every(row => row.firstHarvest === null));
  assert.equal(rows.find(row => row.plant.name === "Carrot").planting, null);
});

test("actual harvest wins, and only matching harvest logs count", () => {
  const [row] = run([bed([plant("Tomato", { status: "Finished", planted: "2027-06-01" })], {}, { entries: [
    { id: "watering", kind: "Watering", plantId: "Tomato", date: "2027-07-04", text: "" },
    { id: "wrong", kind: "Harvest", plantId: "Other", date: "2027-07-08", text: "" },
    { id: "right", kind: "Harvest", plantId: "Tomato", date: "2027-08-01", text: "" },
  ] })]);
  assert.equal(row.loggedHarvest, "2027-08-01");
  assert.equal(row.firstHarvest, null);
  assert.deepEqual(row.growing, ["2027-06-01", "2027-07-31"]);
});

test("season boundary clips display without hiding a fall frost warning or last fall’s garlic", () => {
  assert.deepEqual(monthSpan(["2026-12-22", "2027-02-11"], 2027), { gridColumn: "1 / 3" });
  assert.equal(monthSpan(["2026-10-01", "2026-12-31"], 2027), null);
  const rows = run([bed([plant("Tomato", { planted: "2027-08-01" }), plant("Garlic", { planted: "2026-11-23", status: "Growing" }), plant("Carrot", { planted: "2026-03-01" })])]);
  assert.deepEqual(rows.map(row => row.plant.name), ["Garlic", "Tomato"]);
  assert.equal(rows[1].frostRisk, true);
});
