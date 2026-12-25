// This file was generated with the assistance of an AI coding tool.
//
// Ports of src/bcf/tests/v3: the buildingSMART sample file and the round trips.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  addComment,
  addTopic,
  addViewpoint,
  createBcf,
  elementsVisibility,
  perspectiveCamera,
  readBcf,
  removeTopic,
  selectedGuids,
  selectionComponents,
  setSelection,
  setVisibility,
  topicFile,
  viewpointFromTarget,
  writeBcf,
  type Bcf,
} from 'ifcopenshell/toolkit/bcf';

const sample = readFileSync(
  fileURLToPath(new URL('../../../../bcf/tests/v3/Document reference internal.bcf', import.meta.url)),
);
const TOPIC = '8ac9822a-761a-4deb-9f39-f61286acbf6a';
const VIEWPOINT = 'Viewpoint_20ad2ff7-ceac-4d4b-b288-ad92a0f65182.bcfv';
const SNAPSHOT = 'Snapshot_20ad2ff7-ceac-4d4b-b288-ad92a0f65182.png';

function assertEverythingInPlace(bcf: Bcf) {
  expect(bcf.version.versionId).toBe('3.0');
  expect(bcf.project?.project).toEqual({ name: 'BCF 3.0 test cases', projectId: 'de894a86-3a08-4ea0-b2d1-6c222b5602d1' });

  expect(bcf.extensions).toEqual({
    topicTypes: ['ERROR', 'WARNING', 'INFORMATION', 'CLASH', 'OTHER'],
    topicStatuses: ['OPEN', 'IN_PROGRESS', 'SOLVED', 'CLOSED'],
    priorities: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    topicLabels: [],
    users: ['Architect@example.com', 'Engineer@example.com', 'MEPDesigner@example.com'],
    snippetTypes: [],
    stages: [],
  });

  expect(Object.keys(bcf.topics)).toEqual([TOPIC]);
  const topic = bcf.topics[TOPIC]!;

  const header = {
    files: [
      {
        filename: 'BCF-ARK',
        date: '2021-01-04T09:37:45.000Z',
        reference:
          'https://bimsync.com/project/f5fbb3c695274d1890036bf64f77eb71/revisions/007afab57f264d2296aae0a452486ae1',
        isExternal: true,
      },
      {
        filename: 'BCF-MEP',
        date: '2017-08-07T09:51:34.000Z',
        reference:
          'https://bimsync.com/project/f5fbb3c695274d1890036bf64f77eb71/revisions/a21ed391f9e046a2bb2bc879c48f1d48',
        isExternal: true,
      },
    ],
  };
  const comments = [
    {
      date: '2021-02-17T09:16:04.160Z',
      author: 'Architect@example.com',
      comment: 'A comment',
      viewpoint: { guid: '20ad2ff7-ceac-4d4b-b288-ad92a0f65182' },
      guid: 'c045ef04-324d-4c36-9ac8-831f2a15c6d6',
    },
  ];
  expect(topic.markup).toEqual({
    header,
    topic: {
      referenceLinks: [],
      title: 'Document Reference Internal',
      labels: [],
      creationDate: '2021-02-17T09:16:04.160Z',
      creationAuthor: 'Architect@example.com',
      modifiedDate: '2021-02-17T09:16:04.160Z',
      assignedTo: 'OtherUser@doe.com',
      documentReferences: [
        {
          documentGuid: 'b1d1b7f0-60b9-457d-ad12-16e0fb997bc5',
          description: 'ThisIsADocument.txt',
          guid: '048e898f-555f-47c3-a273-6c664fb2ef69',
        },
      ],
      relatedTopics: [],
      comments,
      viewpoints: [{ viewpoint: VIEWPOINT, snapshot: SNAPSHOT, guid: '20ad2ff7-ceac-4d4b-b288-ad92a0f65182' }],
      guid: TOPIC,
      serverAssignedId: '6',
      topicType: 'ERROR',
      topicStatus: 'OPEN',
    },
  });

  expect(Object.keys(topic.viewpoints)).toEqual([VIEWPOINT]);
  expect(topic.viewpoints[VIEWPOINT]).toEqual({
    components: {
      selection: [],
      visibility: {
        viewSetupHints: { spacesVisible: false, spaceBoundariesVisible: false, openingsVisible: false },
        exceptions: [
          { ifcGuid: '1m5wAJelDFdhn6qBdOGjos', originatingSystem: 'https://bimsync.com' },
          { ifcGuid: '1bbI761TbBCOoIa5Kt6PXt', originatingSystem: 'https://bimsync.com' },
        ],
        defaultVisibility: true,
      },
      coloring: [],
    },
    perspectiveCamera: {
      cameraViewPoint: { x: 23.112083480037754, y: -25.45574897560043, z: 18.52519828443092 },
      cameraDirection: { x: -0.6289237666876837, y: 0.5933487270610425, z: -0.5023864884632315 },
      cameraUpVector: { x: -0.36542566067664123, y: 0.3447553774917179, z: 0.8646431727652648 },
      fieldOfView: 60,
      aspectRatio: 1,
    },
    lines: [],
    clippingPlanes: [],
    bitmaps: [],
    guid: '20ad2ff7-ceac-4d4b-b288-ad92a0f65182',
  });
  expect(topicFile(bcf, topic, SNAPSHOT)?.length).toBeGreaterThan(0);
  expect(bcf.documents?.documents).toEqual([
    { guid: 'b1d1b7f0-60b9-457d-ad12-16e0fb997bc5', filename: 'ThisIsADocument.txt' },
  ]);
}

describe('buildingSMART sample', () => {
  it('reads everything', () => {
    assertEverythingInPlace(readBcf(sample));
  });

  it('writes everything back', () => {
    const saved = writeBcf(readBcf(sample));
    assertEverythingInPlace(readBcf(saved));
    const paths = Object.keys(unzipSync(saved));
    for (const path of [
      'bcf.version',
      'project.bcfp',
      'documents.xml',
      'extensions.xml',
      'documents/b1d1b7f0-60b9-457d-ad12-16e0fb997bc5',
      `${TOPIC}/markup.bcf`,
      `${TOPIC}/${VIEWPOINT}`,
      `${TOPIC}/${SNAPSHOT}`,
    ]) {
      expect(paths).toContain(path);
    }
  });

  it('keeps the bytes of the files it does not parse', () => {
    const before = unzipSync(sample);
    const after = unzipSync(writeBcf(readBcf(sample)));
    expect(after[`${TOPIC}/${SNAPSHOT}`]).toEqual(before[`${TOPIC}/${SNAPSHOT}`]);
  });
});

function buildSample() {
  const bcf = createBcf({ projectName: 'Test project', extensions: { topicTypes: ['Test type'] } });
  const topic = addTopic(bcf, {
    title: 'Test topic',
    description: 'Test message',
    author: 'Test author',
    topicType: 'Test type',
  });
  return { bcf, topic };
}

describe('created files', () => {
  it('round trips', () => {
    const { bcf, topic } = buildSample();
    const parsed = readBcf(writeBcf(bcf));
    expect(parsed).toEqual(bcf);
    expect(parsed.topics[topic.markup.topic.guid]).toEqual(topic);
  });

  it('round trips an edit', () => {
    const { bcf, topic } = buildSample();
    const parsed = readBcf(writeBcf(bcf));
    for (const t of Object.values(parsed.topics)) t.markup.topic.title = 'New Topic Title';
    const modified = readBcf(writeBcf(parsed));
    const guid = topic.markup.topic.guid;
    expect(modified.topics[guid]!.markup).not.toEqual(topic.markup);
    expect(modified.topics[guid]!.markup).toEqual(parsed.topics[guid]!.markup);
    expect(modified.topics[guid]!.viewpoints).toEqual(topic.viewpoints);
  });

  it('writes 100 topics with viewpoints', () => {
    const bcf = createBcf({ projectName: 'Test project', extensions: { topicTypes: ['Test type'] } });
    for (let i = 0; i < 100; i++) {
      const topic = addTopic(bcf, { title: `Topic ${i}`, description: `Message ${i}`, author: 'Test author' });
      addViewpoint(bcf, topic, {
        guid: crypto.randomUUID(),
        components: selectionComponents([crypto.randomUUID()]),
        perspectiveCamera: perspectiveCamera([i, 0, 0], [0, 1, 0], [0, 0, 1]),
      });
    }
    const parsed = readBcf(writeBcf(bcf));
    expect(Object.keys(parsed.topics)).toHaveLength(100);
    expect(parsed).toEqual(bcf);
  });

  it('keeps comments, snapshots and escaped text', () => {
    const { bcf, topic } = buildSample();
    const visinfo = viewpointFromTarget([1, 2, 3], ['2O2Fr$t4X7Zf8NOew3FLOH']);
    const png = new Uint8Array([137, 80, 78, 71]);
    const vp = addViewpoint(bcf, topic, visinfo, png);
    addComment(topic, { author: 'A <b> & "c"', comment: 'Line 1\nLine 2 < 3', viewpointGuid: vp.guid });
    const parsed = readBcf(writeBcf(bcf));
    const t = parsed.topics[topic.markup.topic.guid]!;
    expect(t).toEqual(topic);
    expect(topicFile(parsed, t, vp.snapshot!)).toEqual(png);
  });

  it('removes a topic with its files', () => {
    const { bcf, topic } = buildSample();
    addViewpoint(bcf, topic, viewpointFromTarget([0, 0, 0], []), new Uint8Array([1]));
    removeTopic(bcf, topic.markup.topic.guid);
    expect(Object.keys(unzipSync(writeBcf(bcf))).sort()).toEqual(['bcf.version', 'extensions.xml', 'project.bcfp']);
  });

  it('refuses BCF 2.1', () => {
    const bcf = createBcf();
    bcf.version.versionId = '2.1';
    expect(() => readBcf(writeBcf(bcf))).toThrow(/2\.1/);
  });
});

describe('viewpoints', () => {
  it('looks at the target like the Python package', () => {
    const vi = viewpointFromTarget([1, 2, 3], ['g']);
    const c = vi.perspectiveCamera!;
    expect(c.cameraViewPoint).toEqual({ x: 6, y: 7, z: 8 });
    const s = 1 / Math.sqrt(3);
    expect(c.cameraDirection.x).toBeCloseTo(-s);
    expect(c.cameraDirection.z).toBeCloseTo(-s);
    // up is perpendicular to the direction and points up
    const d = c.cameraDirection;
    const u = c.cameraUpVector;
    expect(d.x * u.x + d.y * u.y + d.z * u.z).toBeCloseTo(0);
    expect(u.z).toBeGreaterThan(0);
    expect(selectedGuids(vi)).toEqual(['g']);
  });

  it('sets selection and visibility', () => {
    const vi = viewpointFromTarget([0, 0, 0], []);
    setSelection(vi, ['a', 'b']);
    expect(selectedGuids(vi)).toEqual(['a', 'b']);
    setVisibility(vi, ['c'], 'HIDDEN');
    expect(elementsVisibility(vi)).toEqual({ defaultVisibility: true, exceptions: ['c'] });
    setVisibility(vi, ['d'], 'VISIBLE');
    expect(elementsVisibility(vi)).toEqual({ defaultVisibility: false, exceptions: ['d'] });
  });
});
