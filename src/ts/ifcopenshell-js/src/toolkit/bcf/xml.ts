// This file was generated with the assistance of an AI coding tool.
//
// Reads and writes BCF XML with the field table that scripts/generate-bcf.mjs makes
// from the XSD files. This is the part xsdata does in the Python package.

import { XMLParser } from 'fast-xml-parser';

/** One XML attribute or child element of a type. */
export interface Field {
  /** XML name. */
  xml: string;
  /** Property name in the model. */
  key: string;
  attribute?: boolean;
  /** Name of a complex type in the table, or ... */
  complex?: string;
  /** ... a simple value. */
  prim?: 'string' | 'int' | 'double' | 'boolean' | 'dateTime';
  /** The value is an array. */
  list?: boolean;
  /** For a wrapper: the XML name of each item (`<Comments><Comment/></Comments>`). */
  item?: string;
  /** XSD default of an attribute, set when the attribute is missing. */
  default?: string;
}

/** Fields of each type, in XML order. */
export type Schema = Record<string, Field[]>;

type Raw = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  removeNSPrefix: true,
  ignoreDeclaration: true,
  ignorePiTags: true,
});

const asArray = (value: unknown): unknown[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

function readPrim(prim: Field['prim'], text: string): unknown {
  switch (prim) {
    case 'int':
    case 'double':
      return Number(text.trim());
    case 'boolean': {
      const t = text.trim();
      return t === 'true' || t === '1';
    }
    case 'dateTime':
      return text.trim();
    default:
      return text;
  }
}

// The text of an element: a string, or '#text' of an element with attributes.
function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (node && typeof node === 'object') {
    const text = (node as Raw)['#text'];
    return text === undefined ? '' : String(text);
  }
  return '';
}

function readValue(schema: Schema, field: Field, node: unknown): unknown {
  if (field.complex) return readType(schema, field.complex, node);
  return readPrim(field.prim, textOf(node));
}

function readType(schema: Schema, type: string, node: unknown): Raw {
  const fields = schema[type];
  if (!fields) throw new Error(`Unknown BCF type ${type}`);
  const raw: Raw = node && typeof node === 'object' ? (node as Raw) : {};
  const out: Raw = {};
  for (const field of fields) {
    if (field.attribute) {
      const value = raw[`@_${field.xml}`] ?? field.default;
      if (value !== undefined) out[field.key] = readPrim(field.prim, String(value));
      continue;
    }
    const nodes = asArray(raw[field.xml]);
    if (field.item) {
      if (nodes.length === 0) continue;
      const wrapper = nodes[0] && typeof nodes[0] === 'object' ? (nodes[0] as Raw) : {};
      out[field.key] = asArray(wrapper[field.item]).map((n) => readValue(schema, field, n));
    } else if (field.list) {
      out[field.key] = nodes.map((n) => readValue(schema, field, n));
    } else if (nodes.length > 0) {
      out[field.key] = readValue(schema, field, nodes[0]);
    }
  }
  return out;
}

/** Parses an XML document whose root element is `root`. */
export function parseXml<T>(schema: Schema, root: string, xml: string | Uint8Array): T {
  const text = typeof xml === 'string' ? xml : new TextDecoder().decode(xml);
  const doc = parser.parse(text) as Raw;
  if (!(root in doc)) throw new Error(`Expected a <${root}> document`);
  return readType(schema, root, doc[root]) as T;
}

const escape = (text: string, attribute: boolean): string => {
  const out = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return attribute ? out.replace(/"/g, '&quot;') : out;
};

function writePrim(value: unknown): string {
  return typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value);
}

function writeValue(schema: Schema, field: Field, name: string, value: unknown, indent: string): string {
  if (field.complex) return writeType(schema, field.complex, name, value as Raw, indent);
  return `${indent}<${name}>${escape(writePrim(value), false)}</${name}>\n`;
}

function writeType(schema: Schema, type: string, name: string, value: Raw, indent: string): string {
  const fields = schema[type];
  if (!fields) throw new Error(`Unknown BCF type ${type}`);
  let attributes = '';
  let children = '';
  const inner = `${indent}  `;
  for (const field of fields) {
    const v = value[field.key];
    if (v === undefined || v === null) continue;
    if (field.attribute) {
      attributes += ` ${field.xml}="${escape(writePrim(v), true)}"`;
    } else if (field.item) {
      const items = v as unknown[];
      if (items.length === 0) {
        children += `${inner}<${field.xml}/>\n`;
      } else {
        children += `${inner}<${field.xml}>\n`;
        for (const item of items) children += writeValue(schema, field, field.item, item, `${inner}  `);
        children += `${inner}</${field.xml}>\n`;
      }
    } else if (field.list) {
      for (const item of v as unknown[]) children += writeValue(schema, field, field.xml, item, inner);
    } else {
      children += writeValue(schema, field, field.xml, v, inner);
    }
  }
  if (!children) return `${indent}<${name}${attributes}/>\n`;
  return `${indent}<${name}${attributes}>\n${children}${indent}</${name}>\n`;
}

/** Writes `value` as an XML document whose root element is `root`. */
export function serializeXml(schema: Schema, root: string, value: object): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${writeType(schema, root, root, value as Raw, '')}`;
}
