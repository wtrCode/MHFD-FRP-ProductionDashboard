import test from "node:test";
import assert from "node:assert/strict";
import { buildWhere, hostedFeatureLayerOptions, statusMappings, sqlString, fieldName, safeRead, validView } from "../app/query.js";
test("apostrophes cannot escape a SQL string literal", () => { assert.equal(sqlString("O'Brien' OR 1=1 --"), "'O''Brien'' OR 1=1 --'"); });
test("base layer restriction survives user filters", () => { assert.equal(buildWhere({name:"name",status:"status"},{search:"Golden",status:"Active"},"region = 'CO'"), "(region = 'CO') AND status = 'Active' AND UPPER(name) LIKE '%GOLDEN%'"); });
test("field configuration rejects SQL expressions", () => { assert.throws(() => fieldName("status; DELETE")); });
test("hosted layer configuration uses a valid ArcGIS item ID directly", () => {
  const id = "0123456789abcdef0123456789abcdef";
  assert.deepEqual(hostedFeatureLayerOptions(id), { portalItem: { id } });
  assert.throws(() => hostedFeatureLayerOptions("not-an-item-id"), /32-character item ID/);
});
test("coded status labels map to stored field codes", () => {
  const field={name:"Status",domain:{type:"codedValue",codedValues:[{name:"Planned",code:"000"},{name:"Active",code:"001"},{name:"Complete",code:"002"}]}};
  assert.deepEqual(statusMappings(field,["Active","Planned","Complete"]),[
    {label:"Active",value:"001"},{label:"Planned",value:"000"},{label:"Complete",value:"002"}
  ]);
  assert.equal(buildWhere({name:"WatershedName",status:"Status"},{search:"",status:"001"}),"(1=1) AND Status = '001'");
  assert.throws(()=>statusMappings(field,["Unknown"]),/does not match/);
});
test("malformed or inaccessible saved state is optional", () => { assert.deepEqual(safeRead({ getItem: () => '{broken' }, "x"), {}); assert.deepEqual(safeRead({ getItem: () => {throw Error();} }, "x"), {}); });
test("map state accepts longitude/latitude and rejects malformed coordinates", () => { assert.ok(validView({center:[-105,40],zoom:8})); assert.equal(validView({center:[500,40],zoom:8}),false); assert.equal(validView({center:[-105,40],zoom:"8"}),false); });
