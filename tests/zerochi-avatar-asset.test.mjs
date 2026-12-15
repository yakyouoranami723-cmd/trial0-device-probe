import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const glb = readFileSync(new URL("../Zerochi.glb", import.meta.url));
const core = readFileSync(new URL("../trial0-zerochi-core-v091.html", import.meta.url), "utf8");
const EXPECTED_SIZE = 2_193_252;
const EXPECTED_SHA256 = "bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021";

test("the committed Zerochi GLB is the previously approved original binary", () => {
  assert.equal(glb.byteLength, EXPECTED_SIZE);
  assert.equal(createHash("sha256").update(glb).digest("hex"), EXPECTED_SHA256);
});

test("the GLB header and JSON chunk are structurally valid", () => {
  assert.equal(glb.subarray(0, 4).toString("ascii"), "glTF");
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.byteLength);
  const jsonLength = glb.readUInt32LE(12);
  assert.ok(jsonLength > 0 && 20 + jsonLength <= glb.byteLength);
  assert.equal(glb.readUInt32LE(16), 0x4e4f534a, "first GLB chunk must be JSON");
  const document = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength).trim());
  assert.equal(document.asset?.version, "2.0");
  assert.ok(document.scenes?.some(scene => scene.name === "Zerochi"));
});

test("the approved avatar rig and animation names are present", () => {
  const jsonLength = glb.readUInt32LE(12);
  const document = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength).trim());
  assert.equal(document.nodes?.length, 40);
  assert.equal(document.meshes?.length, 13);
  assert.equal(document.skins?.length, 1);
  assert.equal(document.skins[0]?.joints?.length, 27);
  assert.deepEqual(
    document.animations?.map(animation => animation.name),
    ["Float", "Swim", "Greet"]
  );
});

test("the Core loads this exact GLB filename and uses its authored animation clips", () => {
  assert.match(core, /loadAsync\('\.\/Zerochi\.glb'\)/);
  assert.match(core, /actions\.Float\?\.play\(\)/);
  assert.match(core, /a\.Greet/);
});
