import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('the Polo asset preserves the source file, authorship and embedded license', async () => {
  const file = await readFile(new URL('../assets/models/polo-gti-2023.glb', import.meta.url));
  assert.equal(file.toString('utf8', 0, 4), 'glTF');
  assert.equal(file.readUInt32LE(4), 2);
  assert.equal(file.readUInt32LE(8), file.length);
  assert.equal(createHash('sha256').update(file).digest('hex'), '8cfb78d1d195527d62e857ec228771e2b2051d87a116a19a1ed527ec489fdd3f');
  const length = file.readUInt32LE(12);
  const scene = JSON.parse(file.toString('utf8', 20, 20 + length));
  assert.equal(scene.asset.extras.title, '2023 Volkswagen Polo GTI');
  assert.match(scene.asset.extras.author, /OUTPISTON/);
  assert.match(scene.asset.extras.license, /CC-BY-NC-SA-4\.0/);
  assert.ok(scene.meshes.length > 0);
  assert.ok(scene.materials.some(material => material.name === '2023_Volkswagen_Polo_GTI_Carpaint_Simple_Onyx21'));
  // Embedded buffers and images keep rendering independent of external services.
  assert.ok(scene.buffers.every(buffer => !buffer.uri));
  assert.ok(scene.images.every(image => image.bufferView !== undefined));
});
