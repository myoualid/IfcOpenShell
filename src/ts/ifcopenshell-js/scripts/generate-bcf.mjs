// This file was generated with the assistance of an AI coding tool.
//
// Generates model.ts (TypeScript types) and schema.ts (the field table that
// xml.ts reads and writes with) from the BCF XSD files of the
// Python bcf package, as `make models` does there with xsdata.
//
//   node scripts/generate-bcf.mjs
//
// Rules:
// - A top-level element with an inline complexType is a root type of that name.
// - An inline complexType of element E in type T gets the name T + E. When T is
//   a wrapper, the item takes the name of the wrapper's owner instead
//   (`Topic/RelatedTopics/RelatedTopic` -> TopicRelatedTopic, `Coloring/Color` -> Color).
// - A complexType with no attributes and one repeated element is a wrapper: the
//   field that holds it becomes an array of the item type (`Comments/Comment`
//   gives `comments?: Comment[]`). An empty wrapper reads as [], a missing one
//   as undefined, so both write back as they were.
// - Elements of an xs:choice are optional fields.
// - Keys are the XML names in lower camel case (`CameraViewPoint` -> `cameraViewPoint`).

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';

const here = dirname(fileURLToPath(import.meta.url));
const xsdDir = join(here, '../../../bcf/bcf/v3/xsd');
const outDir = join(here, '../src/toolkit/bcf/v3');

const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '' });

const PRIMITIVES = {
  'xs:string': 'string',
  'xs:normalizedString': 'string',
  'xs:int': 'int',
  'xs:double': 'double',
  'xs:boolean': 'boolean',
  'xs:dateTime': 'dateTime',
};

const tagOf = (node) => Object.keys(node).find((k) => k !== ':@');
const attrsOf = (node) => node[':@'] ?? {};
const childrenOf = (node) => node[tagOf(node)] ?? [];
const camel = (name) => name[0].toLowerCase() + name.slice(1);

// name -> { prim, values? }
const simpleTypes = new Map();
// name -> { prim, values? }
const globalAttributes = new Map();
// name -> attribute nodes
const attributeGroups = new Map();
// name -> complexType node (named ones)
const complexNodes = new Map();
// root element name -> complexType node
const roots = new Map();

function simpleTypeOf(node) {
  const restriction = childrenOf(node).find((c) => tagOf(c) === 'xs:restriction');
  const base = attrsOf(restriction).base;
  const values = childrenOf(restriction)
    .filter((c) => tagOf(c) === 'xs:enumeration')
    .map((c) => attrsOf(c).value);
  return { base, values: values.length ? values : undefined };
}

for (const file of readdirSync(xsdDir).filter((f) => f.endsWith('.xsd')).sort()) {
  const doc = parser.parse(readFileSync(join(xsdDir, file), 'utf8'));
  const schema = doc.find((n) => tagOf(n) === 'xs:schema');
  for (const node of childrenOf(schema)) {
    const tag = tagOf(node);
    const { name } = attrsOf(node);
    if (tag === 'xs:simpleType') simpleTypes.set(name, simpleTypeOf(node));
    else if (tag === 'xs:complexType') complexNodes.set(name, node);
    else if (tag === 'xs:attributeGroup') attributeGroups.set(name, childrenOf(node));
    else if (tag === 'xs:attribute') {
      const inline = childrenOf(node).find((c) => tagOf(c) === 'xs:simpleType');
      globalAttributes.set(name, inline ? simpleTypeOf(inline) : { base: attrsOf(node).type });
    } else if (tag === 'xs:element') {
      const inline = childrenOf(node).find((c) => tagOf(c) === 'xs:complexType');
      if (inline) roots.set(name, inline);
    }
  }
}

// Resolves a type name to { prim, values } or { complex: name }.
function resolve(typeName) {
  if (PRIMITIVES[typeName]) return { prim: PRIMITIVES[typeName] };
  if (simpleTypes.has(typeName)) {
    const { base, values } = simpleTypes.get(typeName);
    return { ...resolve(base), values: values ?? resolve(base).values };
  }
  if (complexNodes.has(typeName)) return { complex: typeName };
  throw new Error(`Unknown type ${typeName}`);
}

// name -> field list
const types = new Map();
// inline type name -> name of the type that holds it
const inlineOwner = new Map();

function attributeField(node) {
  const a = attrsOf(node);
  let type;
  let xml = a.name;
  if (a.ref) {
    xml = a.ref;
    const { base, values } = globalAttributes.get(a.ref);
    type = { ...resolve(base), values: values ?? resolve(base).values };
  } else {
    type = resolve(a.type);
  }
  const field = { xml, key: camel(xml), attribute: true, ...type };
  if (a.use === 'required') field.required = true;
  if (a.default !== undefined) field.default = a.default;
  return field;
}

function particles(nodes, owner, fields, optional) {
  for (const node of nodes) {
    const tag = tagOf(node);
    if (tag === 'xs:sequence' || tag === 'xs:choice') {
      particles(childrenOf(node), owner, fields, optional || tag === 'xs:choice');
    } else if (tag === 'xs:element') {
      const a = attrsOf(node);
      const inline = childrenOf(node).find((c) => tagOf(c) === 'xs:complexType');
      let type;
      if (inline) {
        type = { complex: owner + a.name };
        inlineOwner.set(owner + a.name, owner);
        collect(owner + a.name, inline);
      } else {
        type = resolve(a.type);
        if (type.complex) collect(type.complex, complexNodes.get(type.complex));
      }
      const field = { xml: a.name, key: camel(a.name), ...type };
      if (a.maxOccurs === 'unbounded') field.list = true;
      if (!optional && a.minOccurs !== '0') field.required = true;
      fields.push(field);
    }
  }
}

function collect(name, node) {
  if (types.has(name)) return;
  const fields = [];
  types.set(name, fields);
  for (const child of childrenOf(node)) {
    const tag = tagOf(child);
    if (tag === 'xs:sequence' || tag === 'xs:choice') particles([child], name, fields, false);
    else if (tag === 'xs:attribute') fields.push(attributeField(child));
    else if (tag === 'xs:attributeGroup') {
      for (const a of attributeGroups.get(attrsOf(child).ref)) {
        if (tagOf(a) === 'xs:attribute') fields.push(attributeField(a));
      }
    }
  }
}

for (const [name, node] of roots) collect(name, node);

// Wrappers: no attributes, one repeated element.
const isWrapper = (fields) => fields.length === 1 && !fields[0].attribute && fields[0].list;
for (const fields of types.values()) {
  for (const field of fields) {
    const inner = field.complex && types.get(field.complex);
    if (inner && isWrapper(inner)) {
      const item = inner[0];
      field.item = item.xml;
      field.list = true;
      delete field.complex;
      Object.assign(field, item.complex ? { complex: item.complex } : { prim: item.prim, values: item.values });
    }
  }
}

// Rename inline items of wrappers.
const renames = new Map();
for (const [name, fields] of types) {
  const item = fields[0];
  if (!isWrapper(fields) || !item.complex || inlineOwner.get(item.complex) !== name) continue;
  const owner = inlineOwner.get(name);
  const target = (owner ?? '') + item.xml;
  if (types.has(target)) throw new Error(`Rename ${item.complex} -> ${target} collides`);
  renames.set(item.complex, target);
}
for (const [from, to] of renames) {
  types.set(to, types.get(from));
  types.delete(from);
}
for (const fields of types.values()) {
  for (const f of fields) if (renames.has(f.complex)) f.complex = renames.get(f.complex);
}

// Keep only the types that a root reaches.
const used = new Set();
const visit = (name) => {
  if (used.has(name)) return;
  used.add(name);
  for (const f of types.get(name)) if (f.complex) visit(f.complex);
};
for (const name of roots.keys()) visit(name);
const order = [...types.keys()].filter((n) => used.has(n));

const TS = { string: 'string', int: 'number', double: 'number', boolean: 'boolean', dateTime: 'string' };
const header = (what) =>
  `// Generated by scripts/generate-bcf.mjs from src/bcf/bcf/v3/xsd. Do not edit.\n// ${what}\n\n`;

let model = header('BCF 3.0 types. Dates are xs:dateTime strings.');
for (const name of order) {
  model += `export interface ${name} {\n`;
  for (const f of types.get(name)) {
    let t = f.complex ?? (f.values ? f.values.map((v) => `'${v}'`).join(' | ') : TS[f.prim]);
    if (f.list) t = f.values ? `(${t})[]` : `${t}[]`;
    const optional = f.required && f.default === undefined ? '' : '?';
    const notes = [];
    if (f.attribute) notes.push(`attribute ${f.xml}`);
    if (f.default !== undefined) notes.push(`default ${f.default}`);
    if (f.item) notes.push(`<${f.xml}><${f.item}/>...</${f.xml}>`);
    if (notes.length) model += `  /** ${notes.join(', ')} */\n`;
    model += `  ${f.key}${optional}: ${t};\n`;
  }
  model += '}\n\n';
}
model += `export interface Roots {\n${[...roots.keys()].map((r) => `  ${r}: ${r};\n`).join('')}}\n`;

const table = Object.fromEntries(
  order.map((name) => [
    name,
    types.get(name).map((f) => {
      const out = { xml: f.xml, key: f.key };
      if (f.attribute) out.attribute = true;
      if (f.complex) out.complex = f.complex;
      else out.prim = f.prim;
      if (f.list) out.list = true;
      if (f.item) out.item = f.item;
      if (f.default !== undefined) out.default = f.default;
      return out;
    }),
  ]),
);
const schema =
  header('Field table for ../xml.ts: XML order, attributes, lists, wrappers and defaults.') +
  `import type { Schema } from '../xml.js';\n\nexport const schema: Schema = {\n${Object.entries(table).map(([name, fields]) => `  ${name}: [\n${fields.map((field) => `    ${JSON.stringify(field)},\n`).join('')}  ],\n`).join('')}};\n`;

writeFileSync(join(outDir, 'model.ts'), model);
writeFileSync(join(outDir, 'schema.ts'), schema);
console.log(`${order.length} types from ${roots.size} roots`);
