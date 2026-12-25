// This file was generated with the assistance of an AI coding tool.
//
// A BCF 3.0 file as plain data, and the functions that read, write and edit it.
// Python equivalent: bcf.v3.bcfxml.BcfXml and bcf.v3.topic.TopicHandler.

import { unzipSync, zipSync, type Zippable } from 'fflate';
import { parseXml, serializeXml } from '../xml.js';
import type {
  Comment,
  DocumentInfo,
  Extensions,
  Markup,
  ProjectInfo,
  Roots,
  Version,
  ViewPoint,
  VisualizationInfo,
} from './model.js';
import { schema } from './schema.js';

/** A topic folder: its markup and the viewpoints it lists, by file name. */
export interface BcfTopic {
  markup: Markup;
  /** `ViewPoint.viewpoint` file name -> parsed `.bcfv`. */
  viewpoints: Record<string, VisualizationInfo>;
}

/**
 * A BCF file. The XML files are parsed. Every other file of the zip
 * (snapshots, bitmaps, BIM snippets, documents) stays as bytes in `files`,
 * by its path in the zip, for example `<topic folder>/<snapshot>` or
 * `documents/<document guid>`. All of it is written back by {@link writeBcf}.
 */
export interface Bcf {
  version: Version;
  project?: ProjectInfo;
  extensions?: Extensions;
  documents?: DocumentInfo;
  /** Topic folder name (the topic guid) -> topic. */
  topics: Record<string, BcfTopic>;
  files: Record<string, Uint8Array>;
}

const VERSION = 'bcf.version';
const PROJECT = 'project.bcfp';
const EXTENSIONS = 'extensions.xml';
const DOCUMENTS = 'documents.xml';
const MARKUP = 'markup.bcf';

const parse = <K extends keyof Roots>(root: K, xml: Uint8Array): Roots[K] => parseXml<Roots[K]>(schema, root, xml);
const serialize = <K extends keyof Roots>(root: K, value: Roots[K]): Uint8Array =>
  new TextEncoder().encode(serializeXml(schema, root, value));

/** Reads a `.bcf` / `.bcfzip` file of BCF 3.0. */
export function readBcf(data: Uint8Array): Bcf {
  const entries = unzipSync(data);
  const files: Record<string, Uint8Array> = {};
  for (const [path, bytes] of Object.entries(entries)) {
    if (!path.endsWith('/')) files[path] = bytes;
  }
  const take = (path: string): Uint8Array | undefined => {
    const bytes = files[path];
    delete files[path];
    return bytes;
  };

  const versionXml = take(VERSION);
  if (!versionXml) throw new Error('Not a BCF file: bcf.version is missing');
  const version = parse('Version', versionXml);
  if (!version.versionId.startsWith('3.')) {
    throw new Error(`BCF ${version.versionId} is not supported, only 3.0`);
  }

  const bcf: Bcf = { version, topics: {}, files };
  const project = take(PROJECT);
  if (project) bcf.project = parse('ProjectInfo', project);
  const extensions = take(EXTENSIONS);
  if (extensions) bcf.extensions = parse('Extensions', extensions);
  const documents = take(DOCUMENTS);
  if (documents) bcf.documents = parse('DocumentInfo', documents);

  const folders = new Set(
    Object.keys(files)
      .filter((p) => p.endsWith(`/${MARKUP}`) && p.split('/').length === 2)
      .map((p) => p.slice(0, -MARKUP.length - 1)),
  );
  for (const folder of [...folders].sort()) {
    const markup = parse('Markup', take(`${folder}/${MARKUP}`)!);
    const viewpoints: Record<string, VisualizationInfo> = {};
    for (const vp of markup.topic.viewpoints ?? []) {
      const xml = vp.viewpoint && take(`${folder}/${vp.viewpoint}`);
      if (xml) viewpoints[vp.viewpoint!] = parse('VisualizationInfo', xml);
    }
    bcf.topics[folder] = { markup, viewpoints };
  }
  return bcf;
}

/** Writes a BCF 3.0 zip. */
export function writeBcf(bcf: Bcf): Uint8Array {
  const out: Zippable = { ...bcf.files };
  out[VERSION] = serialize('Version', bcf.version);
  if (bcf.project) out[PROJECT] = serialize('ProjectInfo', bcf.project);
  if (bcf.extensions) out[EXTENSIONS] = serialize('Extensions', bcf.extensions);
  if (bcf.documents) out[DOCUMENTS] = serialize('DocumentInfo', bcf.documents);
  for (const [folder, topic] of Object.entries(bcf.topics)) {
    out[`${folder}/${MARKUP}`] = serialize('Markup', topic.markup);
    for (const [file, visinfo] of Object.entries(topic.viewpoints)) {
      out[`${folder}/${file}`] = serialize('VisualizationInfo', visinfo);
    }
  }
  return zipSync(out);
}

/** A new BCF 3.0 file with a project of a new id. */
export function createBcf(options: { projectName?: string; extensions?: Extensions } = {}): Bcf {
  return {
    version: { versionId: '3.0' },
    project: { project: { projectId: crypto.randomUUID(), name: options.projectName } },
    extensions: options.extensions ?? {},
    topics: {},
    files: {},
  };
}

/** Adds a topic, in a folder named by its guid. */
export function addTopic(
  bcf: Bcf,
  options: { title: string; author: string; description?: string; topicType?: string; topicStatus?: string },
): BcfTopic {
  const guid = crypto.randomUUID();
  const topic: BcfTopic = {
    markup: {
      topic: {
        guid,
        title: options.title,
        description: options.description,
        creationAuthor: options.author,
        creationDate: new Date().toISOString(),
        topicType: options.topicType ?? '',
        topicStatus: options.topicStatus ?? '',
      },
    },
    viewpoints: {},
  };
  bcf.topics[guid] = topic;
  return topic;
}

/** Removes a topic and the files of its folder. */
export function removeTopic(bcf: Bcf, folder: string): void {
  delete bcf.topics[folder];
  for (const path of Object.keys(bcf.files)) {
    if (path.startsWith(`${folder}/`)) delete bcf.files[path];
  }
}

/** Adds a comment to a topic, optionally about one of its viewpoints. */
export function addComment(
  topic: BcfTopic,
  options: { author: string; comment: string; viewpointGuid?: string },
): Comment {
  const comment: Comment = {
    guid: crypto.randomUUID(),
    date: new Date().toISOString(),
    author: options.author,
    comment: options.comment,
  };
  if (options.viewpointGuid) comment.viewpoint = { guid: options.viewpointGuid };
  const t = topic.markup.topic;
  (t.comments ??= []).push(comment);
  return comment;
}

/**
 * Adds a viewpoint to a topic as `<guid>.bcfv`, and its snapshot as
 * `<guid>.png` when given.
 */
export function addViewpoint(bcf: Bcf, topic: BcfTopic, visinfo: VisualizationInfo, snapshot?: Uint8Array): ViewPoint {
  const folder = folderOf(bcf, topic);
  const viewpoint: ViewPoint = { guid: visinfo.guid, viewpoint: `${visinfo.guid}.bcfv` };
  if (snapshot) {
    viewpoint.snapshot = `${visinfo.guid}.png`;
    bcf.files[`${folder}/${viewpoint.snapshot}`] = snapshot;
  }
  topic.viewpoints[viewpoint.viewpoint!] = visinfo;
  const t = topic.markup.topic;
  (t.viewpoints ??= []).push(viewpoint);
  return viewpoint;
}

/** The bytes of a file in the folder of a topic: a snapshot, a bitmap or a BIM snippet. */
export function topicFile(bcf: Bcf, topic: BcfTopic, name: string): Uint8Array | undefined {
  return bcf.files[`${folderOf(bcf, topic)}/${name}`];
}

function folderOf(bcf: Bcf, topic: BcfTopic): string {
  const folder = Object.keys(bcf.topics).find((k) => bcf.topics[k] === topic);
  if (folder === undefined) throw new Error('The topic is not in this BCF');
  return folder;
}
